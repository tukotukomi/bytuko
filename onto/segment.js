// Finds objects in the photo, on this device. The model (SlimSAM) downloads once; the photo is never sent anywhere.
import { SamModel, AutoProcessor, RawImage, Tensor } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6';
import { contour, area } from './geom.js';

const ID = 'Xenova/slimsam-77-uniform';
let ready, seen = null;

// Reading the photo is several times faster on the graphics chip. Outlining stays on the processor:
// on WebGPU this model returns wrong outlines (checked side by side, both fp16 and fp32).
let slow = false;
async function fetchModel() {
  const gpu = !slow && await navigator.gpu?.requestAdapter().catch(() => null);
  const how = gpu?.features.has('shader-f16') ? { device: { vision_encoder: 'webgpu', prompt_encoder_mask_decoder: 'wasm' }, dtype: { vision_encoder: 'fp16', prompt_encoder_mask_decoder: 'q8' } } : { device: 'wasm', dtype: 'q8' };
  slow = !gpu || how.device === "wasm";
  return Promise.all([
    SamModel.from_pretrained(ID, { ...how, progress_callback: p => p.status === 'progress' && p.total > 1e6 && postMessage({ type: 'progress', file: p.file, loaded: p.loaded, total: p.total }) }),
    AutoProcessor.from_pretrained(ID)
  ]);
}
const load = () => ready ??= fetchModel().catch(e => { ready = null; if (slow) throw e; slow = true; return load(); });

async function look({ pixels, w, h }) {
  const [model, processor] = await load();
  postMessage({ type: 'looking' });
  const inputs = await processor(new RawImage(new Uint8ClampedArray(pixels), w, h, 4).rgb());
  try {
    seen = { embeddings: await model.get_image_embeddings(inputs), size: inputs.reshaped_input_sizes[0] };
    await ask([[.5, .5]]);
  } catch (e) {
    if (slow) throw e;
    slow = true; ready = null; return look({ pixels, w, h });
  }
}

// Points are 0..1 over the photo. Returns outlines, 0..1 over the photo.
async function ask(points) {
  const [model] = await load();
  const [rh, rw] = seen.size;
  const n = points.length;
  const out = await model({
    ...seen.embeddings,
    input_points: new Tensor('float32', Float32Array.from(points.flatMap(([x, y]) => [x * rw, y * rh])), [1, n, 1, 2]),
    input_labels: new Tensor('int64', new BigInt64Array(n).fill(1n), [1, n, 1])
  });
  const [, , per, H, W] = out.pred_masks.dims;
  const w = Math.round(rw / 1024 * W), h = Math.round(rh / 1024 * H);
  const found = [];
  for (let i = 0; i < n; i++) for (let m = 0; m < per; m++) {
    const score = out.iou_scores.data[i * per + m];
    if (score < .6) continue;
    const base = (i * per + m) * H * W, f = new Float32Array(w * h);
    let on = 0, sure = 0, maybe = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = out.pred_masks.data[base + y * W + x];
      f[y * w + x] = v;
      if (v > 0) on++;
      if (v > 1) sure++;
      if (v > -1) maybe++;
    }
    const line = contour(f, w, h);
    if (line.length < 8) continue;
    found.push({
      point: i, score, steady: maybe ? sure / maybe : 0, size: on / (w * h),
      solid: Math.abs(area(line)) / (on || 1),
      poly: line.map(([x, y]) => [Math.min(1, Math.max(0, (x + .5) / w)), Math.min(1, Math.max(0, (y + .5) / h))])
    });
  }
  return found;
}

onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    let result;
    if (type === 'look') {
      await look(data); result = true;
    } else if (type === 'points') result = await ask(data.points);
    postMessage({ id, result });
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
