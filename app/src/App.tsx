import React, { useEffect, useRef, useState } from 'react';
import AppBar from './AppBar';

import SwitchDarkMode from './SwitchDarkMode';
import SelectLanguage from './SelectLanguage';
function formatMB(n?: number | null) {
  if (n == null) return '—';
  return (n / (1024 * 1024)).toFixed(2) + ' MB';
}
function percent(a?: number, b?: number | null) {
  if (a == null || !b) return '—';
  return ((a / b) * 100).toFixed(1) + '%';
}
function App() {
  console.log(window.ipcRenderer);

  const [isOpen, setOpen] = useState(false);
  const [isSent, setSent] = useState(false);
  const [fromMain, setFromMain] = useState<string | null>(null);

  const handleToggle = () => {
    if (isOpen) {
      setOpen(false);
      setSent(false);
    } else {
      setOpen(true);
      setFromMain(null);
    }
  };


  useEffect(() => {
    if (isSent && window.Main)
      window.Main.on('message', (message: string) => {
        setFromMain(message);
      });
  }, [fromMain, isSent]);

  const [outDir, setOutDir] = useState('');
  const [url, setUrl] = useState('');
  const [minutes, setMinutes] = useState<number>(20);
  const [schedule, setSchedule] = useState<string>('');
  const [status, setStatus] = useState('Idle');
  const [jobId, setJobId] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const [logs, setLogs] = useState<string>('');
  type JobLog = { jobId: string; type: 'out' | 'err'; msg: string };
  type JobProgress = { jobId: string; receivedBytes: number; totalBytes?: number | null };
  const [receivedBytes, setReceivedBytes] = useState<number>(0);
  const [totalBytes, setTotalBytes] = useState<number | null>(null);
  function appendLog(line: string) {
    setLogs((prev) => prev + (prev ? '\n' : '') + line);
    requestAnimationFrame(() => {
      if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
    });
  }
  const [ver, setVer] = useState<{ ok: boolean; local: string; expected: string } | null>(null);

  // ==== NEW: license state ====
  const [lic, setLic] = useState<{ ok: boolean; expiresAt?: string; type?: string }>({ ok: false });
  const [keyInput, setKeyInput] = useState('');

  async function refreshLicense() {
    const r = await window.Main.license.get();
    setLic(r || { ok: false });
  }
  async function refreshVersion() {
    const v = await window.Main.version.getStatus();
    setVer(v);
  }
  useEffect(() => {
    // Lấy status ngay khi vào app
    refreshVersion();
    refreshLicense();

    // Lắng nghe event từ main
    window.Main.license.onInvalid(() => setLic({ ok: false }));
    window.Main.version.onStatus((v: any) => setVer(v));
  }, []);
  const onActivate = async () => {
    try {
      const r = await window.Main.license.activate(keyInput.trim());
      if (r?.ok) {
        alert('Kích hoạt thành công!');
        setKeyInput('');
        refreshLicense();
      } else {
        alert(`Kích hoạt thất bại! ${r?.message}` );
      }
    } catch (e: any) {
      alert('Activation failed: ' + e.message);
    }
  };
  const LicenseGate = !lic.ok ? (
    <div className="fixed inset-0 flex items-center justify-center z-40 backdrop-blur-2xl">
      <div
        style={{
          background: '#111827',
          border: '1px solid #374151',
          borderRadius: 14,
          padding: 16,
          marginBottom: 12,
          maxWidth: 720
        }}
      >
        <h3 className="text-lg font-semibold mb-1">Kích hoạt ứng dụng</h3>
        <p className="text-sm opacity-80 mb-2">
          Dùng key thử 1 ngày: <code>free1days</code>. Sau đó nhập key tháng bạn mua.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Nhập key…"
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid #334155',
              background: '#0b1220',
              color: '#e2e8f0',
              flex: 1
            }}
          />
          <button
            onClick={onActivate}
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: '#10b981',
              border: '1px solid #10b981',
              color: '#052e24'
            }}
          >
            Kích hoạt
          </button>
        </div>
      </div>
    </div>
  ) : (
    <div
      style={{
        background: '#0b1220',
        border: '1px solid #334155',
        borderRadius: 10,
        padding: 10,
        marginBottom: 12,
        maxWidth: 720
      }}
    >
      <span>
        License: ✅ <b>{lic.type}</b> — hết hạn: {lic.expiresAt ? new Date(lic.expiresAt).toLocaleString() : '—'}
      </span>
      <button
        onClick={() => window.Main.license.signOut().then(refreshLicense)}
        className="ml-3 px-2 py-1 border rounded"
      >
        Đăng xuất
      </button>
    </div>
  );
  useEffect(() => {
    window.Main.onJobLog((d: JobLog) => {
      if (d.type === 'err') appendLog(`ffmpeg: ${d.msg.trim()}`);
    });
    // eslint-disable-next-line no-shadow
    window.Main.onJobStarted(({ jobId, outFile }) => {
      setJobId(jobId);
      setStatus('Running...');
      setReceivedBytes(0);
      setTotalBytes(null);
      appendLog(`▶️ Bắt đầu ghi… -> ${outFile}`);
    });
    window.Main.onJobFinished(({ code, outFile }) => {
      appendLog(code === 0 ? `✅ Hoàn tất: ${outFile}` : `⚠️ ffmpeg exited with code ${code}`);
      setStatus('Idle');
      setJobId(null);
    });
    window.Main.onJobProgress((p: JobProgress) => {
      if (p.totalBytes != null) setTotalBytes(p.totalBytes);
      if (typeof p.receivedBytes === 'number') setReceivedBytes(p.receivedBytes);
    });
  }, []);

  async function chooseFolder() {
    const dir = await window.Main.chooseDir();
    if (dir) setOutDir(dir);
  }

  async function openFolder() {
    if (outDir) await window.Main.openPath(outDir);
  }

  async function start() {
    if (!url) appendLog('❌ Vui lòng nhập URL');
    if (!outDir) appendLog('❌ Vui lòng chọn thư mục lưu');

    const scheduleAt = schedule ? new Date(schedule).toISOString() : null;
    const res = await window.Main.startJob({ url, minutes, scheduleAt, outDir });
    setJobId(res.jobId);
    setStatus(scheduleAt ? `Scheduled (${scheduleAt})` : 'Running...');
  }

  async function stop() {
    if (!jobId) return;
    const ok = await window.Main.stopJob(jobId);
    appendLog(ok ? '⏹️ Đã dừng job' : '⚠️ Không tìm thấy job');
    setStatus('Idle');
    setJobId(null);
  }
  const pct = totalBytes ? Math.min(100, (receivedBytes / totalBytes) * 100) : 0;
  const inputStyle: React.CSSProperties = {
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid #334155',
    background: '#0b1220',
    color: '#e2e8f0',
    width: '100%'
  };
  const btnStyle: React.CSSProperties = {
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid #334155',
    background: '#0b1220',
    color: '#e2e8f0',
    cursor: 'pointer'
  };
  useEffect(() => {
    window.Main.removeLoading();
  }, []);
  return (
    <div className="flex flex-col">
      {window.Main && (
        <div className="flex-none fixed top-0 left-0 right-0 z-50">
          <AppBar />
        </div>
      )}
      {ver && !ver.ok ? (
        <div className="min-h-screen flex items-center justify-center p-6 fixed inset-0">
          <div style={{ maxWidth: 560 }} className="w-full z-50 backdrop-blur-3xl">
            <div style={{ background: '#111827', border: '1px solid #374151', borderRadius: 14, padding: 16 }}>
              <h2 className="text-xl font-bold mb-2">Yêu cầu cập nhật ứng dụng</h2>
              <p className="opacity-80 text-sm">
                Phiên bản app của bạn <b>{ver.local}</b> không khớp với phiên bản hiện hành <b>{ver.expected}</b> từ máy
                chủ. Vui lòng liên hệ admin để nhận bản mới nhất.
              </p>
              <div className="mt-4">
                <button
                  onClick={window.Main.Close}
                  className="px-3 py-2 border rounded"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-auto pt-10">
          <div className="ml-4 mr-4 mt-4 flex items-center justify-between">
            <SwitchDarkMode />
            {/* <SelectLanguage /> */}
          </div>
          <div className="flex flex-col items-center space-y-4">
            {LicenseGate}
            {/* <h1 className="text-2xl dark:text-gray-200">Vite + React + Typescript + Electron + Tailwind</h1>
          <button
            className="bg-yellow-400 py-2 px-4 rounded focus:outline-none shadow hover:bg-yellow-200 dark:text-black"
            onClick={handleToggle}
          >
            {t('common.clickMe')}
          </button>
          {isOpen && (
            <div className="flex flex-col space-y-4 items-center">
              <div className="flex space-x-3">
                <h1 className="text-xl dark:text-gray-50">{t('common.welcome')}</h1>
                <button
                  onClick={sendMessageToElectron}
                  className=" bg-green-400 rounded px-4 py-0 focus:outline-none hover:bg-green-300 dark:text-black"
                >
                  {t('common.send')}
                </button>
              </div>
              {isSent && (
                <div>
                  <h4 className="dark:text-green-500 text-green-600">{t('common.messageSent')}</h4>
                </div>
              )}
              {fromMain && (
                <div>
                  {' '}
                  <h4 className="dark:text-yellow-200 text-yellow-800">{t(fromMain)}</h4>
                </div>
              )}
            </div>
          )} */}
            <h2>Tải .m3u8 / .flv theo thời lượng (xuất MP4)</h2>

            <div
              style={{
                background: '#111827',
                border: '1px solid #374151',
                borderRadius: 14,
                padding: 16,
                marginBottom: 12
              }}
            >
              <label style={{ fontSize: 12, color: '#94a3b8' }}>Thư mục lưu</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input value={outDir} readOnly placeholder="Chọn thư mục..." style={inputStyle} />
                <button onClick={chooseFolder} style={btnStyle}>
                  Chọn
                </button>
                <button onClick={openFolder} style={btnStyle}>
                  Mở
                </button>
              </div>
            </div>

            <div style={{ background: '#111827', border: '1px solid #374151', borderRadius: 14, padding: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px 260px', gap: 12, alignItems: 'end' }}>
                <div>
                  <label style={{ fontSize: 12, color: '#94a3b8' }}>Link .m3u8 / .flv</label>
                  <input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="Dán link .flv hoặc .m3u8"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: '#94a3b8' }}>Phút (0 = full)</label>
                  <input
                    type="number"
                    min={0}
                    value={minutes}
                    onChange={(e) => setMinutes(Number(e.target.value || 0))}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: '#94a3b8' }}>Hẹn giờ (tùy chọn)</label>
                  <input
                    type="datetime-local"
                    value={schedule}
                    onChange={(e) => setSchedule(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center' }}>
                <button
                  onClick={start}
                  style={{ ...btnStyle, background: '#10b981', borderColor: '#10b981', color: '#052e24' }}
                >
                  Start
                </button>
                <button
                  onClick={stop}
                  style={{ ...btnStyle, background: '#ef4444', borderColor: '#ef4444', color: '#fff' }}
                >
                  Stop
                </button>
                <button onClick={() => setLogs('')} style={btnStyle}>
                  Delete
                </button>
                <span style={{ opacity: 0.8 }}>{status}</span>
              </div>
              <div style={{ marginTop: 12 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: '#94a3b8',
                    marginBottom: 6
                  }}
                >
                  <span>
                    {formatMB(receivedBytes)} / {formatMB(totalBytes)}
                  </span>
                  <span>{percent(receivedBytes, totalBytes)}</span>
                </div>
                <div
                  style={{
                    height: 10,
                    background: '#0b1220',
                    border: '1px solid #334155',
                    borderRadius: 999,
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ height: '100%', width: totalBytes ? `${pct}%` : '0%', background: '#10b981' }} />
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <label style={{ fontSize: 12, color: '#94a3b8' }}>Logs</label>
                <div
                  ref={logRef}
                  style={{
                    background: '#0b1220',
                    border: '1px dashed #334155',
                    borderRadius: 10,
                    padding: 10,
                    height: 200,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap'
                  }}
                >
                  {logs}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
