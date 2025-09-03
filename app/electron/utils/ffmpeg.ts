// utils/ffmpeg.js
import path from 'node:path'
import fs from 'node:fs'
import ffmpegPathRaw from "ffmpeg-static";
import { app } from "electron"; // nếu file đang ở main process

export function resolveFfmpegPath(): string {
  // ffmpeg-static trả về path tuyệt đối — khi packaged nó nằm trong app.asar
  const raw = ffmpegPathRaw || "ffmpeg";
  // Khi packaged, cần chuyển từ app.asar -> app.asar.unpacked
  if (app.isPackaged) {
    return raw.replace("app.asar", "app.asar.unpacked");
  }
  return raw;
}
const ffmpegPath = resolveFfmpegPath();
export function ensureOutDir(dir: any) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

export function safeName(str: any) {
  return str.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 100)
}

/**
 * Luôn xuất MP4.
 * - Lần 1: remux (không re-encode) -> nhanh, không mất chất lượng
 * - Nếu remux fail: fallback transcode H.264/AAC -> tương thích MP4 chắc chắn
 */
export function buildFfmpegArgs(url: string, outDir: string, ms: any, { forceTranscode = false } = {}) {
  const ext = 'mp4' // luôn xuất mp4
  const ts = new Date().toISOString().replace(/[:.]/g, '-')
  const base = safeName(`douyin_${ts}`)
  const outFile = path.join(outDir, `${base}.${ext}`)

  const seconds = Math.floor((ms || 0) / 1000)

  const common = [
    '-hide_banner', '-loglevel', 'error',
    '-rw_timeout', '15000000', // 15s
    '-i', url
  ]

  let codec
  if (forceTranscode) {
    // Fallback khi codec không hợp lệ với MP4
    codec = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
             '-c:a', 'aac', '-b:a', '128k', '-ac', '2']
  } else {
    // Remux nhanh về MP4 (không re-encode)
    // aac_adtstoasc cần cho HLS/FLV khi audio là AAC/ADTS => MP4
    codec = ['-c', 'copy', '-bsf:a', 'aac_adtstoasc']
  }

  const faststart = ['-movflags', '+faststart']
  const duration = seconds > 0 ? ['-t', String(seconds)] : []
  const outArgs = [outFile]

  const args = [...common, ...codec, ...faststart, ...duration, ...outArgs]
  return {ffmpegPath, args, outFile }
}
