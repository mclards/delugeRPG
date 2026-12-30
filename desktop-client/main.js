// main.js - Electron Main Process for DelugeRPG Desktop Client
// Hardened against network tracking, WebRTC leaks, and fingerprinting

const { app, BrowserWindow, globalShortcut, Menu, session, ipcMain, webContents } = require('electron');
const path = require('path');
const fs = require('fs');
const appUpdater = require('./app_updater.js');

// Ensure unified application name so userData path is canonical across dev, portable, and installer updates
app.setName('delugerpg-desktop-client');

// 1. Anti-Detection & Uninterrupted Background Processing Switches
// Disable Chromium automation flags so navigator.webdriver is undefined natively
app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');
// Prevent Chromium from throttling timers, repaints, and loops when window is behind other windows or occluded
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

// 2. Standard Google Chrome Identity (Matching exact Chromium 142 engine without Electron signature)
const CHROME_VERSION = (process.versions && process.versions.chrome) || '142.0.7444.52';
const CHROME_MAJOR = CHROME_VERSION.split('.')[0] || '142';
const CLEAN_CHROME_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + CHROME_VERSION + ' Safari/537.36';
app.userAgentFallback = CLEAN_CHROME_USER_AGENT;

let mainWindow = null;

function writeFileAtomicSync(targetPath, contentStr) {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = targetPath + '.tmp';
  fs.writeFileSync(tmpPath, contentStr, 'utf8');
  fs.renameSync(tmpPath, targetPath);
}

function getCleanDefaultJsonForUserFile(fileName) {
  const today = new Date().toISOString().slice(0, 10);
  if (fileName === 'user_collection.json') return '[]';
  if (fileName === 'favorite_trainers.json') return '[]';
  if (fileName === 'daily_catch_log.json') {
    return JSON.stringify({
      date: today,
      username: '',
      caught: [],
      masterBallStock: null,
      masterBallUsedToday: 0,
      bagInventory: {
        pokeBall: null,
        greatBall: null,
        ultraBall: null,
        masterBall: null,
        rawSummary: ''
      }
    }, null, 2);
  }
  if (fileName === 'daily_safety_log.json') {
    return JSON.stringify({
      date: today,
      todaySteps: 0,
      todayCatches: 0,
      dailyStepCeiling: 750,
      dailyCatchCeiling: 15
    }, null, 2);
  }
  return null;
}

function ensureHealthyUserJsonFile(targetPath, defaultContentStr) {
  if (!fs.existsSync(targetPath)) {
    try {
      if (typeof defaultContentStr === 'string') {
        writeFileAtomicSync(targetPath, defaultContentStr);
      }
      return 'created-default';
    } catch (_) {
      return 'error';
    }
  }
  try {
    const raw = fs.readFileSync(targetPath, 'utf8');
    JSON.parse(raw);
    return 'ok';
  } catch (_) {
    const bakPath = targetPath + '.bak';
    if (fs.existsSync(bakPath)) {
      try {
        const bakRaw = fs.readFileSync(bakPath, 'utf8');
        JSON.parse(bakRaw);
        writeFileAtomicSync(targetPath, bakRaw);
        return 'restored-bak';
      } catch (__) {}
    }
    try {
      const corruptPath = targetPath + '.corrupt';
      if (fs.existsSync(corruptPath)) fs.unlinkSync(corruptPath);
      fs.renameSync(targetPath, corruptPath);
    } catch (__) {}
    try {
      if (typeof defaultContentStr === 'string') {
        writeFileAtomicSync(targetPath, defaultContentStr);
      }
      return 'repaired-default';
    } catch (__) {
      return 'error';
    }
  }
}

// Resolve a writable configuration path across packaged, portable, and development environments
function getResolvedConfigPath() {
  const userDataDir = app.getPath('userData');
  try {
    if (!fs.existsSync(userDataDir)) {
      fs.mkdirSync(userDataDir, { recursive: true });
    }
  } catch (_) {}

  // Check if a portable config.json exists next to the executable
  try {
    const portableDir = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
    const portableConfig = path.join(portableDir, 'config.json');
    if (app.isPackaged && fs.existsSync(portableConfig)) {
      fs.accessSync(portableConfig, fs.constants.W_OK);
      return portableConfig;
    }
  } catch (_) {}

  const userConfigPath = path.join(userDataDir, 'config.json');
  const bundledConfigPath = path.join(__dirname, 'config.json');
  let bundledConfigStr = null;
  try {
    if (fs.existsSync(bundledConfigPath)) {
      bundledConfigStr = fs.readFileSync(bundledConfigPath, 'utf8');
    }
  } catch (_) {}

  // Automatic Migration & Corruption Recovery for config.json
  ensureHealthyUserJsonFile(userConfigPath, bundledConfigStr || '{}');

  // Automatic Migration: Seed clean empty user data on packaged fresh installs; recover corrupt files without overwriting valid user data
  const migrateFiles = ['user_collection.json', 'gym_leaders.json', 'daily_catch_log.json', 'daily_safety_log.json', 'favorite_trainers.json'];
  for (const f of migrateFiles) {
    const targetPath = path.join(userDataDir, f);
    const sourcePath = path.join(__dirname, f);
    if (f === 'gym_leaders.json') {
      let bundledGymRaw = null;
      try {
        if (fs.existsSync(sourcePath)) {
          bundledGymRaw = fs.readFileSync(sourcePath, 'utf8');
          JSON.parse(bundledGymRaw);
        }
      } catch (_) {
        bundledGymRaw = null;
      }
      if (!fs.existsSync(targetPath)) {
        try {
          if (bundledGymRaw !== null) {
            writeFileAtomicSync(targetPath, bundledGymRaw);
          } else if (fs.existsSync(sourcePath)) {
            fs.copyFileSync(sourcePath, targetPath);
          }
        } catch (_) {}
      } else {
        const health = ensureHealthyUserJsonFile(targetPath, bundledGymRaw);
        if (health === 'ok' && bundledGymRaw !== null) {
          try {
            const srcStat = fs.statSync(sourcePath);
            const tgtStat = fs.statSync(targetPath);
            if (srcStat.mtimeMs > tgtStat.mtimeMs) {
              writeFileAtomicSync(targetPath, bundledGymRaw);
            }
          } catch (_) {}
        }
      }
      continue;
    }

    const cleanDefault = getCleanDefaultJsonForUserFile(f);
    if (app.isPackaged) {
      ensureHealthyUserJsonFile(targetPath, cleanDefault);
    } else if (!fs.existsSync(targetPath)) {
      try {
        if (fs.existsSync(sourcePath)) {
          fs.copyFileSync(sourcePath, targetPath);
        } else if (cleanDefault !== null) {
          writeFileAtomicSync(targetPath, cleanDefault);
        }
      } catch (_) {}
    } else {
      ensureHealthyUserJsonFile(targetPath, cleanDefault);
    }
  }

  return userConfigPath;
}

