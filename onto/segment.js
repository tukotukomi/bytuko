// Finds objects in the photo, on this device. The model (MobileSAM, MIT) downloads once; the photo is never sent anywhere.
// Two jobs, each in its own worker. Reading the photo needs about 300 MB, so that worker is closed as soon as it is
// done. Tracing is small and stays. Keep it this way: phones close a page that uses too much memory.
import { contour, area } from './geom.js?v=3';

const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const MODEL = 'https://huggingface.co/Acly/MobileSAM/resolve/0d3b403339b4674a82493d5e97964dd78089ddc8/';
const FILES = { read: ['mobile_sam_image_encoder.onnx', 28.2e6], hold: ['sam_mask_decoder_multi.onnx', 16.5e6] };
let ort, session, held;

async function download([name, size]) {
  const url = MODEL + name, box = await caches.open('onto-models').catch(() => null);
  const kept = await box?.match(url);
  if (kept) return new Uint8Array(await kept.arrayBuffer());
  const res = await fetch(url);
  if (!res.ok) throw Error(`model ${res.status}`);
  const total = +res.headers.get('content-length') || size, parts = [], reader = res.body.getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    parts.push(value); n += value.length; postMessage({ type: 'progress', part: n / total });
  }
  const all = new Uint8Array(n); let at = 0;
  while (parts.length) { const p = parts.shift(); all.set(p, at); at += p.length; }
  await box?.put(url, new Response(all)).catch(() => {});
  return all;
}
async function open(job) {
  if (session) return;
  const bytes = await download(FILES[job]);
  ort = await import(ORT + 'ort.wasm.min.mjs');
  ort.env.wasm.wasmPaths = ORT; ort.env.wasm.numThreads = 1;
  session = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], enableCpuMemArena: false });
}

async function read({ pixels, w, h }) {
  await open('read'); postMessage({ type: 'looking' });
  const d = new Uint8Array(pixels), x = new Float32Array(w * h * 3);
  for (let i = 0, j = 0; i < d.length; i += 4) { x[j++] = d[i]; x[j++] = d[i + 1]; x[j++] = d[i + 2]; }
  const out = await session.run({ input_image: new ort.Tensor('float32', x, [h, w, 3]) });
  return new Float32Array(out.image_embeddings.data);
}
async function hold({ seen, w, h }) {
  await open('hold');
  held = { w, h, seen: new ort.Tensor('float32', seen, [1, 256, 64, 64]) };
}

// Points are 0..1 over the photo. Returns outlines, 0..1 over the photo.
async function trace(points) {
  const k = 1024 / Math.max(held.w, held.h), W = 256, w = Math.round(held.w * k / 4), h = Math.round(held.h * k / 4), found = [];
  const T = (d, s) => new ort.Tensor('float32', d, s);
  for (const [px, py] of points) {
    const out = await session.run({
      image_embeddings: held.seen, point_coords: T([px * held.w * k, py * held.h * k, 0, 0], [1, 2, 2]), point_labels: T([1, -1], [1, 2]),
      mask_input: T(new Float32Array(W * W), [1, 1, W, W]), has_mask_input: T([0], [1]), orig_im_size: T([64, 64], [2])
    });
    const masks = out.low_res_masks.data, scores = out.iou_predictions.data;
    for (let m = 0; m < scores.length; m++) {
      if (scores[m] < .6) continue;
      const f = new Float32Array(w * h);
      let on = 0, sure = 0, maybe = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = f[y * w + x] = masks[(m * W + y) * W + x];
        if (v > 0) on++;
        if (v > 1) sure++;
        if (v > -1) maybe++;
      }
      const line = contour(f, w, h);
      if (line.length < 8) continue;
      found.push({
        score: scores[m], steady: maybe ? sure / maybe : 0, size: on / (w * h), solid: Math.abs(area(line)) / (on || 1),
        poly: line.map(([x, y]) => [Math.min(1, Math.max(0, (x + .5) / w)), Math.min(1, Math.max(0, (y + .5) / h))])
      });
    }
  }
  return found;
}

onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    const result = type === 'read' ? await read(data) : type === 'hold' ? await hold(data) : await trace(data.points);
    postMessage({ id, result }, type === 'read' ? [result.buffer] : []);
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
