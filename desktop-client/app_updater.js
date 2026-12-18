// app_updater.js - Zero-dependency GitHub Release auto-updater for DelugeRPG Desktop Client
// Supports both NSIS installed and Portable Windows builds with graceful progress and restart.
// Strictly 100% 7-bit clean ASCII.

const https = require('https');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const DEFAULT_REPO = 'mclards/delugeRPG';
const TRUSTED_RELEASE_HOSTS = new Set([
  'api.github.com',
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com'
]);

function parseSemver(raw) {
  const cleaned = String(raw || '').trim().replace(/^v/i, '').split(/[-+]/)[0];
  const parts = cleaned.split('.').map(n => parseInt(n, 10));
  return [
    Number.isFinite(parts[0]) ? parts[0] : 0,
    Number.isFinite(parts[1]) ? parts[1] : 0,
    Number.isFinite(parts[2]) ? parts[2] : 0
  ];
}

function normalizeVersionString(raw) {
  const [maj, min, pat] = parseSemver(raw);
  return `${maj}.${min}.${pat}`;
}

function compareVersions(a, b) {
  const va = parseSemver(a);
  const vb = parseSemver(b);
  for (let i = 0; i < 3; i++) {
    if (va[i] > vb[i]) return 1;
    if (va[i] < vb[i]) return -1;
  }
  return 0;
}

function isTrustedReleaseHost(urlStr) {
  try {
    const u = new URL(String(urlStr || ''));
    if (u.protocol !== 'https:') return false;
    const host = (u.hostname || '').toLowerCase();
    return TRUSTED_RELEASE_HOSTS.has(host);
  } catch (_) {
    return false;
  }
}

function sanitizeAsciiNotes(raw, maxLen = 900) {
  const clean = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/[^\x09\x0A\x20-\x7E]/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 3).trim() + '...';
}

function selectReleaseAsset(assets, mode = 'nsis') {
  if (!Array.isArray(assets) || assets.length === 0) return null;
  const exeAssets = assets.filter(a => {
    if (!a || !a.name || !a.browser_download_url) return false;
    if (!/\.exe$/i.test(String(a.name).trim())) return false;
    return isTrustedReleaseHost(a.browser_download_url);
  });
  if (exeAssets.length === 0) return null;

  let chosen = null;
  if (mode === 'portable') {
    chosen = exeAssets.find(a => !/setup/i.test(String(a.name))) || exeAssets[0];
  } else {
    chosen = exeAssets.find(a => /setup/i.test(String(a.name))) || exeAssets[0];
  }
  if (!chosen) return null;
  return {
    name: String(chosen.name).trim(),
    size: typeof chosen.size === 'number' ? chosen.size : 0,
    downloadUrl: String(chosen.browser_download_url).trim()
  };
}

function fetchGitHubJson(urlStr, userAgent, timeoutMs = 12000, redirectsLeft = 3) {
  return new Promise((resolve, reject) => {
    if (!isTrustedReleaseHost(urlStr)) {
      return reject(new Error('Untrusted release metadata host'));
    }
    const req = https.get(urlStr, {
      headers: {
        'User-Agent': userAgent || 'DelugeRPG-Stealth-Client',
        'Accept': 'application/vnd.github+json'
      }
    }, (res) => {
      const code = res.statusCode || 0;
      if ((code === 301 || code === 302 || code === 303 || code === 307 || code === 308) && res.headers.location) {
        res.resume();
        if (redirectsLeft <= 0) {
          return reject(new Error('Too many redirects while checking updates'));
        }
        const nextUrl = new URL(res.headers.location, urlStr).toString();
        return resolve(fetchGitHubJson(nextUrl, userAgent, timeoutMs, redirectsLeft - 1));
      }
      if (code < 200 || code >= 300) {
        res.resume();
        return reject(new Error(`GitHub API returned HTTP ${code}`));
      }
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', chunk => {
        raw += chunk;
        if (raw.length > 2 * 1024 * 1024) {
          req.destroy(new Error('Release metadata response too large'));
        }
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(raw));
        } catch (err) {
          reject(new Error('Invalid GitHub release JSON: ' + err.message));
        }
      });
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('Update check timed out'));
    });
    req.on('error', err => reject(err));
  });
}