const CONFIG_PATH = getResolvedConfigPath();
const LOG_FILE = path.join(path.dirname(CONFIG_PATH), 'backend_live.log');
const MAX_BACKEND_LOG_BYTES = 10 * 1024 * 1024;
let _sessionLoggedBytes = 0;

function rotateBackendLogIfOversized() {
  try {
    if (!fs.existsSync(LOG_FILE)) return;
    const st = fs.statSync(LOG_FILE);
    if (!st || st.size < MAX_BACKEND_LOG_BYTES) return;
    const prevPath = LOG_FILE + '.prev';
    try {
      if (fs.existsSync(prevPath)) fs.unlinkSync(prevPath);
      fs.renameSync(LOG_FILE, prevPath);
    } catch (_) {
      try { fs.truncateSync(LOG_FILE, 0); } catch (__) {}
    }
    const ts = new Date().toISOString().split('T')[1].slice(0, 12);
    fs.appendFileSync(LOG_FILE, `[${ts}] [HostInit] Rotated oversized backend_live.log (cap 10MB)\n`, 'utf8');
  } catch (_) {}
}

rotateBackendLogIfOversized();

function isAdOrTrackerNoise(msg) {
  if (!msg || typeof msg !== 'string') return true;
  const m = msg.toLowerCase().trim();
  if (m === '') return true;
  return m.includes('[gpt]') ||
         m.includes('googletag') ||
         m.includes('goo.gle/gpt') ||
         m.includes('novatiq') ||
         m.includes('pubads') ||
         m.includes('fundingchoices') ||
         m.includes('console.groupend') ||
         m.includes('uctagdata') ||
         m.includes('content security policy') ||
         m.includes('doubleclick') ||
         m.includes('securepubads') ||
         m.includes('adsbygoogle') ||
         m.includes('adservice') ||
         m.includes('pagead') ||
         m.includes('google_ad') ||
         m.includes('adsystem') ||
         m.includes('powerpreference option is currently ignored') ||
         m.includes('no available adapters') ||
         m.includes('requestadapter()') ||
         m.includes('ots parsing error') ||
         m.includes('font-size:0;color:transparent') ||
         m.includes('electron security warning') ||
         m.includes('typeerror: failed to fetch');
}

const _systemLogBuffer = [];
let _systemLogFlushTimer = null;

function _flushSystemLogs() {
  if (_systemLogBuffer.length === 0) return;
  const chunk = _systemLogBuffer.join('');
  _systemLogBuffer.length = 0;
  _systemLogFlushTimer = null;
  _sessionLoggedBytes += Buffer.byteLength(chunk, 'utf8');
  if (_sessionLoggedBytes >= MAX_BACKEND_LOG_BYTES) {
    _sessionLoggedBytes = 0;
    rotateBackendLogIfOversized();
  }
  try {
    fs.appendFile(LOG_FILE, chunk, 'utf8', () => {});
  } catch (_) {}
}

function _flushSystemLogsSync() {
  if (_systemLogFlushTimer) {
    clearTimeout(_systemLogFlushTimer);
    _systemLogFlushTimer = null;
  }
  if (_systemLogBuffer.length === 0) return;
  const chunk = _systemLogBuffer.join('');
  _systemLogBuffer.length = 0;
  try {
    fs.appendFileSync(LOG_FILE, chunk, 'utf8');
  } catch (_) {}
}

function appendSystemLog(line) {
  _systemLogBuffer.push(line);
  if (!_systemLogFlushTimer) {
    _systemLogFlushTimer = setTimeout(_flushSystemLogs, 250);
  }
}

function runStartupUpgradeHygiene() {
  try {
    if (typeof appUpdater.cleanupStaleUpdateFiles === 'function') {
      appUpdater.cleanupStaleUpdateFiles();
    }
  } catch (_) {}
  const dataDir = path.dirname(CONFIG_PATH);
  try {
    const obsoleteDump = path.join(dataDir, 'dom_dumps', 'team_save_network_post.json');
    if (fs.existsSync(obsoleteDump)) {
      fs.unlinkSync(obsoleteDump);
    }
  } catch (_) {}
  try {
    const metaPath = path.join(dataDir, 'app_meta.json');
    const curVer = app.getVersion();
    let prevVer = '';
    if (fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        if (meta && typeof meta.version === 'string') prevVer = meta.version.trim();
      } catch (_) {}
    }
    if (prevVer !== curVer) {
      backendLog('HostInit', `App version transition: v${prevVer || '0.0.0'} -> v${curVer}`);
      const bundledGymPath = path.join(__dirname, 'gym_leaders.json');
      const targetGymPath = path.join(dataDir, 'gym_leaders.json');
      if (fs.existsSync(bundledGymPath)) {
        try {
          const gymRaw = fs.readFileSync(bundledGymPath, 'utf8');
          JSON.parse(gymRaw);
          writeFileAtomicSync(targetGymPath, gymRaw);
        } catch (_) {}
      }
      writeFileAtomicSync(metaPath, JSON.stringify({
        version: curVer,
        updatedAt: new Date().toISOString()
      }, null, 2));
    }
  } catch (_) {}
}

function backendLog(tag, msg) {
  const ts = new Date().toISOString().split('T')[1].slice(0, 12);
  appendSystemLog(`[${ts}] [${tag}] ${msg}\n`);
}

function deepMerge(target, source) {
  const output = Object.assign({}, target);
  if (source && typeof source === 'object') {
    Object.keys(source).forEach(key => {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        output[key] = deepMerge(target[key] || {}, source[key]);
      } else {
        output[key] = source[key];
      }
    });
  }
  return output;
}

