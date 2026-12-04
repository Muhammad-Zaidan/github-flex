import { ArrayBufferTarget as Mp4Target, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmTarget, Muxer as WebmMuxer } from 'webm-muxer';

export type VideoFormat = 'auto' | 'mp4' | 'webm';

export interface ExportOptions {
  canvas: HTMLCanvasElement;
  /** Paint the frame at time t (seconds) onto `canvas`. Must be deterministic. */
  drawFrame: (t: number) => void;
  duration: number;
  fps: number;
  format?: VideoFormat;
  onProgress?: (ratio: number) => void;
  signal?: AbortSignal;
}

export interface ExportResult {
  blob: Blob;
  ext: 'mp4' | 'webm';
  mime: string;
  engine: 'webcodecs' | 'mediarecorder';
}

interface Candidate { container: 'mp4' | 'webm'; codec: string; mux: 'avc' | 'vp9' | 'vp8' }

function candidates(w: number, h: number, format: VideoFormat): Candidate[] {
  const px = w * h;
  const avc = px <= 921_600 ? 'avc1.64001f' : px <= 2_097_152 ? 'avc1.640028' : px <= 4_000_000 ? 'avc1.64002a' : 'avc1.640033';
  const vp9 = px <= 2_228_224 ? 'vp09.00.41.08' : 'vp09.00.51.08';
  const mp4: Candidate[] = [
    { container: 'mp4', codec: avc, mux: 'avc' },
    { container: 'mp4', codec: 'avc1.42001f', mux: 'avc' },
  ];
  const webm: Candidate[] = [
    { container: 'webm', codec: vp9, mux: 'vp9' },
    { container: 'webm', codec: 'vp8', mux: 'vp8' },
  ];
  if (format === 'mp4') return mp4;
  if (format === 'webm') return webm;
  return [...mp4, ...webm];
}

async function pickConfig(w: number, h: number, fps: number, format: VideoFormat) {
  const bitrate = Math.round(Math.min(40e6, Math.max(2e6, w * h * fps * 0.12)));
  for (const c of candidates(w, h, format)) {
    const cfg: VideoEncoderConfig = { codec: c.codec, width: w, height: h, bitrate, framerate: fps };
    try {
      const s = await VideoEncoder.isConfigSupported(cfg);
      if (s.supported) return { c, cfg };
    } catch { /* try next */ }
  }
  return null;
}

export const supportsWebCodecs = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

export async function exportVideo(o: ExportOptions): Promise<ExportResult> {
  const { canvas, drawFrame, duration, fps, onProgress, signal } = o;
  const format = o.format ?? 'auto';
  if (canvas.width % 2 || canvas.height % 2) throw new Error('Video dimensions must be even numbers.');

  const picked = supportsWebCodecs() ? await pickConfig(canvas.width, canvas.height, fps, format) : null;
  if (!picked) return exportWithMediaRecorder(o);

  const { c, cfg } = picked;
  const target = c.container === 'mp4' ? new Mp4Target() : new WebmTarget();
  const muxer =
    c.container === 'mp4'
      ? new Mp4Muxer({ target: target as Mp4Target, video: { codec: 'avc', width: canvas.width, height: canvas.height }, fastStart: 'in-memory' })
      : new WebmMuxer({
          target: target as WebmTarget,
          video: { codec: c.mux === 'vp9' ? 'V_VP9' : 'V_VP8', width: canvas.width, height: canvas.height, frameRate: fps },
        });

  let encError: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => (muxer as Mp4Muxer<Mp4Target>).addVideoChunk(chunk, meta),
    error: (e) => { encError = e; },
  });
  encoder.configure(cfg);

  const total = Math.max(1, Math.round(duration * fps));
  for (let i = 0; i < total; i++) {
    if (signal?.aborted) { encoder.close(); throw new DOMException('Export cancelled', 'AbortError'); }
    if (encError) throw encError;
    drawFrame(i / fps);
    const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
    encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
    frame.close();
    while (encoder.encodeQueueSize > 6) await tick();
    if (i % 3 === 0) { onProgress?.(i / total); await tick(); }
  }
  await encoder.flush();
  encoder.close();
  if (encError) throw encError;
  muxer.finalize();
  const mime = c.container === 'mp4' ? 'video/mp4' : 'video/webm';
  return { blob: new Blob([(target as Mp4Target).buffer], { type: mime }), ext: c.container, mime, engine: 'webcodecs' };
}

/** Real-time fallback for browsers without WebCodecs (e.g. older Firefox/Safari). */
async function exportWithMediaRecorder(o: ExportOptions): Promise<ExportResult> {
  const { canvas, drawFrame, duration, fps, onProgress, signal } = o;
  if (typeof MediaRecorder === 'undefined') throw new Error('This browser cannot record video.');
  const mimes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  const mime = mimes.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 8e6 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => { rec.onstop = () => r(); });
  drawFrame(0);
  rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((resolve, reject) => {
    const loop = () => {
      if (signal?.aborted) return reject(new DOMException('Export cancelled', 'AbortError'));
      const t = (performance.now() - t0) / 1000;
      if (t >= duration) return resolve();
      drawFrame(t);
      onProgress?.(t / duration);
      requestAnimationFrame(loop);
    };
    loop();
  }).catch((e) => { rec.stop(); throw e; });
  drawFrame(duration - 1 / fps);
  rec.stop();
  await done;
  const type = rec.mimeType || mime || 'video/webm';
  return { blob: new Blob(chunks, { type }), ext: type.includes('mp4') ? 'mp4' : 'webm', mime: type, engine: 'mediarecorder' };
}