async function checkForUpdates(options = {}) {
  const currentVersion = normalizeVersionString(options.currentVersion || '0.0.0');
  const repo = String(options.repo || DEFAULT_REPO).trim();
  const mode = options.isPortable ? 'portable' : 'nsis';
  const timeoutMs = typeof options.timeoutMs === 'number' ? options.timeoutMs : 12000;
  const apiUrl = `https://api.github.com/repos/${repo}/releases/latest`;

  try {
    const data = await fetchGitHubJson(apiUrl, `DelugeRPG-Stealth-Client/${currentVersion}`, timeoutMs);
    if (!data || !data.tag_name) {
      return { success: false, currentVersion, error: 'No release tag found' };
    }
    const latestVersion = normalizeVersionString(data.tag_name);
    const asset = selectReleaseAsset(data.assets || [], mode);
    const updateAvailable = compareVersions(latestVersion, currentVersion) > 0 && Boolean(asset);
    return {
      success: true,
      updateAvailable,
      currentVersion,
      latestVersion,
      releaseName: sanitizeAsciiNotes(data.name || (`v${latestVersion}`), 120),
      releaseNotes: sanitizeAsciiNotes(data.body || '', 900),
      releaseUrl: isTrustedReleaseHost(data.html_url) ? data.html_url : '',
      publishedAt: String(data.published_at || ''),
      mode,
      asset
    };
  } catch (err) {
    return {
      success: false,
      currentVersion,
      error: err && err.message ? err.message : 'Unable to reach GitHub Releases'
    };
  }
}

