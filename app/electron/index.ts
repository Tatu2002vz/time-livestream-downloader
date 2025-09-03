// Native
import { join } from 'path';

// Packages
import { BrowserWindow, app, ipcMain, IpcMainEvent, nativeTheme, dialog, shell } from 'electron';
import isDev from 'electron-is-dev';
import { ensureOutDir, buildFfmpegArgs } from './utils/ffmpeg';
import { spawn } from 'child_process';
import fs from 'node:fs'; // 🔸 ADD
import crypto from 'node:crypto'; // 🔸 ADD
import { machineIdSync } from 'node-machine-id'; // 🔸 ADD
// import https from 'node:https';

const height = 600;
const width = 800;
let window: any;
const jobs = new Map(); // key: jobId -> { child, timer }
const SERVER_URL = process.env.SERVER_URL || 'http://localhost:8080';
const storePath = join(app.getPath('userData'), 'license.json');
function saveToken(token: string, expiresAt: string) {
  fs.writeFileSync(storePath, JSON.stringify({ token, expiresAt }, null, 2));
}
function loadToken(): { token: string; expiresAt: string } | null {
  try {
    return JSON.parse(fs.readFileSync(storePath, 'utf8'));
  } catch {
    return null;
  }
}
function clearToken() {
  try {
    fs.unlinkSync(storePath);
  } catch {}
}

// 🔸 ADD: device id (hash)
function hashDeviceId() {
  const raw = machineIdSync(true);
  return crypto.createHash('sha256').update(raw).digest('hex');
}