function loadConfig() {
  let defaults = {
    dummyAccount: { username: '', password: '', autoLogin: false },
    network: { useProxy: false, proxyRules: '', proxyBypass: '<local>' },
    settings: {
      profile: 'flagged_network_stealth',
      walkMode: 'wander',
      stepsPerDirection: 5,
      baseDelay: 2100,
      jitter: 550,
      minSafetyFloor: 1700,
      enableMicroBreaks: true,
      enableIdlePauses: true,
      soundAlert: true,
      autoPauseOnTarget: true,
      avoidDuplicates: true,
      autoStartOnMap: true,
      autoStartDelay: 3,
      hideAdsCosmetically: true,
      autoCatchMasterBall: false,
      pvpCandidateTier: 'ANY'
    },
    safety: {
      enableDeadManSwitch: true,
      autoStopMinMinutes: 5,
      autoStopMaxMinutes: 30,
      enableForcedBreaks: true,
      breakMinSteps: 50,
      breakMaxSteps: 200,
      breakMinDurationSec: 45,
      breakMaxDurationSec: 200,
      enableDailyCeilings: true,
      dailyStepMin: 500,
      dailyStepMax: 1000,
      dailyCatchMin: 10,
      dailyCatchMax: 20,
      antiBotEmergencyHalt: true
    }
  };
  try {
    const bundled = fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8');
    defaults = deepMerge(defaults, JSON.parse(bundled));
  } catch (_) {}

  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      return deepMerge(defaults, JSON.parse(raw));
    }
  } catch (_) {}

  return defaults;
}