function downloadUpdateAsset(asset, onProgress) {
  let aborted = false;
  let activeReq = null;
  let partPath = '';

  const cleanupPart = () => {
    try {
      if (partPath && fs.existsSync(partPath)) {
        fs.unlinkSync(partPath);
      }
    } catch (_) {}
  };

  const promise = new Promise((resolve, reject) => {
    if (!asset || !asset.downloadUrl || !isTrustedReleaseHost(asset.downloadUrl)) {
      return reject(new Error('Invalid or untrusted update download URL'));
    }
    const tempDir = path.join(os.tmpdir(), 'DelugeRPG-Update');
    try {
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
    } catch (err) {
      return reject(new Error('Unable to create temp update folder: ' + err.message));
    }

    const safeFileName = path.basename(String(asset.name || 'DelugeRPG.Update.exe')).replace(/[^a-zA-Z0-9._-]/g, '_');
    const finalPath = path.join(tempDir, safeFileName);
    partPath = finalPath + '.part';
    cleanupPart();

    const startTime = Date.now();
    let lastEmitTime = 0;

    const requestUrl = (targetUrl, redirectsLeft) => {
      if (aborted) {
        cleanupPart();
        const cancelErr = new Error('Update download cancelled');
        cancelErr.cancelled = true;
        return reject(cancelErr);
      }
      if (!isTrustedReleaseHost(targetUrl)) {
        cleanupPart();
        return reject(new Error('Redirected to untrusted download host'));
      }

      activeReq = https.get(targetUrl, {
        headers: {
          'User-Agent': 'DelugeRPG-Stealth-Client',
          'Accept': 'application/octet-stream'
        }
      }, (res) => {
        const code = res.statusCode || 0;
        if ((code === 301 || code === 302 || code === 303 || code === 307 || code === 308) && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) {
            cleanupPart();
            return reject(new Error('Too many download redirects'));
          }
          const nextUrl = new URL(res.headers.location, targetUrl).toString();
          return requestUrl(nextUrl, redirectsLeft - 1);
        }
        if (code < 200 || code >= 300) {
          res.resume();
          cleanupPart();
          return reject(new Error(`Download failed with HTTP ${code}`));
        }

        const headerLen = parseInt(res.headers['content-length'] || '0', 10);
        const total = (Number.isFinite(headerLen) && headerLen > 0) ? headerLen : (asset.size || 0);
        let transferred = 0;
        const outStream = fs.createWriteStream(partPath);
        let streamFailed = false;

        const failStream = (err) => {
          if (streamFailed) return;
          streamFailed = true;
          try { outStream.destroy(); } catch (_) {}
          try { res.destroy(); } catch (_) {}
          cleanupPart();
          reject(err);
        };

        outStream.on('error', err => failStream(err));

        res.on('data', (chunk) => {
          if (aborted) {
            const cancelErr = new Error('Update download cancelled');
            cancelErr.cancelled = true;
            return failStream(cancelErr);
          }
          transferred += chunk.length;
          const now = Date.now();
          if (typeof onProgress === 'function' && (now - lastEmitTime) >= 120) {
            lastEmitTime = now;
            const elapsedSec = Math.max(0.1, (now - startTime) / 1000);
            const speedBps = Math.round(transferred / elapsedSec);
            const percent = total > 0 ? Math.min(99, Math.round((transferred / total) * 100)) : 0;
            onProgress({
              stage: 'downloading',
              percent,
              transferred,
              total,
              speedBps,
              fileName: safeFileName
            });
          }
        });

        res.on('error', err => failStream(err));

        res.pipe(outStream);

        outStream.on('finish', () => {
          if (streamFailed) return;
          outStream.close(() => {
            if (aborted) {
              cleanupPart();
              const cancelErr = new Error('Update download cancelled');
              cancelErr.cancelled = true;
              return reject(cancelErr);
            }
            if (asset.size > 0 && transferred !== asset.size) {
              cleanupPart();
              return reject(new Error(`Downloaded size mismatch (${transferred} vs ${asset.size} bytes)`));
            }
            try {
              if (fs.existsSync(finalPath)) {
                fs.unlinkSync(finalPath);
              }
              fs.renameSync(partPath, finalPath);
            } catch (err) {
              cleanupPart();
              return reject(new Error('Failed to finalize downloaded installer: ' + err.message));
            }
            if (typeof onProgress === 'function') {
              const elapsedSec = Math.max(0.1, (Date.now() - startTime) / 1000);
              onProgress({
                stage: 'downloading',
                percent: 100,
                transferred,
                total: total || transferred,
                speedBps: Math.round(transferred / elapsedSec),
                fileName: safeFileName
              });
            }
            resolve(finalPath);
          });
        });
      });

      activeReq.setTimeout(30000, () => {
        activeReq.destroy(new Error('Update download connection timed out'));
      });
      activeReq.on('error', (err) => {
        cleanupPart();
        if (aborted) {
          const cancelErr = new Error('Update download cancelled');
          cancelErr.cancelled = true;
          return reject(cancelErr);
        }
        reject(err);
      });
    };

    requestUrl(asset.downloadUrl, 5);
  });

  return {
    promise,
    cancel: () => {
      aborted = true;
      try {
        if (activeReq) activeReq.destroy();
      } catch (_) {}
      cleanupPart();
    }
  };
}

