// app_updater.js - Zero-dependency GitHub Release auto-updater for DelugeRPG Desktop Client
// Supports both NSIS installed and Portable Windows builds with graceful progress and restart.
// Strictly 100% 7-bit clean ASCII.

const https = require('https');
const crypto = require('crypto');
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
    downloadUrl: String(chosen.browser_download_url).trim(),
    digest: typeof chosen.digest === 'string' ? chosen.digest.trim() : ''
  };
}

function verifyDownloadedExecutable(filePath, expectedSize = 0, expectedDigest = '') {
  return new Promise((resolve, reject) => {
    let st;
    try {
      st = fs.statSync(filePath);
    } catch (err) {
      return reject(new Error('Downloaded update file missing: ' + err.message));
    }
    if (!st.isFile() || st.size < 1024 * 1024) {
      return reject(new Error(`Downloaded update file is too small or invalid (${st.size} bytes)`));
    }
    if (expectedSize > 0 && st.size !== expectedSize) {
      return reject(new Error(`Downloaded size mismatch (${st.size} vs ${expectedSize} bytes)`));
    }
    let fd = null;
    try {
      const hdr = Buffer.alloc(2);
      fd = fs.openSync(filePath, 'r');
      const readBytes = fs.readSync(fd, hdr, 0, 2, 0);
      fs.closeSync(fd);
      fd = null;
      if (readBytes !== 2 || hdr[0] !== 0x4d || hdr[1] !== 0x5a) {
        return reject(new Error('Downloaded update is not a valid Windows PE executable (missing MZ header)'));
      }
    } catch (err) {
      if (fd !== null) {
        try { fs.closeSync(fd); } catch (_) {}
      }
      return reject(new Error('Failed to inspect downloaded executable header: ' + err.message));
    }

    const digestMatch = String(expectedDigest || '').trim().match(/^sha256:([a-f0-9]{64})$/i);
    if (!digestMatch) {
      return resolve({ ok: true, size: st.size, sha256: '' });
    }
    const expectedHex = digestMatch[1].toLowerCase();
    const hash = crypto.createHash('sha256');
    const rs = fs.createReadStream(filePath);
    rs.on('error', err => reject(new Error('Failed to hash downloaded update: ' + err.message)));
    rs.on('data', chunk => hash.update(chunk));
    rs.on('end', () => {
      const actualHex = hash.digest('hex').toLowerCase();
      if (actualHex !== expectedHex) {
        return reject(new Error('Downloaded update failed SHA-256 integrity verification'));
      }
      resolve({ ok: true, size: st.size, sha256: actualHex });
    });
  });
}