// 🔸 ADD: HTTP helpers (Node >=18 có fetch sẵn)
async function apiActivate(key: string) {
  const deviceId = hashDeviceId();
  const res = await fetch(`${SERVER_URL}/api/activate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, deviceId, appVersion: app.getVersion() })
  });
  if (!res.ok) return res.json() as Promise<{ ok: false; reason: string }>;
  return res.json() as Promise<{ ok: boolean; token: string; expiresAt: string; type: 'trial' | 'monthly' }>;
}
async function apiValidate(token: string) {
  const u = new URL('/api/license/validate', SERVER_URL);
  u.searchParams.set('token', token);
  const res = await fetch(u);
  if (!res.ok) return { ok: false, type: '', expiresAt: '' };
  return res.json() as Promise<{ ok: boolean; type: string; expiresAt?: string }>;
}
// 🔸 ADD: lấy version chuẩn từ server
async function apiGetServerVersion() {
  const res = await fetch(`${SERVER_URL}/api/app/version`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<{ ok: boolean; desktopCurrentVersion: string }>;
}
async function checkAppVersionAndNotify() {
  try {
    const { desktopCurrentVersion } = await apiGetServerVersion().then((r) =>
      r.ok ? r : Promise.reject(new Error('bad version api'))
    );
    const local = app.getVersion();
    console.log(local)
    const ok = local === desktopCurrentVersion;
    window?.webContents.send('app:versionStatus', { ok, local, expected: desktopCurrentVersion });
    return { ok, local, expected: desktopCurrentVersion };
  } catch {
    // Nếu không gọi được API, cho phép vào (tuỳ bạn muốn chặn hay không)
    const local = app.getVersion();
    window?.webContents.send('app:versionStatus', { ok: true, local, expected: local });
    return { ok: true, local, expected: local };
  }
}
function createWindow() {
  // Create the browser window.
  window = new BrowserWindow({
    width,
    height,
    //  change to false to use AppBar
    frame: false,
    show: true,
    resizable: true,
    fullscreenable: true,
    webPreferences: {
      preload: join(__dirname, 'preload.js')
    },
    icon: join(__dirname, '../src/assets/icons/icon.png')
  });

  const port = process.env.PORT || 3000;
  const url = isDev ? `http://localhost:${port}` : join(__dirname, '../dist-vite/index.html');

  // and load the index.html of the app.
  if (isDev) {
    window?.loadURL(url);
  } else {
    window?.loadFile(url);
  }
  // Open the DevTools.
  window.webContents.openDevTools();

  // For AppBar
  ipcMain.on('minimize', () => {
    // eslint-disable-next-line no-unused-expressions
    window.isMinimized() ? window.restore() : window.minimize();
    // or alternatively: window.isVisible() ? win.hide() : win.show()
  });
  ipcMain.on('maximize', () => {
    // eslint-disable-next-line no-unused-expressions
    window.isMaximized() ? window.restore() : window.maximize();
  });

  ipcMain.on('close', () => {
    window.close();
  });

  nativeTheme.themeSource = 'dark';
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(async () => {
  createWindow();
  await checkAppVersionAndNotify();
  app.on('activate', () => {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.

// listen the channel `message` and resend the received message to the renderer process
ipcMain.on('message', (event: IpcMainEvent, message: any) => {
  console.log(message);
  setTimeout(() => event.sender.send('message', 'common.hiElectron'), 500);
});

ipcMain.handle('license:get', async () => {
  const t = loadToken();
  if (!t) return { ok: false };
  const val = await apiValidate(t.token).catch(() => ({ ok: false }));
  if (val.ok) {
    const licensed = val as { ok: true; expiresAt: string; type: string };
    return { ok: true, expiresAt: licensed.expiresAt, type: licensed.type };
  }
  clearToken();
  return { ok: false };
});

ipcMain.handle('license:activate', async (_e, key: string) => {
  const data = await apiActivate(key.trim());
  if (!data.ok) return { ok: false, message: (data as { reason: string }).reason };
  saveToken(data.token, data.expiresAt);
  return { ok: true, type: data.type, expiresAt: data.expiresAt };
});

ipcMain.handle('license:signOut', async () => {
  clearToken();
  return { ok: true };
});

// 🔸 validate định kỳ 6h/lần
setInterval(async () => {
  const t = loadToken();
  if (!t) return;
  const val = await apiValidate(t.token).catch(() => ({ ok: false }));
  if (!val.ok) {
    clearToken();
    window?.webContents.send('license:invalid');
  }
}, 6 * 3600 * 1000);

ipcMain.handle('app:getVersionStatus', async () => {
  return checkAppVersionAndNotify();
});
ipcMain.handle('chooseDir', async () => {
  const res = await dialog.showOpenDialog({
    properties: ['openDirectory', 'createDirectory']
  });
  if (res.canceled) return null;
  return res.filePaths[0];
});

ipcMain.handle('openPath', async (_, targetPath) => {
  if (!targetPath) return false;
  await shell.openPath(targetPath);
  return true;
});
// ...

// function headContentLength(urlStr: string, insecureTLS = false): Promise<number | null> {
//   return new Promise((resolve) => {
//     try {
//       const { ua, origin, referer } = douyinRequestHeaders();
//       const u = new URL(urlStr);
//       const req = https.request(
//         {
//           method: 'HEAD',
//           hostname: u.hostname,
//           path: u.pathname + u.search,
//           headers: {
//             'User-Agent': ua,
//             Origin: origin,
//             Referer: referer,
//             Accept: '*/*',
//             Connection: 'keep-alive'
//           },
//           rejectUnauthorized: !insecureTLS
//         },
//         (res: any) => {
//           const cl = res.headers['content-length'];
//           if (cl) {
//             const n = Number(cl);
//             resolve(Number.isFinite(n) && n > 0 ? n : null);
//           } else {
//             resolve(null);
//           }
//         }
//       );
//       req.on('error', () => resolve(null));
//       req.end();
//     } catch {
//       resolve(null);
//     }
//   });
// }
ipcMain.handle('startJob', async (_, payload) => {
  const { url, minutes, scheduleAt, outDir } = payload;
  const jobId = `${Date.now()}`;
  const ms = Math.max(0, Number(minutes) * 60 * 1000);

  const run = () => {
    // Thử remux copy trước, nếu lỗi sẽ fallback transcode
    const attempt = (forceTranscode = false) => {
      const { outFile, args, ffmpegPath } = buildFfmpegArgs(url, outDir, ms, { forceTranscode });
      ensureOutDir(outDir);

      const child = spawn(ffmpegPath as string, args, { stdio: ['ignore', 'pipe', 'pipe'] });

      child.stdout?.on('data', (d) => window.webContents.send('jobLog', { jobId, type: 'out', msg: d.toString() }));
      child.stderr?.on('data', (d) => window.webContents.send('jobLog', { jobId, type: 'err', msg: d.toString() }));

      child.on('close', (code) => {
        if (code !== 0 && !forceTranscode) {
          window.webContents.send('jobLog', {
            jobId,
            type: 'err',
            msg: 'Copy codec thất bại, chuyển sang transcode H.264/AAC...'
          });
          return attempt(true); // Fallback lần 2
        }
        jobs.delete(jobId);
        window.webContents.send('jobFinished', { jobId, code, outFile });
      });

      jobs.set(jobId, { child, timer: null });
      window.webContents.send('jobStarted', { jobId, outFile });
    };

    attempt(false); // bắt đầu bằng remux
  };

  // Schedule hoặc chạy ngay
  let timer = null;
  if (scheduleAt) {
    const delay = Math.max(0, new Date(scheduleAt).getTime() - Date.now());
    timer = setTimeout(run, delay);
  } else {
    run();
  }

  jobs.set(jobId, { child: null, timer });
  return { jobId };
});
// ...

ipcMain.handle('stopJob', async (_, jobId) => {
  const job = jobs.get(jobId);
  if (!job) return false;
  if (job.timer) {
    clearTimeout(job.timer);
    jobs.delete(jobId);
    return true;
  }
  if (job.child && !job.child.killed) {
    job.child.kill('SIGINT');
    jobs.delete(jobId);
    return true;
  }
  return false;
});