function escapePsSingleQuotes(str) {
  return String(str || '').replace(/'/g, "''");
}

function buildWindowsUpdateScript(options = {}) {
  const installerPath = escapePsSingleQuotes(options.installerPath || '');
  const mode = options.mode === 'portable' ? 'portable' : 'nsis';
  const currentPid = parseInt(options.currentPid, 10) || 0;
  const execPath = String(options.execPath || '');
  const installDir = (options.isPackaged && execPath) ? path.dirname(execPath) : '';
  const portableExePath = escapePsSingleQuotes(options.portableExePath || '');
  const isPackaged = Boolean(options.isPackaged);

  const lines = [
    `$installer = '${installerPath}'`,
    `$targetPid = ${currentPid}`,
    `if ($targetPid -gt 0) {`,
    `  for ($i = 0; $i -lt 66; $i++) {`,
    `    $proc = Get-Process -Id $targetPid -ErrorAction SilentlyContinue`,
    `    if (-not $proc) { break }`,
    `    Start-Sleep -Milliseconds 300`,
    `  }`,
    `}`
  ];

  if (mode === 'portable' && isPackaged && portableExePath) {
    lines.push(
      `$portableTarget = '${portableExePath}'`,
      `$copied = $false`,
      `for ($attempt = 0; $attempt -lt 10; $attempt++) {`,
      `  try {`,
      `    Copy-Item -LiteralPath $installer -Destination $portableTarget -Force -ErrorAction Stop`,
      `    $copied = $true`,
      `    break`,
      `  } catch {`,
      `    Start-Sleep -Milliseconds 500`,
      `  }`,
      `}`,
      `if ($copied -and (Test-Path -LiteralPath $portableTarget)) {`,
      `  Start-Process -FilePath $portableTarget`,
      `}`
    );
  } else {
    const safeInstallDir = escapePsSingleQuotes(installDir);
    const safeExecPath = escapePsSingleQuotes(execPath);
    if (isPackaged && installDir && execPath) {
      lines.push(
        `$installDir = '${safeInstallDir}'`,
        `$relaunchExe = '${safeExecPath}'`,
        `$psi = New-Object System.Diagnostics.ProcessStartInfo`,
        `$psi.FileName = $installer`,
        `$psi.Arguments = "/S /D=$installDir"`,
        `$psi.UseShellExecute = $true`,
        `$instProc = [System.Diagnostics.Process]::Start($psi)`,
        `if ($instProc) { $instProc.WaitForExit() }`,
        `if (Test-Path -LiteralPath $relaunchExe) {`,
        `  Start-Process -FilePath $relaunchExe`,
        `}`
      );
    } else {
      lines.push(
        `$psi = New-Object System.Diagnostics.ProcessStartInfo`,
        `$psi.FileName = $installer`,
        `$psi.Arguments = '/S'`,
        `$psi.UseShellExecute = $true`,
        `$instProc = [System.Diagnostics.Process]::Start($psi)`,
        `if ($instProc) { $instProc.WaitForExit() }`,
        `$defaultExe = Join-Path $env:LOCALAPPDATA 'Programs\\delugerpg-desktop-client\\DelugeRPG Stealth Client.exe'`,
        `if (Test-Path -LiteralPath $defaultExe) {`,
        `  Start-Process -FilePath $defaultExe`,
        `}`
      );
    }
  }

  lines.push(
    `Remove-Item -LiteralPath $installer -Force -ErrorAction SilentlyContinue`,
    `if ($PSCommandPath) { Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue }`
  );

  return lines.join('\r\n') + '\r\n';
}

function launchUpdateAndQuit(options = {}) {
  if (process.platform !== 'win32') {
    throw new Error('Automatic in-app install is only supported on Windows');
  }
  const scriptContent = buildWindowsUpdateScript(options);
  const tempDir = path.join(os.tmpdir(), 'DelugeRPG-Update');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  const scriptPath = path.join(tempDir, 'apply_update.ps1');
  fs.writeFileSync(scriptPath, scriptContent, 'utf8');

  const child = spawn('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-WindowStyle', 'Hidden',
    '-ExecutionPolicy', 'Bypass',
    '-File', scriptPath
  ], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  });
  child.unref();

  if (typeof options.appQuitFn === 'function') {
    setTimeout(() => {
      options.appQuitFn();
    }, 250);
  }
  return scriptPath;
}

module.exports = {
  DEFAULT_REPO,
  parseSemver,
  normalizeVersionString,
  compareVersions,
  isTrustedReleaseHost,
  selectReleaseAsset,
  checkForUpdates,
  downloadUpdateAsset,
  buildWindowsUpdateScript,
  launchUpdateAndQuit
};