function cleanupStaleUpdateFiles(tempDirOverride = '', maxAgeMs = 5 * 60 * 1000) {
  const tempDir = tempDirOverride || path.join(os.tmpdir(), 'DelugeRPG-Update');
  let removed = 0;
  try {
    if (!fs.existsSync(tempDir)) return { removed: 0 };
    const now = Date.now();
    const entries = fs.readdirSync(tempDir);
    for (const name of entries) {
      const fullPath = path.join(tempDir, name);
      let st;
      try {
        st = fs.statSync(fullPath);
      } catch (_) {
        continue;
      }
      if (!st.isFile()) continue;
      if (name.toLowerCase() === 'update_install.log' && st.size > 256 * 1024) {
        try {
          const buf = fs.readFileSync(fullPath);
          const trimmed = buf.slice(Math.max(0, buf.length - 128 * 1024));
          fs.writeFileSync(fullPath, trimmed);
        } catch (_) {}
        continue;
      }
      if (/\.(exe|part|ps1|vbs|flag|old)$/i.test(name) && (now - st.mtimeMs) >= maxAgeMs) {
        try {
          fs.unlinkSync(fullPath);
          removed++;
        } catch (_) {}
      }
    }
  } catch (_) {}
  return { removed };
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
            verifyDownloadedExecutable(partPath, asset.size || 0, asset.digest || '').then(() => {
              if (aborted) {
                cleanupPart();
                const cancelErr = new Error('Update download cancelled');
                cancelErr.cancelled = true;
                return reject(cancelErr);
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
            }).catch((verifyErr) => {
              cleanupPart();
              reject(verifyErr);
            });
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

function escapeVbsString(str) {
  return String(str || '').replace(/"/g, '""');
}

function buildVbsLauncher(psExePath, scriptPath) {
  const psEsc = escapeVbsString(psExePath);
  const scriptEsc = escapeVbsString(scriptPath);
  return [
    'Set sh = CreateObject("WScript.Shell")',
    `sh.Run """${psEsc}"" -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File ""${scriptEsc}""", 0, False`
  ].join('\r\n') + '\r\n';
}

function buildWindowsUpdateScript(options = {}) {
  const installerRaw = String(options.installerPath || '');
  const installerPath = escapePsSingleQuotes(installerRaw);
  const mode = options.mode === 'portable' ? 'portable' : 'nsis';
  const currentPid = parseInt(options.currentPid, 10) || 0;
  const execPath = String(options.execPath || '');
  const installDir = (options.isPackaged && execPath) ? path.dirname(execPath) : '';
  const portableExePath = escapePsSingleQuotes(options.portableExePath || '');
  const isPackaged = Boolean(options.isPackaged);
  const baseDir = installerRaw ? path.dirname(installerRaw) : path.join(os.tmpdir(), 'DelugeRPG-Update');
  const readyFlagPath = escapePsSingleQuotes(options.readyFlagPath || path.join(baseDir, 'updater_ready.flag'));
  const logPath = escapePsSingleQuotes(options.logPath || path.join(baseDir, 'update_install.log'));
  const launcherVbsPath = escapePsSingleQuotes(options.launcherVbsPath || path.join(baseDir, 'launch_update.vbs'));
  const curVer = escapePsSingleQuotes(String(options.currentVersion || '').replace(/^v/i, '').trim());
  const tgtVer = escapePsSingleQuotes(String(options.targetVersion || '').replace(/^v/i, '').trim());
  const verBadge = (curVer && tgtVer)
    ? `v${curVer} -> v${tgtVer}`
    : (tgtVer ? `v${tgtVer}` : 'Installing update package');

  const lines = [
    `$installer = '${installerPath}'`,
    `$targetPid = ${currentPid}`,
    `$readyFlag = '${readyFlagPath}'`,
    `$logFile = '${logPath}'`,
    `$launcherVbs = '${launcherVbsPath}'`,
    `$uiReady = $false`,
    `$script:userDismissed = $false`,
    `$form = $null`,
    `$lblStatus = $null`,
    `$pb = $null`,
    `$btnManual = $null`,
    `$btnClose = $null`,
    `function Write-UpdateLog([string]$line) {`,
    `  try {`,
    `    $ts = (Get-Date).ToString('HH:mm:ss.fff')`,
    `    Add-Content -LiteralPath $logFile -Value "[$ts] $line" -Encoding Ascii -ErrorAction SilentlyContinue`,
    `  } catch {}`,
    `}`,
    `Write-UpdateLog "Updater script started (PID=$PID mode=${mode} targetPid=$targetPid)"`,
    `try {`,
    `  Add-Type -AssemblyName System.Windows.Forms`,
    `  Add-Type -AssemblyName System.Drawing`,
    `  [System.Windows.Forms.Application]::EnableVisualStyles()`,
    `  $form = New-Object System.Windows.Forms.Form`,
    `  $form.Text = 'DelugeRPG Stealth Client Updater'`,
    `  $form.StartPosition = 'CenterScreen'`,
    `  $form.Size = New-Object System.Drawing.Size(440, 215)`,
    `  $form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::FixedDialog`,
    `  $form.MaximizeBox = $false`,
    `  $form.MinimizeBox = $false`,
    `  $form.TopMost = $true`,
    `  $form.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#0b1220')`,
    `  $form.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#e0ecfa')`,
    `  $lblTitle = New-Object System.Windows.Forms.Label`,
    `  $lblTitle.Text = 'Updating DelugeRPG Stealth Client'`,
    `  $lblTitle.Font = New-Object System.Drawing.Font('Segoe UI', 11, [System.Drawing.FontStyle]::Bold)`,
    `  $lblTitle.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#e0ecfa')`,
    `  $lblTitle.Location = New-Object System.Drawing.Point(20, 16)`,
    `  $lblTitle.Size = New-Object System.Drawing.Size(385, 22)`,
    `  $form.Controls.Add($lblTitle)`,
    `  $lblVer = New-Object System.Windows.Forms.Label`,
    `  $lblVer.Text = '${verBadge}'`,
    `  $lblVer.Font = New-Object System.Drawing.Font('Segoe UI', 9)`,
    `  $lblVer.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#8eaad0')`,
    `  $lblVer.Location = New-Object System.Drawing.Point(20, 40)`,
    `  $lblVer.Size = New-Object System.Drawing.Size(385, 18)`,
    `  $form.Controls.Add($lblVer)`,
    `  $lblStatus = New-Object System.Windows.Forms.Label`,
    `  $lblStatus.Text = 'Closing running client and preparing installer...'`,
    `  $lblStatus.Font = New-Object System.Drawing.Font('Segoe UI', 9.5)`,
    `  $lblStatus.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#e0ecfa')`,
    `  $lblStatus.Location = New-Object System.Drawing.Point(20, 64)`,
    `  $lblStatus.Size = New-Object System.Drawing.Size(385, 34)`,
    `  $form.Controls.Add($lblStatus)`,
    `  $pb = New-Object System.Windows.Forms.ProgressBar`,
    `  $pb.Style = [System.Windows.Forms.ProgressBarStyle]::Continuous`,
    `  $pb.Minimum = 0`,
    `  $pb.Maximum = 100`,
    `  $pb.Value = 10`,
    `  $pb.Location = New-Object System.Drawing.Point(20, 104)`,
    `  $pb.Size = New-Object System.Drawing.Size(385, 18)`,
    `  $form.Controls.Add($pb)`,
    `  $btnManual = New-Object System.Windows.Forms.Button`,
    `  $btnManual.Text = 'Run Installer Manually'`,
    `  $btnManual.Font = New-Object System.Drawing.Font('Segoe UI', 9, [System.Drawing.FontStyle]::Bold)`,
    `  $btnManual.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat`,
    `  $btnManual.FlatAppearance.BorderSize = 0`,
    `  $btnManual.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#2f80ed')`,
    `  $btnManual.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#ffffff')`,
    `  $btnManual.Location = New-Object System.Drawing.Point(20, 134)`,
    `  $btnManual.Size = New-Object System.Drawing.Size(175, 28)`,
    `  $btnManual.Visible = $false`,
    `  $btnManual.Add_Click({`,
    `    try {`,
    `      if (Test-Path -LiteralPath $installer) { Start-Process -FilePath $installer }`,
    `    } catch {}`,
    `    $script:userDismissed = $true`,
    `    try { $form.Close() } catch {}`,
    `  })`,
    `  $form.Controls.Add($btnManual)`,
    `  $btnClose = New-Object System.Windows.Forms.Button`,
    `  $btnClose.Text = 'Close'`,
    `  $btnClose.Font = New-Object System.Drawing.Font('Segoe UI', 9)`,
    `  $btnClose.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat`,
    `  $btnClose.FlatAppearance.BorderSize = 1`,
    `  $btnClose.FlatAppearance.BorderColor = [System.Drawing.ColorTranslator]::FromHtml('#1a283e')`,
    `  $btnClose.BackColor = [System.Drawing.ColorTranslator]::FromHtml('#121c2f')`,
    `  $btnClose.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#e0ecfa')`,
    `  $btnClose.Location = New-Object System.Drawing.Point(315, 134)`,
    `  $btnClose.Size = New-Object System.Drawing.Size(90, 28)`,
    `  $btnClose.Visible = $false`,
    `  $btnClose.Add_Click({`,
    `    $script:userDismissed = $true`,
    `    try { $form.Close() } catch {}`,
    `  })`,
    `  $form.Controls.Add($btnClose)`,
    `  $form.Add_FormClosing({ $script:userDismissed = $true })`,
    `  $form.Show()`,
    `  $form.Activate()`,
    `  $form.Refresh()`,
    `  [System.Windows.Forms.Application]::DoEvents()`,
    `  $uiReady = $true`,
    `} catch {`,
    `  Write-UpdateLog ("UI init failed: " + $_.Exception.Message)`,
    `}`,
    `function Pump-Ui {`,
    `  if ($uiReady -and $form -ne $null -and -not $form.IsDisposed) {`,
    `    try { [System.Windows.Forms.Application]::DoEvents() } catch {}`,
    `  }`,
    `}`,
    `function Set-UiState([string]$msg, [int]$pct, [bool]$isErr) {`,
    `  Write-UpdateLog "STATE ($pct%): $msg"`,
    `  if (-not $uiReady -or $form -eq $null -or $form.IsDisposed) { return }`,
    `  try {`,
    `    $lblStatus.Text = $msg`,
    `    if ($isErr) {`,
    `      $lblStatus.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#f87171')`,
    `    } else {`,
    `      $lblStatus.ForeColor = [System.Drawing.ColorTranslator]::FromHtml('#e0ecfa')`,
    `    }`,
    `    $clamped = [Math]::Max(0, [Math]::Min(100, $pct))`,
    `    $pb.Value = $clamped`,
    `    $form.Refresh()`,
    `    [System.Windows.Forms.Application]::DoEvents()`,
    `  } catch {}`,
    `}`,
    `function Show-UpdateError([string]$msg) {`,
    `  Write-UpdateLog "ERROR: $msg"`,
    `  Set-UiState $msg 100 $true`,
    `  if ($uiReady -and $form -ne $null -and -not $form.IsDisposed) {`,
    `    try {`,
    `      $btnManual.Visible = $true`,
    `      $btnClose.Visible = $true`,
    `      $form.TopMost = $true`,
    `      $form.Activate()`,
    `      $form.Refresh()`,
    `      while (-not $script:userDismissed -and -not $form.IsDisposed -and $form.Visible) {`,
    `        [System.Windows.Forms.Application]::DoEvents()`,
    `        Start-Sleep -Milliseconds 50`,
    `      }`,
    `      if (-not $form.IsDisposed) { $form.Dispose() }`,
    `    } catch {}`,
    `  }`,
    `}`,
    `try { Set-Content -LiteralPath $readyFlag -Value "READY:$PID" -Encoding Ascii -ErrorAction SilentlyContinue } catch {}`,
    `Write-UpdateLog "Ready flag written: $readyFlag"`,
    `if ($targetPid -gt 0) {`,
    `  for ($i = 0; $i -lt 100; $i++) {`,
    `    $proc = Get-Process -Id $targetPid -ErrorAction SilentlyContinue`,
    `    if (-not $proc) { break }`,
    `    Pump-Ui`,
    `    Start-Sleep -Milliseconds 200`,
    `  }`,
    `}`,
    `for ($w = 0; $w -lt 6; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`
  ];

  if (isPackaged && installDir) {
    const safeWaitDir = escapePsSingleQuotes(installDir);
    lines.push(
      `$waitDir = '${safeWaitDir}'`,
      `$rem = @()`,
      `for ($i = 0; $i -lt 50; $i++) {`,
      `  $rem = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Id -ne $PID -and $_.Path -and $_.Path.StartsWith($waitDir, 'CurrentCultureIgnoreCase') })`,
      `  if ($rem.Count -eq 0) { break }`,
      `  Pump-Ui`,
      `  Start-Sleep -Milliseconds 200`,
      `}`,
      `if ($rem.Count -gt 0) {`,
      `  Write-UpdateLog ("WARN: Force-stopping " + $rem.Count + " lingering process(es) under $waitDir")`,
      `  foreach ($lp in $rem) {`,
      `    try { Stop-Process -Id $lp.Id -Force -ErrorAction SilentlyContinue } catch {}`,
      `  }`,
      `  for ($w = 0; $w -lt 10; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`,
      `}`,
      `for ($w = 0; $w -lt 4; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`
    );
  }

  lines.push(
    `if (-not (Test-Path -LiteralPath $installer)) {`,
    `  Show-UpdateError "Update installer file was not found."`,
    `  exit 1`,
    `}`
  );

  if (mode === 'portable' && isPackaged && portableExePath) {
    lines.push(
      `Set-UiState 'Replacing portable executable...' 55 $false`,
      `$portableTarget = '${portableExePath}'`,
      `$portableBackup = $portableTarget + '.old'`,
      `$hadBackup = $false`,
      `if (Test-Path -LiteralPath $portableTarget) {`,
      `  try {`,
      `    if (Test-Path -LiteralPath $portableBackup) { Remove-Item -LiteralPath $portableBackup -Force -ErrorAction SilentlyContinue }`,
      `    Copy-Item -LiteralPath $portableTarget -Destination $portableBackup -Force -ErrorAction Stop`,
      `    $hadBackup = $true`,
      `  } catch {`,
      `    Write-UpdateLog ("WARN: Portable backup skipped: " + $_.Exception.Message)`,
      `  }`,
      `}`,
      `$copied = $false`,
      `$copyErr = ''`,
      `for ($attempt = 0; $attempt -lt 15; $attempt++) {`,
      `  try {`,
      `    Copy-Item -LiteralPath $installer -Destination $portableTarget -Force -ErrorAction Stop`,
      `    $copied = $true`,
      `    break`,
      `  } catch {`,
      `    $copyErr = $_.Exception.Message`,
      `    $pct = 55 + [Math]::Min(35, ($attempt * 2))`,
      `    Set-UiState 'Waiting for portable binary unlock...' $pct $false`,
      `    for ($w = 0; $w -lt 5; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`,
      `  }`,
      `}`,
      `if ($copied -and (Test-Path -LiteralPath $portableTarget)) {`,
      `  if ($hadBackup) { Remove-Item -LiteralPath $portableBackup -Force -ErrorAction SilentlyContinue }`,
      `  Set-UiState 'Update installed! Relaunching DelugeRPG Stealth Client...' 100 $false`,
      `  Start-Process -FilePath $portableTarget`,
      `  for ($w = 0; $w -lt 12; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`,
      `  if ($uiReady -and $form -ne $null -and -not $form.IsDisposed) {`,
      `    try { $form.Close(); $form.Dispose() } catch {}`,
      `  }`,
      `} else {`,
      `  if ($hadBackup -and (Test-Path -LiteralPath $portableBackup)) {`,
      `    Write-UpdateLog "Rolling back portable executable from backup"`,
      `    try { Copy-Item -LiteralPath $portableBackup -Destination $portableTarget -Force -ErrorAction SilentlyContinue } catch {}`,
      `    Remove-Item -LiteralPath $portableBackup -Force -ErrorAction SilentlyContinue`,
      `  }`,
      `  Show-UpdateError ("Failed to replace portable app: " + $copyErr)`,
      `  exit 1`,
      `}`
    );
  } else {
    const safeInstallDir = escapePsSingleQuotes(installDir);
    const safeExecPath = escapePsSingleQuotes(execPath);
    if (isPackaged && installDir && execPath) {
      lines.push(
        `$installDir = '${safeInstallDir}'`,
        `$relaunchExe = '${safeExecPath}'`,
        `$needsAdmin = $false`,
        `try {`,
        `  $probe = Join-Path $installDir ('.update_write_test_' + $PID)`,
        `  [System.IO.File]::WriteAllText($probe, 'ok')`,
        `  Remove-Item -LiteralPath $probe -Force -ErrorAction SilentlyContinue`,
        `} catch {`,
        `  $needsAdmin = $true`,
        `}`,
        `$psi = New-Object System.Diagnostics.ProcessStartInfo`,
        `$psi.FileName = $installer`,
        `$psi.UseShellExecute = $true`,
        `if ($needsAdmin) {`,
        `  $psi.Verb = 'runas'`,
        `  $psi.Arguments = "/allusers /S /D=$installDir"`,
        `  Set-UiState 'Installing update (approve UAC prompt if shown)...' 45 $false`,
        `} else {`,
        `  $psi.Arguments = "/S /D=$installDir"`,
        `  Set-UiState 'Installing update...' 45 $false`,
        `}`,
        `$instProc = $null`,
        `try {`,
        `  $instProc = [System.Diagnostics.Process]::Start($psi)`,
        `} catch {`,
        `  Show-UpdateError ("Installer cancelled or failed to start: " + $_.Exception.Message)`,
        `  exit 1`,
        `}`,
        `if (-not $instProc) {`,
        `  Show-UpdateError 'Installer failed to launch.'`,
        `  exit 1`,
        `}`,
        `$pct = 50`,
        `while (-not $instProc.HasExited) {`,
        `  if ($pct -lt 90) { $pct += 2 }`,
        `  Set-UiState 'Installing latest DelugeRPG Stealth Client...' $pct $false`,
        `  for ($w = 0; $w -lt 4; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`,
        `}`,
        `$exitCode = $instProc.ExitCode`,
        `Write-UpdateLog "Installer finished with exit code $exitCode"`,
        `if ($exitCode -ne 0) {`,
        `  Show-UpdateError ("Installer exited with code " + $exitCode + ".")`,
        `  exit $exitCode`,
        `}`,
        `Set-UiState 'Update installed! Relaunching DelugeRPG Stealth Client...' 100 $false`,
        `for ($w = 0; $w -lt 6; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`,
        `$launched = $false`,
        `if ($relaunchExe -and (Test-Path -LiteralPath $relaunchExe)) {`,
        `  Start-Process -FilePath $relaunchExe`,
        `  $launched = $true`,
        `} else {`,
        `  $fallbackCandidates = @(`,
        `    (Join-Path $env:LOCALAPPDATA 'Programs\\delugerpg-desktop-client\\DelugeRPG Stealth Client.exe'),`,
        `    'C:\\Program Files\\DelugeRPG Stealth Client\\DelugeRPG Stealth Client.exe'`,
        `  )`,
        `  foreach ($cand in $fallbackCandidates) {`,
        `    if ($cand -and (Test-Path -LiteralPath $cand)) {`,
        `      Start-Process -FilePath $cand`,
        `      $launched = $true`,
        `      break`,
        `    }`,
        `  }`,
        `}`,
        `if (-not $launched) {`,
        `  Write-UpdateLog "WARN: Relaunch exe not found at $relaunchExe"`,
        `}`,
        `for ($w = 0; $w -lt 12; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`,
        `if ($uiReady -and $form -ne $null -and -not $form.IsDisposed) {`,
        `  try { $form.Close(); $form.Dispose() } catch {}`,
        `}`
      );
    } else {
      lines.push(
        `Set-UiState 'Installing update...' 45 $false`,
        `$psi = New-Object System.Diagnostics.ProcessStartInfo`,
        `$psi.FileName = $installer`,
        `$psi.Arguments = '/S'`,
        `$psi.UseShellExecute = $true`,
        `$instProc = $null`,
        `try {`,
        `  $instProc = [System.Diagnostics.Process]::Start($psi)`,
        `} catch {`,
        `  Show-UpdateError ("Installer cancelled or failed to start: " + $_.Exception.Message)`,
        `  exit 1`,
        `}`,
        `if (-not $instProc) {`,
        `  Show-UpdateError 'Installer failed to launch.'`,
        `  exit 1`,
        `}`,
        `$pct = 50`,
        `while (-not $instProc.HasExited) {`,
        `  if ($pct -lt 90) { $pct += 2 }`,
        `  Set-UiState 'Installing latest DelugeRPG Stealth Client...' $pct $false`,
        `  for ($w = 0; $w -lt 4; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`,
        `}`,
        `$exitCode = $instProc.ExitCode`,
        `Write-UpdateLog "Installer finished with exit code $exitCode"`,
        `if ($exitCode -ne 0) {`,
        `  Show-UpdateError ("Installer exited with code " + $exitCode + ".")`,
        `  exit $exitCode`,
        `}`,
        `Set-UiState 'Update installed! Relaunching DelugeRPG Stealth Client...' 100 $false`,
        `$defaultExe = Join-Path $env:LOCALAPPDATA 'Programs\\delugerpg-desktop-client\\DelugeRPG Stealth Client.exe'`,
        `if (Test-Path -LiteralPath $defaultExe) {`,
        `  Start-Process -FilePath $defaultExe`,
        `}`,
        `for ($w = 0; $w -lt 12; $w++) { Pump-Ui; Start-Sleep -Milliseconds 100 }`,
        `if ($uiReady -and $form -ne $null -and -not $form.IsDisposed) {`,
        `  try { $form.Close(); $form.Dispose() } catch {}`,
        `}`
      );
    }
  }

  lines.push(
    `Remove-Item -LiteralPath $installer -Force -ErrorAction SilentlyContinue`,
    `Remove-Item -LiteralPath $readyFlag -Force -ErrorAction SilentlyContinue`,
    `Remove-Item -LiteralPath $launcherVbs -Force -ErrorAction SilentlyContinue`,
    `Remove-Item -Path (Join-Path (Split-Path -Parent $installer) '*.part') -Force -ErrorAction SilentlyContinue`,
    `if ($PSCommandPath) { Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue }`
  );

  return lines.join('\r\n') + '\r\n';
}

function waitForFileExists(filePath, timeoutMs = 3000, pollMs = 100) {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      try {
        if (fs.existsSync(filePath)) return resolve(true);
      } catch (_) {}
      if ((Date.now() - start) >= timeoutMs) return resolve(false);
      setTimeout(tick, pollMs);
    };
    tick();
  });
}