function saveConfig(cfg) {
  try {
    const dir = path.dirname(CONFIG_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tempPath = CONFIG_PATH + '.tmp';
    const bakPath = CONFIG_PATH + '.bak';
    const jsonStr = JSON.stringify(cfg, null, 2);
    fs.writeFileSync(tempPath, jsonStr, 'utf8');
    if (fs.existsSync(CONFIG_PATH)) {
      try { fs.copyFileSync(CONFIG_PATH, bakPath); } catch (_) {}
    }
    fs.renameSync(tempPath, CONFIG_PATH);
    if (!app.isPackaged) {
      try {
        fs.writeFileSync(path.join(__dirname, 'config.json'), jsonStr, 'utf8');
      } catch (_) {}
    }
  } catch (err) {
    try {
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
    } catch (fallbackErr) {
      console.error('Failed to save config:', fallbackErr);
    }
  }
}

// IPC config handlers for renderer synchronization
ipcMain.on('get-config-path-sync', (event) => {
  event.returnValue = CONFIG_PATH;
});

ipcMain.on('get-log-path-sync', (event) => {
  event.returnValue = LOG_FILE;
});

ipcMain.handle('get-config-json', async () => {
  return loadConfig();
});

ipcMain.handle('save-config-json', async (event, newConfig) => {
  try {
    saveConfig(newConfig);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('open-log-file', async () => {
  const { shell } = require('electron');
  try {
    if (fs.existsSync(LOG_FILE)) {
      await shell.openPath(LOG_FILE);
    } else {
      await shell.openPath(path.dirname(LOG_FILE));
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Dynamic team-save contract introspection and passive wire token observer
const TEAM_CHANGE_CONTRACT_DEFAULT = {
  endpoint: '/ajax/team/edit/save',
  paramName: 'tok',
  varName: 'teammovetok'
};
const TEAM_SAVE_TOKEN_TTL_MS = 30 * 60 * 1000;
const TEAM_SAVE_TOKEN_RE = /^[a-zA-Z0-9_~./+=-]{4,256}$/;
const TEAM_SAVE_PARAM_KEY_RE = /^[a-zA-Z0-9_]{2,40}$/;
const TEAM_SAVE_IGNORED_PARAMS = new Set([
  'mem[]', 'mem', 'usess', 'do', 'act', 'secret', 'cf-turnstile-response'
]);
const TEAM_SAVE_TOKEN_BLOCKLIST = new Set([
  'true', 'false', 'null', 'undefined', 'none', 'error', 'success', 'function',
  'return', 'window', 'document', 'tok', 'teammovetok', 'logouttok', 'save',
  'team', 'edit', 'post', 'ajax', 'json', 'html', 'text', 'utf8', 'button',
  'submit', 'hidden', 'mismatch', 'atleast1', 'dberror'
]);
const TEAM_CHANGE_RESERVED_VARS = new Set([
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p',
  'this', 'true', 'false', 'null', 'undefined', 'window', 'document', 'event', 'data', 'str'
]);
const teamChangeContractCache = new Map();
const observedTeamSaveTokens = [];
const rejectedTeamSaveTokens = new Set();

function resetTeamSaveCaches() {
  teamChangeContractCache.clear();
  observedTeamSaveTokens.length = 0;
  rejectedTeamSaveTokens.clear();
}

function maskPostBodyForLog(postBody) {
  if (!postBody) return '';
  return String(postBody).replace(
    /(^|&)([a-zA-Z0-9_]*(?:tok|token|csrf|secret|password|pass)[a-zA-Z0-9_]*)=([^&]*)/gi,
    (_m, sep, key, val) => {
      if (!val || val.length < 4) return sep + key + '=***';
      return sep + key + '=' + val.slice(0, 4) + '...(len=' + val.length + ')';
    }
  );
}

function parseTeamChangeSaveContract(jsSource) {
  const src = String(jsSource || '');
  const fallback = Object.assign({}, TEAM_CHANGE_CONTRACT_DEFAULT);
  if (!src) return fallback;

  let body = src;
  const fnMatch = src.match(/(?:function\s+SaveState\s*\([^)]*\)|SaveState\s*=\s*function\s*\([^)]*\))\s*\{/);
  if (fnMatch && typeof fnMatch.index === 'number') {
    body = src.slice(fnMatch.index, fnMatch.index + 2200);
  }

  let endpoint = fallback.endpoint;
  const epMatch = body.match(/\$\.post\s*\(\s*["'](\/ajax\/team\/[^"']+)["']/);
  if (epMatch && epMatch[1]) {
    endpoint = epMatch[1];
  }

  let paramName = fallback.paramName;
  let varName = fallback.varName;

  const concatMatch = body.match(/["'](?:&)?([a-zA-Z0-9_]+)=["']\s*\+\s*(?:encodeURIComponent\s*\(\s*)?([a-zA-Z_$][a-zA-Z0-9_$.]*)/);
  if (concatMatch && concatMatch[1] && concatMatch[2]) {
    const candParam = concatMatch[1];
    const candVar = concatMatch[2].replace(/^window\./, '');
    if (candParam !== 'mem' && !TEAM_CHANGE_RESERVED_VARS.has(candVar.toLowerCase())) {
      paramName = candParam;
      varName = candVar;
    }
  } else {
    const objMatch = body.match(/\$\.post\s*\(\s*["']\/ajax\/team\/[^"']+["']\s*,\s*\{[^}]*\b([a-zA-Z0-9_]*tok[a-zA-Z0-9_]*|csrf[a-zA-Z0-9_]*)\s*:\s*([a-zA-Z_$][a-zA-Z0-9_$.]*)/i);
    if (objMatch && objMatch[1] && objMatch[2]) {
      const candParam = objMatch[1];
      const candVar = objMatch[2].replace(/^window\./, '');
      if (!TEAM_CHANGE_RESERVED_VARS.has(candVar.toLowerCase())) {
        paramName = candParam;
        varName = candVar;
      }
    }
  }

  return { endpoint, paramName, varName };
}

function promoteObservedTeamToken(paramName, value) {
  const key = String(paramName || 'tok').trim();
  const val = String(value || '').trim();
  if (!key || !TEAM_SAVE_PARAM_KEY_RE.test(key)) return;
  if (TEAM_SAVE_IGNORED_PARAMS.has(key.toLowerCase())) return;
  if (!TEAM_SAVE_TOKEN_RE.test(val)) return;
  if (TEAM_SAVE_TOKEN_BLOCKLIST.has(val.toLowerCase())) return;
  if (rejectedTeamSaveTokens.has(val)) return;
  const existingIdx = observedTeamSaveTokens.findIndex(entry => entry.value === val && entry.paramName === key);
  if (existingIdx !== -1) {
    observedTeamSaveTokens.splice(existingIdx, 1);
  }
  observedTeamSaveTokens.unshift({ paramName: key, value: val, observedAt: Date.now() });
  if (observedTeamSaveTokens.length > 4) {
    observedTeamSaveTokens.length = 4;
  }
}

function recordObservedTeamSavePost(url, postBody) {
  if (!url || !postBody) return;
  const lowerUrl = String(url).toLowerCase();
  if (!lowerUrl.includes('/ajax/team/edit/save') && !lowerUrl.includes('/ajax/team/save')) return;
  try {
    const params = new URLSearchParams(String(postBody));
    for (const [k, v] of params.entries()) {
      if (!TEAM_SAVE_IGNORED_PARAMS.has(String(k || '').toLowerCase()) && TEAM_SAVE_PARAM_KEY_RE.test(k) && TEAM_SAVE_TOKEN_RE.test(v)) {
        promoteObservedTeamToken(k, v);
      }
    }
  } catch (_) {}
}

function setupSessionHardening(ses, config) {
  // A. Apply Proxy if enabled
  if (config.network && config.network.useProxy && config.network.proxyRules) {
    ses.setProxy({
      proxyRules: config.network.proxyRules,
      proxyBypassRules: config.network.proxyBypass || '<local>'
    }).catch(err => console.error('setProxy error:', err));
  } else {
    ses.setProxy({ proxyRules: 'direct://' }).catch(() => {});
  }

  // Enforce session-wide User-Agent matching genuine Chromium engine
  ses.setUserAgent(CLEAN_CHROME_USER_AGENT);

  // B. HTTP Header Sanitization & Consistent Google Chrome Fingerprint
  ses.webRequest.onBeforeSendHeaders((details, callback) => {
    const headers = Object.assign({}, details.requestHeaders);

    // Enforce uniform standard Chrome User-Agent across all frames (including Turnstile challenges)
    headers['User-Agent'] = CLEAN_CHROME_USER_AGENT;
    headers['sec-ch-ua'] = '"Chromium";v="' + CHROME_MAJOR + '", "Google Chrome";v="' + CHROME_MAJOR + '", "Not(A:Brand";v="24"';
    headers['sec-ch-ua-mobile'] = '?0';
    headers['sec-ch-ua-platform'] = '"Windows"';
    headers['Accept-Language'] = 'en-US,en;q=0.9';

    // Strip automation headers
    delete headers['X-Requested-With'];
    delete headers['X-DevTools-Emulate-Network-Conditions-Client-Id'];

    // Strict parity for native DelugeRPG AJAX endpoints
    if (details.url && details.url.includes('/ajax/')) {
      headers['X-Requested-With'] = 'XMLHttpRequest';
      if (details.url.includes('/ajax/team/edit/')) {
        headers['Referer'] = 'https://www.delugerpg.com/team/edit';
      }
    }

    callback({ requestHeaders: headers });
  });

  // C. Network POST & AJAX Interceptor: Tracks dispatched actions and round-trip server feedback
  const inFlightAjaxRequests = new Map();

  ses.webRequest.onBeforeRequest({ urls: ['*://*.delugerpg.com/*'] }, (details, callback) => {
    callback({});
    const isCloudflareOrMapPoll = details.url && (details.url.includes('/cdn-cgi/') || details.url.includes('/ajax/map/positions/'));
    const isAjaxOrPost = (details.method === 'POST' || (details.url && details.url.includes('/ajax/'))) && !isCloudflareOrMapPoll;
    if (isAjaxOrPost) {
      let teamSaveIds = null;
      if (details.method === 'POST' && details.url && (details.url.includes('/ajax/team/edit/save') || details.url.includes('/ajax/team/save')) && details.uploadData && details.uploadData.length > 0) {
        try {
          const bodyParts = [];
          for (const item of details.uploadData) {
            if (item && item.bytes) {
              bodyParts.push(Buffer.from(item.bytes).toString('utf8'));
            }
          }
          const params = new URLSearchParams(bodyParts.join(''));
          const rawIds = params.getAll('mem[]').concat(params.getAll('mem'));
          const seen = new Set();
          const extracted = [];
          for (const rawId of rawIds) {
            const cleanId = String(rawId || '').trim();
            if (cleanId && !seen.has(cleanId) && extracted.length < 6) {
              seen.add(cleanId);
              extracted.push(cleanId);
            }
          }
          if (extracted.length > 0) teamSaveIds = extracted;
        } catch (_) {}
      }
      inFlightAjaxRequests.set(details.id, {
        url: details.url,
        method: details.method,
        startTime: Date.now(),
        teamSaveIds
      });
    }

    if (details.method === 'POST' && !isCloudflareOrMapPoll) {
      setImmediate(() => {
        try {
          let postBody = '';
          if (details.uploadData && details.uploadData.length > 0) {
            const parts = [];
            for (const item of details.uploadData) {
              if (item.bytes) {
                parts.push(Buffer.from(item.bytes).toString('utf8'));
              }
            }
            postBody = parts.join('');
          }
          backendLog('NETWORK_POST', `${details.url} -> ${maskPostBodyForLog(postBody)}`);

          if (details.url && (details.url.includes('/ajax/team/edit/save') || details.url.includes('/ajax/team/save'))) {
            recordObservedTeamSavePost(details.url, postBody);
          }
        } catch (err) {
          console.error('[NetworkIntercept] Error:', err);
        }
      });
    }
  });

  ses.webRequest.onCompleted({ urls: ['*://*.delugerpg.com/*'] }, (details) => {
    const tracked = inFlightAjaxRequests.get(details.id);
    if (tracked) {
      inFlightAjaxRequests.delete(details.id);
      const elapsed = Date.now() - tracked.startTime;
      const shortUrl = tracked.url.replace(/^https?:\/\/[^\/]+/, '');
      backendLog('NETWORK_FEEDBACK', `${tracked.method} ${shortUrl} -> Status: ${details.statusCode} (${elapsed}ms)`);
      const feedbackPayload = {
        method: tracked.method,
        url: shortUrl,
        status: details.statusCode,
        elapsedMs: elapsed,
        success: details.statusCode >= 200 && details.statusCode < 400
      };
      if (feedbackPayload.success && Array.isArray(tracked.teamSaveIds) && tracked.teamSaveIds.length > 0) {
        feedbackPayload.teamSaveIds = tracked.teamSaveIds;
      }
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
        mainWindow.webContents.send('action-feedback-event', feedbackPayload);
      }
    }
  });

  ses.webRequest.onErrorOccurred({ urls: ['*://*.delugerpg.com/*'] }, (details) => {
    const tracked = inFlightAjaxRequests.get(details.id);
    if (tracked) {
      inFlightAjaxRequests.delete(details.id);
      const elapsed = Date.now() - tracked.startTime;
      const shortUrl = tracked.url.replace(/^https?:\/\/[^\/]+/, '');
      backendLog('NETWORK_FEEDBACK', `FAILED: ${tracked.method} ${shortUrl} -> Error: ${details.error} (${elapsed}ms)`);
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
        mainWindow.webContents.send('action-feedback-event', {
          method: tracked.method,
          url: shortUrl,
          status: 0,
          error: details.error,
          elapsedMs: elapsed,
          success: false
        });
      }
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 1080,
    minWidth: 960,
    minHeight: 640,
    title: 'DelugeRPGrind',
    icon: path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    backgroundColor: '#111418',
    webPreferences: {
      webviewTag: true,
      nodeIntegration: true,
      contextIsolation: false,
      backgroundThrottling: false
    }
  });

  // Register native Edit Menu for keyboard shortcuts (Ctrl+C, Ctrl+V, Ctrl+A, Backspace) while keeping UI clean
  const menuTemplate = [
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'pasteAndMatchStyle' },
        { role: 'delete' },
        { role: 'selectAll' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));
  mainWindow.setAutoHideMenuBar(true);
  mainWindow.setMenuBarVisibility(false);

  mainWindow.loadFile(path.join(__dirname, 'app.html'));

  // Shield desktop client host window: never navigate mainWindow away from app.html
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
    }
  });

  // Intercept F5 / Ctrl+R / Ctrl+Shift+R on host window: forward solely to webview reload
  mainWindow.webContents.on('before-input-event', (inputEvent, input) => {
    if (input.type === 'keyDown') {
      const keyLower = (input.key || '').toLowerCase();
      if (input.key === 'F5' || ((input.control || input.meta) && keyLower === 'r')) {
        inputEvent.preventDefault();
        mainWindow.webContents.send('reload-command');
        return;
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    const config = loadConfig();
    const ses = session.fromPartition('persist:delugerpg');
    setupSessionHardening(ses, config);
    runStartupUpgradeHygiene();

  // Private in-memory session store for guest preload (prevents touching window.sessionStorage)
  const preloadSessionMemoryStore = Object.create(null);

  // IPC Handler: Clear storage and cache for a clean identity slate
  ipcMain.handle('clear-session-data', async () => {
    try {
      let clearedCookies = 0;
      // 1. Wipe private in-memory preload store & cached team-save tokens
      for (const k in preloadSessionMemoryStore) {
        delete preloadSessionMemoryStore[k];
      }
      resetTeamSaveCaches();
      const withTimeout = (promise, ms) => Promise.race([
        promise,
        new Promise(resolve => setTimeout(resolve, ms))
      ]);
      // 2. Explicitly remove every cookie from the persistent cookie jar and flush to disk
      try {
        const allCookies = await withTimeout(ses.cookies.get({}), 800);
        if (Array.isArray(allCookies) && allCookies.length > 0) {
          clearedCookies = allCookies.length;
          await withTimeout(Promise.all(allCookies.map(c => {
            const rawDomain = (c.domain || 'delugerpg.com').replace(/^\./, '');
            const scheme = c.secure ? 'https://' : 'http://';
            const cookieUrl = scheme + rawDomain + (c.path || '/');
            return ses.cookies.remove(cookieUrl, c.name).catch(() => {});
          })), 1200);
        }
        if (typeof ses.cookies.flushStore === 'function') {
          await withTimeout(ses.cookies.flushStore(), 600);
        }
      } catch (_) {}
      // 3. Wipe Chromium persistent partition storages, auth cache, & HTTP cache
      await withTimeout(ses.clearStorageData({
        storages: ['cookies', 'filesystem', 'indexdb', 'localstorage', 'shadercache', 'websql', 'serviceworkers', 'cachestorage']
      }), 2000);
      if (typeof ses.clearAuthCache === 'function') {
        try { await withTimeout(ses.clearAuthCache(), 500); } catch (_) {}
      }
      await withTimeout(ses.clearCache(), 1000);
      try {
        if (typeof ses.cookies.flushStore === 'function') {
          await withTimeout(ses.cookies.flushStore(), 600);
        }
      } catch (_) {}
      // 4. Also clear any delugerpg.com cookies/cache lingering in defaultSession
      try {
        if (session && session.defaultSession && session.defaultSession !== ses) {
          const defCookies = await withTimeout(session.defaultSession.cookies.get({ domain: 'delugerpg.com' }), 600);
          if (Array.isArray(defCookies) && defCookies.length > 0) {
            await withTimeout(Promise.all(defCookies.map(c => {
              const rawDomain = (c.domain || 'delugerpg.com').replace(/^\./, '');
              const scheme = c.secure ? 'https://' : 'http://';
              const cookieUrl = scheme + rawDomain + (c.path || '/');
              return session.defaultSession.cookies.remove(cookieUrl, c.name).catch(() => {});
            })), 800);
          }
          await withTimeout(session.defaultSession.clearCache(), 600);
        }
      } catch (_) {}
      return { success: true, clearedCookies };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // IPC Handler: Soft Battle Cache Flush (Purges client storage & HTTP cache without touching auth cookies)
  ipcMain.handle('soft-session-flush', async () => {
    try {
      resetTeamSaveCaches();
      const withTimeout = (promise, ms) => Promise.race([
        promise,
        new Promise(resolve => setTimeout(resolve, ms))
      ]);
      await withTimeout(ses.clearCache(), 600);
      await withTimeout(ses.clearStorageData({
        storages: ['cachestorage', 'websql', 'serviceworkers']
      }), 800);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.on('preload-session-store', (event, payload) => {
    try {
      const act = payload && payload.action;
      const key = payload && payload.key;
      if (act === 'getAll') {
        event.returnValue = Object.assign({}, preloadSessionMemoryStore);
      } else if (act === 'get' && key) {
        event.returnValue = Object.prototype.hasOwnProperty.call(preloadSessionMemoryStore, key)
          ? preloadSessionMemoryStore[key]
          : null;
      } else if (act === 'set' && key) {
        preloadSessionMemoryStore[key] = String(payload.value);
        event.returnValue = true;
      } else if (act === 'remove' && key) {
        delete preloadSessionMemoryStore[key];
        event.returnValue = true;
      } else {
        event.returnValue = null;
      }
    } catch (_) {
      event.returnValue = null;
    }
  });

  ipcMain.on('preload-session-store-async', (event, payload) => {
    try {
      const act = payload && payload.action;
      const key = payload && payload.key;
      if (act === 'set' && key) {
        preloadSessionMemoryStore[key] = String(payload.value);
      } else if (act === 'remove' && key) {
        delete preloadSessionMemoryStore[key];
      }
    } catch (_) {}
  });

  // IPC Handler: Recover from HTTP 403 Forbidden by purging poisoned Cloudflare cookies & cache
  ipcMain.handle('recover-forbidden-session', async () => {
    try {
      resetTeamSaveCaches();
      const cookies = await ses.cookies.get({});
      for (const c of cookies) {
        if (c.name && (c.name.startsWith('__cf') || c.name.startsWith('_cf') || c.name === 'cf_clearance')) {
          const proto = c.secure ? 'https://' : 'http://';
          const dom = (c.domain || '').replace(/^\./, '');
          await ses.cookies.remove(proto + dom + (c.path || '/'), c.name).catch(() => {});
        }
      }
      await ses.clearCache();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // IPC Handler: Force-restart a hung guest <webview> renderer without restarting the desktop client
  ipcMain.handle('recover-hung-webview', async (event, payload) => {
    try {
      const targetId = payload && Number.isFinite(Number(payload.webContentsId))
        ? Number(payload.webContentsId)
        : null;
      const requestedUrl = (payload && typeof payload.targetUrl === 'string' && /^https?:\/\//i.test(payload.targetUrl))
        ? payload.targetUrl
        : 'https://www.delugerpg.com/map';
      if (targetId === null) {
        return { success: false, error: 'Missing webContentsId' };
      }
      const wc = webContents.fromId(targetId);
      if (!wc || wc.isDestroyed() || (typeof wc.getType === 'function' && wc.getType() !== 'webview')) {
        return { success: false, error: 'Target webview not found' };
      }
      const ts = new Date().toISOString().substring(11, 23);
      appendSystemLog(`[${ts}] [RELOAD_RECOVERY] Force-restarting hung webview renderer for ${requestedUrl}\n`);
      wc.forcefullyCrashRenderer();
      await new Promise(resolve => setTimeout(resolve, 150));
      if (!wc.isDestroyed()) {
        wc.loadURL(requestedUrl).catch(() => {});
      }
      return { success: true, targetUrl: requestedUrl };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // IPC Handler: Dynamically update and apply proxy settings
  ipcMain.handle('apply-proxy', async (event, proxySettings) => {
    try {
      const currentConfig = loadConfig();
      currentConfig.network = proxySettings;
      saveConfig(currentConfig);

      if (proxySettings.useProxy && proxySettings.proxyRules) {
        await ses.setProxy({
          proxyRules: proxySettings.proxyRules,
          proxyBypassRules: proxySettings.proxyBypass || '<local>'
        });
      } else {
        await ses.setProxy({ proxyRules: 'direct://' });
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // IPC Handler: Restore native OS window focus for keyboard input reliability
  ipcMain.on('restore-window-focus', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.focus();
    }
  });

  ipcMain.handle('inspect-teamchange-script', async (_event, scriptUrl) => {
    try {
      const parsed = new URL(String(scriptUrl || ''));
      const allowedOrigin = parsed.origin === 'https://assets.delugerpg.com' || parsed.origin === 'https://www.delugerpg.com';
      if (!allowedOrigin || !/\/teamchange\.js$/i.test(parsed.pathname)) {
        return { ok: false, contract: null };
      }
      const cacheKey = parsed.href;
      if (teamChangeContractCache.has(cacheKey)) {
        return { ok: true, contract: teamChangeContractCache.get(cacheKey), cached: true };
      }
      if (typeof ses.fetch !== 'function') {
        return { ok: false, contract: null };
      }
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        try { controller.abort(); } catch (_) {}
      }, 4000);
      let resp;
      try {
        resp = await ses.fetch(cacheKey, { signal: controller.signal });
      } finally {
        clearTimeout(timeoutId);
      }
      if (!resp || !resp.ok) {
        return { ok: false, contract: null };
      }
      const jsText = await resp.text();
      const contract = parseTeamChangeSaveContract(jsText);
      teamChangeContractCache.set(cacheKey, contract);
      return { ok: true, contract, cached: false };
    } catch (_) {
      return { ok: false, contract: null };
    }
  });

  ipcMain.handle('get-observed-team-tokens', async () => {
    const now = Date.now();
    for (let i = observedTeamSaveTokens.length - 1; i >= 0; i--) {
      const entry = observedTeamSaveTokens[i];
      if (!entry || (now - (entry.observedAt || 0)) >= TEAM_SAVE_TOKEN_TTL_MS || rejectedTeamSaveTokens.has(entry.value)) {
        observedTeamSaveTokens.splice(i, 1);
      }
    }
    return observedTeamSaveTokens.map(entry => ({
      paramName: entry.paramName,
      value: entry.value,
      observedAt: entry.observedAt
    }));
  });

  ipcMain.handle('report-team-token-result', async (_event, payload) => {
    try {
      const token = payload && typeof payload.token === 'string' ? payload.token.trim() : '';
      const paramName = payload && typeof payload.paramName === 'string' && payload.paramName.trim() ? payload.paramName.trim() : 'tok';
      if (token && TEAM_SAVE_TOKEN_RE.test(token)) {
        if (payload.valid === true) {
          rejectedTeamSaveTokens.delete(token);
          promoteObservedTeamToken(paramName, token);
        } else if (payload.valid === false) {
          if (rejectedTeamSaveTokens.size >= 64) {
            rejectedTeamSaveTokens.clear();
          }
          rejectedTeamSaveTokens.add(token);
          for (let i = observedTeamSaveTokens.length - 1; i >= 0; i--) {
            if (observedTeamSaveTokens[i] && observedTeamSaveTokens[i].value === token) {
              observedTeamSaveTokens.splice(i, 1);
            }
          }
        }
      }
    } catch (_) {}
    return { ok: true };
  });

  // App Update Checker & Installer IPC Handlers
  let activeUpdateDownload = null;
  let isAppUpdating = false;

  ipcMain.handle('get-app-version-info', () => ({
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    isPortable: Boolean(process.env.PORTABLE_EXECUTABLE_FILE)
  }));

  ipcMain.handle('check-for-updates', async () => {
    const isPortable = Boolean(process.env.PORTABLE_EXECUTABLE_FILE);
    const result = await appUpdater.checkForUpdates({
      currentVersion: app.getVersion(),
      isPortable
    });
    const ts = new Date().toISOString().substring(11, 23);
    if (result && result.success) {
      appendSystemLog(`[${ts}] [APP_UPDATER] Checked v${result.currentVersion} -> latest v${result.latestVersion} (updateAvailable=${result.updateAvailable}, mode=${result.mode})\n`);
    } else {
      appendSystemLog(`[${ts}] [APP_UPDATER] Check failed: ${(result && result.error) || 'unknown'}\n`);
    }
    return result;
  });

  ipcMain.handle('start-app-update', async (event, payload) => {
    if (isAppUpdating) {
      return { success: false, error: 'Update already in progress' };
    }
    const isPortable = Boolean(process.env.PORTABLE_EXECUTABLE_FILE);
    let updateInfo = payload && payload.asset ? payload : null;
    if (!updateInfo || !updateInfo.asset || !updateInfo.asset.downloadUrl) {
      const checked = await appUpdater.checkForUpdates({
        currentVersion: app.getVersion(),
        isPortable
      });
      if (!checked || !checked.success || !checked.updateAvailable || !checked.asset) {
        return {
          success: false,
          error: (checked && checked.error) || 'No valid update installer found for this release'
        };
      }
      updateInfo = checked;
    }

    isAppUpdating = true;
    const sendProgress = (prog) => {
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
        mainWindow.webContents.send('app-update-progress', prog);
      }
    };

    const tsStart = new Date().toISOString().substring(11, 23);
    appendSystemLog(`[${tsStart}] [APP_UPDATER] Downloading ${updateInfo.asset.name} (${updateInfo.asset.size || 0} bytes)\n`);

    try {
      activeUpdateDownload = appUpdater.downloadUpdateAsset(updateInfo.asset, sendProgress);
      const installerPath = await activeUpdateDownload.promise;
      activeUpdateDownload = null;

      sendProgress({
        stage: 'installing',
        percent: 100,
        transferred: updateInfo.asset.size || 0,
        total: updateInfo.asset.size || 0,
        speedBps: 0,
        fileName: updateInfo.asset.name,
        message: 'Opening updater window & closing client...'
      });

      const tsInst = new Date().toISOString().substring(11, 23);
      appendSystemLog(`[${tsInst}] [APP_UPDATER] Handing off to visible updater (${updateInfo.mode || (isPortable ? 'portable' : 'nsis')})\n`);

      const launchInfo = await appUpdater.launchUpdateAndQuit({
        installerPath,
        mode: updateInfo.mode || (isPortable ? 'portable' : 'nsis'),
        currentPid: process.pid,
        execPath: process.execPath,
        portableExePath: process.env.PORTABLE_EXECUTABLE_FILE || '',
        isPackaged: app.isPackaged,
        currentVersion: app.getVersion(),
        targetVersion: updateInfo.latestVersion || '',
        appQuitFn: () => {
          _flushSystemLogsSync();
          try {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.close();
            }
          } catch (_) {}
          app.quit();
        }
      });
      const tsLaunched = new Date().toISOString().substring(11, 23);
      appendSystemLog(`[${tsLaunched}] [APP_UPDATER] Updater confirmed active via ${launchInfo.launchedVia} (log: ${launchInfo.logPath})\n`);
      return { success: true };
    } catch (err) {
      activeUpdateDownload = null;
      isAppUpdating = false;
      const tsErr = new Date().toISOString().substring(11, 23);
      const msg = (err && err.message) ? err.message : 'Failed to install update';
      appendSystemLog(`[${tsErr}] [APP_UPDATER] Update aborted: ${msg}\n`);
      return {
        success: false,
        cancelled: Boolean(err && err.cancelled),
        error: msg
      };
    }
  });

  ipcMain.handle('cancel-app-update', async () => {
    if (activeUpdateDownload && typeof activeUpdateDownload.cancel === 'function') {
      activeUpdateDownload.cancel();
      activeUpdateDownload = null;
      isAppUpdating = false;
      return { success: true };
    }
    return { success: false };
  });

  // Register zoom shortcuts and security policies across all window frames, iframes and webviews
  app.on('web-contents-created', (event, contents) => {
    contents.setWindowOpenHandler((details) => {
      const url = details && details.url ? details.url : '';
      if (url && (url.includes('delugerpg.com') || url.startsWith('http'))) {
        setImmediate(() => {
          try {
            if (!contents.isDestroyed() && typeof contents.loadURL === 'function') {
              contents.loadURL(url).catch(() => {});
            }
          } catch (_) {}
        });
      }
      return { action: 'deny' };
    });
    try {
      if (typeof contents.setBackgroundThrottling === 'function') {
        contents.setBackgroundThrottling(false);
      }
    } catch (_) {}
    try {
      const currentCfg = loadConfig();
      if (currentCfg.network && currentCfg.network.useProxy && typeof contents.setWebRTCIPHandlingPolicy === 'function') {
        contents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
      }
    } catch (_) {}

    contents.on('console-message', (e, level, message) => {
      if (isAdOrTrackerNoise(message)) return;
      if (contents.getType && contents.getType() === 'webview') return;
      const trimmedMsg = String(message || '').replace(/\x1B\[[0-9;]*m/g, '').trim();
      if (/^\[(?:HostInit|BATTLE_ACTION_EVAL|USER_CLICK|AdsListener|BATTLE_[A-Z0-9_]*|ACTION_[A-Z0-9_]*|MATCH_TRACK|LOOP_ENGINE|EXP_CALIBRATOR|WebviewConsole|NETWORK_[A-Z0-9_]*|SecurityChallenge|TEAM_[A-Z0-9_]*|TRAINER_SYNC|BOT_ACTION|MoveSuccess|StepDispatch|StepPendingRecovery|SendKeyStepError|PreDispatchGuard|PreloadError|MicroBreak|IdlePause|Collision|Evading|FallbackTimer|IPC_[A-Z0-9_]*|AutoCatchGuard|AutoStart|RELOAD[A-Z0-9_]*|WEBVIEW[A-Z0-9_]*|GuestInput|ManualNavigation|NAVIGATION_GUARD|MapRotation|GMAX_LOOP|GMAX_[A-Z0-9_]*|APP_UPDATER|AnchorMap|AI_TACTIC|Wander|MATCH TRACKER|ROSTER_HARVESTER|TRAINING_LOCK|BoxScan|SafetyAutoStop|SafetyBreak|SafetyHalt|FilterConfig|Settings|AccountSwitch|SESSION_WIPE|HuntingStart|HuntingPause|TargetHalt|TargetDuplicate|Encounter|AutoCatch|TeamSaveFallback|DOM_[A-Z0-9_]*|XHR_[A-Z0-9_]*|UNIQUENESS|PostCaptchaResume|PostCaptcha[A-Za-z0-9_]*)\]/.test(trimmedMsg)) {
        return;
      }
      const ts = new Date().toISOString().substring(11, 23);
      const line = `[${ts}] [WebContents Console] ${message}\n`;
      try {
        process.stdout.write(line);
      } catch (_) {}
      appendSystemLog(line);
    });

    if (contents.getType && contents.getType() === 'webview') {
      contents.on('unresponsive', () => {
        const ts = new Date().toISOString().substring(11, 23);
        const curUrl = (!contents.isDestroyed() && typeof contents.getURL === 'function') ? contents.getURL() : '';
        appendSystemLog(`[${ts}] [WEBVIEW_UNRESPONSIVE] Guest renderer hung on ${curUrl}\n`);
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
          mainWindow.webContents.send('webview-hung-state', { hung: true, url: curUrl });
        }
      });
      contents.on('responsive', () => {
        const ts = new Date().toISOString().substring(11, 23);
        const curUrl = (!contents.isDestroyed() && typeof contents.getURL === 'function') ? contents.getURL() : '';
        appendSystemLog(`[${ts}] [WEBVIEW_RESPONSIVE] Guest renderer recovered on ${curUrl}\n`);
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
          mainWindow.webContents.send('webview-hung-state', { hung: false, url: curUrl });
        }
      });
    }

    contents.on('before-input-event', (inputEvent, input) => {
      if (input.type === 'keyDown') {
        const keyLower = (input.key || '').toLowerCase();
        if (input.key === 'F5' || ((input.control || input.meta) && keyLower === 'r')) {
          inputEvent.preventDefault();
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('reload-command');
          }
          return;
        }
      }
      if (input.type === 'keyDown' && (input.control || input.meta)) {
        if (input.key === '=' || input.key === '+' || input.code === 'NumpadAdd' || input.code === 'Equal') {
          inputEvent.preventDefault();
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('zoom-command', 'in');
          }
        } else if (input.key === '-' || input.key === '_' || input.code === 'NumpadSubtract' || input.code === 'Minus') {
          inputEvent.preventDefault();
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('zoom-command', 'out');
          }
        } else if (input.key === '0' || input.code === 'Numpad0' || input.code === 'Digit0') {
          inputEvent.preventDefault();
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('zoom-command', 'reset');
          }
        }
      }
    });
  });

  createWindow();

  // Register F2 global hotkey for pause/resume
  globalShortcut.register('F2', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('hotkey-f2');
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
}

app.on('before-quit', () => {
  _flushSystemLogsSync();
});

app.on('will-quit', () => {
  _flushSystemLogsSync();
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});