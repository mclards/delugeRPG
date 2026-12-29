'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const Module = require('module');
const { spawn } = require('child_process');

const RENDERER_GLOBAL_SCRIPTS = [
  'app.js',
  'roaming_telemetry_ui.js',
  'evolution_ui.js'
];

const COMMONJS_CLIENT_SCRIPTS = [
  'main.js',
  'app_updater.js',
  'game-preload.js',
  'evolution_engine.js',
  'team_engine.js',
  'ai_agent_bridge.js',
  'targets.js',
  'maps_catalog.js'
];

const TRUNCATION_SENTINEL_BYTES = 512032;

function writeFileAtomicSync(targetPath, contentStr) {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = targetPath + '.tmp';
  fs.writeFileSync(tmpPath, contentStr, 'utf8');
  fs.renameSync(tmpPath, targetPath);
}

function buildCleanElectronEnv(baseEnv) {
  const env = Object.assign({}, baseEnv || process.env);
  delete env.ELECTRON_RUN_AS_NODE;
  return env;
}

function validateClientScriptSource(fileName, src) {
  if (!src || typeof src !== 'string' || !src.trim()) {
    return { valid: false, reason: 'empty source' };
  }
  if (
    src.includes('[truncated for diff preview]') ||
    src.includes('... [truncated') ||
    Buffer.byteLength(src, 'utf8') === TRUNCATION_SENTINEL_BYTES
  ) {
    return { valid: false, reason: 'IDE diff-preview truncation marker detected' };
  }
  try {
    if (RENDERER_GLOBAL_SCRIPTS.includes(fileName)) {
      new vm.Script(src, { filename: fileName });
    } else {
      new vm.Script(Module.wrap(src), { filename: fileName });
    }
    return { valid: true, reason: '' };
  } catch (err) {
    return { valid: false, reason: err && err.message ? err.message : String(err) };
  }
}

function getVerifiedCacheDir(env) {
  const activeEnv = env || process.env;
  return path.join(activeEnv.APPDATA || os.tmpdir(), 'delugerpg-desktop-client', 'verified_scripts_cache');
}

function ensureClientScriptsIntegrity(options) {
  const opts = options || {};
  const clientDir = opts.clientDir || __dirname;
  const cacheDir = opts.cacheDir || getVerifiedCacheDir(opts.env || process.env);

  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  const allScripts = RENDERER_GLOBAL_SCRIPTS.concat(COMMONJS_CLIENT_SCRIPTS);
  let checkedCount = 0;
  let cachedCount = 0;
  const repaired = [];
  const failed = [];

  for (let i = 0; i < allScripts.length; i++) {
    const fileName = allScripts[i];
    const filePath = path.join(clientDir, fileName);
    if (!fs.existsSync(filePath)) {
      continue;
    }

    checkedCount++;
    const src = fs.readFileSync(filePath, 'utf8');
    const cachePath = path.join(cacheDir, fileName);
    const check = validateClientScriptSource(fileName, src);

    if (check.valid) {
      let needsCacheWrite = true;
      if (fs.existsSync(cachePath)) {
        try {
          if (fs.readFileSync(cachePath, 'utf8') === src) {
            needsCacheWrite = false;
          }
        } catch (_) {
          needsCacheWrite = true;
        }
      }
      if (needsCacheWrite) {
        writeFileAtomicSync(cachePath, src);
        cachedCount++;
      }
      continue;
    }

    let restored = false;
    if (fs.existsSync(cachePath)) {
      try {
        const cachedSrc = fs.readFileSync(cachePath, 'utf8');
        const cachedCheck = validateClientScriptSource(fileName, cachedSrc);
        if (cachedCheck.valid) {
          writeFileAtomicSync(filePath, cachedSrc);
          repaired.push({ fileName: fileName, reason: check.reason });
          console.error('[start_client] Auto-repaired corrupted/truncated ' + fileName + ' from verified cache (' + check.reason + ')');
          restored = true;
        }
      } catch (_) {
        restored = false;
      }
    }

    if (!restored) {
      failed.push({ fileName: fileName, reason: check.reason });
    }
  }

  return {
    ok: failed.length === 0,
    checkedCount: checkedCount,
    cachedCount: cachedCount,
    repaired: repaired,
    failed: failed
  };
}

function resolveElectronBinary(env) {
  const activeEnv = env || process.env;
  const localDistBin = path.join(
    __dirname,
    'node_modules',
    'electron',
    'dist',
    process.platform === 'win32' ? 'electron.exe' : 'electron'
  );
  if (fs.existsSync(localDistBin)) {
    return localDistBin;
  }

  try {
    const reqBin = require('electron');
    if (typeof reqBin === 'string' && reqBin.trim() && fs.existsSync(reqBin)) {
      return reqBin;
    }
  } catch (_) {
    // Ignore when local electron package is not installed
  }

  if (process.platform === 'win32' && activeEnv.APPDATA) {
    const globalDistBin = path.join(
      activeEnv.APPDATA,
      'npm',
      'node_modules',
      'electron',
      'dist',
      'electron.exe'
    );
    if (fs.existsSync(globalDistBin)) {
      return globalDistBin;
    }

    const globalCmdShim = path.join(activeEnv.APPDATA, 'npm', 'electron.cmd');
    if (fs.existsSync(globalCmdShim)) {
      return globalCmdShim;
    }
  }

  return 'electron';
}

function launchElectronClient(extraArgs) {
  const cliArgs = Array.isArray(extraArgs) ? extraArgs : process.argv.slice(2);
  const seedOnly = cliArgs.includes('--seed-cache');
  const verifyOnly = cliArgs.includes('--verify-only');

  const integrity = ensureClientScriptsIntegrity();
  if (!integrity.ok) {
    for (let i = 0; i < integrity.failed.length; i++) {
      const f = integrity.failed[i];
      console.error('[start_client] Script integrity check FAILED for ' + f.fileName + ': ' + f.reason);
    }
    process.exit(1);
    return null;
  }

  if (seedOnly || verifyOnly) {
    console.log(
      '[start_client] Integrity OK: checked=' + integrity.checkedCount +
      ' cached=' + integrity.cachedCount +
      ' repaired=' + integrity.repaired.length
    );
    process.exit(0);
    return null;
  }

  const cleanEnv = buildCleanElectronEnv(process.env);
  const binPath = resolveElectronBinary(cleanEnv);
  const electronArgs = [__dirname].concat(cliArgs);
  const useShell = Boolean(process.platform === 'win32' && !/\.exe$/i.test(binPath));

  const child = spawn(binPath, electronArgs, {
    cwd: __dirname,
    env: cleanEnv,
    stdio: 'inherit',
    shell: useShell
  });

  const forwardSignal = (sig) => {
    try {
      if (child && !child.killed) {
        child.kill(sig);
      }
    } catch (_) {}
  };

  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));

  child.on('error', (err) => {
    console.error('[start_client] Failed to launch Electron (' + binPath + '): ' + err.message);
    process.exit(1);
  });

  child.on('close', (code) => {
    process.exit(typeof code === 'number' ? code : 0);
  });

  return child;
}

module.exports = {
  buildCleanElectronEnv,
  resolveElectronBinary,
  validateClientScriptSource,
  ensureClientScriptsIntegrity,
  getVerifiedCacheDir,
  launchElectronClient
};

if (require.main === module) {
  launchElectronClient();
}