async function launchUpdateAndQuit(options = {}) {
  if (process.platform !== 'win32') {
    throw new Error('Automatic in-app install is only supported on Windows');
  }
  const tempDir = path.join(os.tmpdir(), 'DelugeRPG-Update');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  const scriptPath = path.join(tempDir, 'apply_update.ps1');
  const vbsPath = path.join(tempDir, 'launch_update.vbs');
  const readyFlagPath = path.join(tempDir, 'updater_ready.flag');
  const logPath = path.join(tempDir, 'update_install.log');

  try {
    if (fs.existsSync(readyFlagPath)) fs.unlinkSync(readyFlagPath);
  } catch (_) {}

  const scriptContent = buildWindowsUpdateScript({
    ...options,
    readyFlagPath,
    logPath,
    launcherVbsPath: vbsPath
  });
  fs.writeFileSync(scriptPath, scriptContent, 'utf8');

  const systemRoot = process.env.SystemRoot || 'C:\\Windows';
  const psExe = path.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const wscriptExe = path.join(systemRoot, 'System32', 'wscript.exe');

  const vbsContent = buildVbsLauncher(psExe, scriptPath);
  fs.writeFileSync(vbsPath, vbsContent, 'utf8');

  let launchedVia = 'wscript';
  try {
    const child = spawn(wscriptExe, [vbsPath], {
      detached: true,
      stdio: 'ignore'
    });
    child.on('error', () => {});
    child.unref();
  } catch (_) {}

  let ready = await waitForFileExists(readyFlagPath, 3000, 100);
  if (!ready) {
    launchedVia = 'powershell-direct';
    const fallbackChild = spawn(psExe, [
      '-NoProfile',
      '-STA',
      '-WindowStyle', 'Hidden',
      '-ExecutionPolicy', 'Bypass',
      '-File', scriptPath
    ], {
      detached: true,
      stdio: 'ignore'
    });
    fallbackChild.on('error', () => {});
    fallbackChild.unref();
    ready = await waitForFileExists(readyFlagPath, 5000, 100);
  }

  if (!ready) {
    throw new Error(`Updater process did not confirm startup (check ${logPath} or run ${options.installerPath || 'installer'} manually)`);
  }

  if (typeof options.appQuitFn === 'function') {
    setTimeout(() => {
      options.appQuitFn();
    }, 250);
  }
  return { scriptPath, vbsPath, readyFlagPath, logPath, launchedVia };
}

module.exports = {
  DEFAULT_REPO,
  parseSemver,
  normalizeVersionString,
  compareVersions,
  isTrustedReleaseHost,
  selectReleaseAsset,
  verifyDownloadedExecutable,
  cleanupStaleUpdateFiles,
  checkForUpdates,
  downloadUpdateAsset,
  buildVbsLauncher,
  buildWindowsUpdateScript,
  launchUpdateAndQuit
};
