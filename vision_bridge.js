// On-device Magic Window vision bridge (100% offline, RAM-only frames).
// Lazy-loads self-hosted @mediapipe/tasks-vision (EfficientNet-Lite0 int8 + BlazeFace)
// ONLY when the child opens the Magic Window camera, and caches the static model/WASM
// assets in CacheStorage so repeat opens work completely offline.
// Camera frames stay strictly in RAM and are cleared immediately after inference.
(function(){
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  // Do not clobber a native Capacitor / iOS Vision hook if already installed.
  if (W.ECHO_VISION && W.ECHO_VISION.native) return;

  const CACHE_NAME = 'echo-vision-v1';
  const BASE = 'vendor/vision/';
  const BUNDLE_REL = 'vision_bundle.mjs';
  const WASM_DIR = BASE + 'wasm';
  const CLS_MODEL_REL = 'efficientnet_lite0.tflite';
  const FACE_MODEL_REL = 'blaze_face_short_range.tflite';

  let initPromise = null;
  let ready = false;
  let failed = false;
  let classifier = null;
  let faceDetector = null;
  let state = 'idle'; // 'idle' | 'loading' | 'ready' | 'fallback'

  // Reusable scratch canvases (RAM only; cleared after every call).
  let fullCv = null, fullCx = null;
  let cropCv = null, cropCx = null;

  function ensureCanvas(w, h) {
    if (!W.document) return null;
    if (!fullCv) {
      fullCv = W.document.createElement('canvas');
      fullCx = fullCv.getContext('2d', { willReadFrequently: true });
    }
    if (fullCv.width !== w || fullCv.height !== h) {
      fullCv.width = w;
      fullCv.height = h;
    }
    return { cv: fullCv, cx: fullCx };
  }

  function ensureCropCanvas(w, h) {
    if (!W.document) return null;
    if (!cropCv) {
      cropCv = W.document.createElement('canvas');
      cropCx = cropCv.getContext('2d', { willReadFrequently: true });
    }
    if (cropCv.width !== w || cropCv.height !== h) {
      cropCv.width = w;
      cropCv.height = h;
    }
    return { cv: cropCv, cx: cropCx };
  }

  function toCanvas(input) {
    if (!input) return null;
    // HTMLCanvasElement
    if (typeof input.getContext === 'function' && input.width > 0 && input.height > 0) {
      return { cv: input, owned: false };
    }
    // ImageData ({ data, width, height })
    if (input.data && input.width > 0 && input.height > 0) {
      const s = ensureCanvas(input.width, input.height);
      if (!s) return null;
      s.cx.putImageData(input, 0, 0);
      return { cv: s.cv, owned: true };
    }
    // HTMLImageElement / HTMLVideoElement / ImageBitmap
    const w = input.naturalWidth || input.videoWidth || input.width || 0;
    const h = input.naturalHeight || input.videoHeight || input.height || 0;
    if (w > 0 && h > 0) {
      const s = ensureCanvas(w, h);
      if (!s) return null;
      s.cx.drawImage(input, 0, 0, w, h);
      return { cv: s.cv, owned: true };
    }
    return null;
  }

  function clearOwned(wrap) {
    if (wrap && wrap.owned && fullCx && fullCv) {
      try { fullCx.clearRect(0, 0, fullCv.width, fullCv.height); } catch (e) {}
    }
  }

  // Per-step ceilings so a stalled fetch, CacheStorage call, module import or WASM compile can never hang init forever.
  const STEP_TIMEOUT_MS = { cache: 2500, module: 8000, fileset: 10000, assets: 15000, create: 12000 };
  function withTimeout(promise, ms, label) {
    let t = null;
    const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(label + ' timed out after ' + ms + 'ms')), ms); });
    return Promise.race([Promise.resolve(promise), timeout]).finally(() => { if (t) clearTimeout(t); });
  }

  async function openCache() {
    try {
      if (typeof W.caches !== 'undefined' && W.caches && typeof W.caches.open === 'function') {
        return await withTimeout(W.caches.open(CACHE_NAME), STEP_TIMEOUT_MS.cache, 'cache open');
      }
    } catch (e) {}
    return null;
  }

  function absUrl(rel) {
    try { return new URL(rel, W.location && W.location.href ? W.location.href : undefined).href; }
    catch (e) { return rel; }
  }

  function toRel(urlOrRel) {
    const s = String(urlOrRel || '');
    const i = s.indexOf(BASE);
    return i >= 0 ? s.slice(i + BASE.length) : s.replace(/^\.\//, '');
  }

  async function cachedFetch(urlOrRel) {
    const rel = toRel(urlOrRel);
    const key = absUrl(BASE + rel);
    const cache = await openCache();
    if (cache) {
      try {
        const hit = await cache.match(key);
        if (hit && hit.ok) return hit;
      } catch (e) {}
    }
    const resp = await W.fetch(BASE + rel);
    if (!resp || !resp.ok) throw new Error('Asset fetch failed: ' + rel + ' (' + (resp && resp.status) + ')');
    if (cache) {
      try { await cache.put(key, resp.clone()); } catch (e) {}
    }
    return resp;
  }

  async function cachedBytes(url) {
    const resp = await cachedFetch(url);
    return new Uint8Array(await resp.arrayBuffer());
  }

  async function cachedBlobUrl(url, mime) {
    const resp = await cachedFetch(url);
    const buf = await resp.arrayBuffer();
    const blob = new Blob([buf], { type: mime || resp.headers.get('content-type') || 'application/octet-stream' });
    return URL.createObjectURL(blob);
  }

  async function loadVisionModule() {
    // Cache the ESM bundle in CacheStorage so offline opens work even without a Service Worker.
    try {
      const blobUrl = await cachedBlobUrl(BUNDLE_REL, 'text/javascript');
      try {
        return await import(blobUrl);
      } finally {
        try { URL.revokeObjectURL(blobUrl); } catch (e) {}
      }
    } catch (e) {
      return await import('./' + BASE + BUNDLE_REL);
    }
  }

  async function doInit(onStatus) {
    state = 'loading';
    if (onStatus) try { onStatus({ state: 'loading', message: 'Waking up the Magic Window...' }); } catch (e) {}
    try {
      const mod = await withTimeout(loadVisionModule(), STEP_TIMEOUT_MS.module, 'vision module');
      const { FilesetResolver, ImageClassifier, FaceDetector } = mod;
      if (!FilesetResolver || !ImageClassifier || !FaceDetector) {
        throw new Error('MediaPipe exports missing');
      }

      const rawFileset = await withTimeout(FilesetResolver.forVisionTasks(absUrl(WASM_DIR)), STEP_TIMEOUT_MS.fileset, 'wasm fileset');

      // Fetch & cache WASM loader, WASM binary, and both TFLite models in parallel.
      const [wasmLoaderUrl, wasmBinaryUrl, clsBytes, faceBytes] = await withTimeout(Promise.all([
        cachedBlobUrl(rawFileset.wasmLoaderPath, 'text/javascript').catch(() => rawFileset.wasmLoaderPath),
        cachedBlobUrl(rawFileset.wasmBinaryPath, 'application/wasm').catch(() => rawFileset.wasmBinaryPath),
        cachedBytes(CLS_MODEL_REL),
        cachedBytes(FACE_MODEL_REL)
      ]), STEP_TIMEOUT_MS.assets, 'vision assets');

      const cachedFileset = { wasmLoaderPath: wasmLoaderUrl, wasmBinaryPath: wasmBinaryUrl };

      // CPU XNNPACK avoids iOS Safari WebGL context loss. Both start together (parallel, as before) so loading is not slower. The classifier is required; the face detector is optional
      // (a face-detector failure must not throw away a working animal classifier).
      const clsPromise = withTimeout(ImageClassifier.createFromOptions(cachedFileset, {
        baseOptions: { modelAssetBuffer: clsBytes, delegate: 'CPU' },
        runningMode: 'IMAGE',
        maxResults: 10,
        scoreThreshold: 0.04
      }), STEP_TIMEOUT_MS.create, 'image classifier');
      const fdPromise = withTimeout(FaceDetector.createFromOptions(cachedFileset, {
        baseOptions: { modelAssetBuffer: faceBytes, delegate: 'CPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.72
      }), STEP_TIMEOUT_MS.create, 'face detector').catch(faceErr => {
        if (W.console && W.console.warn) W.console.warn('[ECHO_VISION] face detector unavailable:', faceErr && faceErr.message || faceErr);
        return null;
      });
      const cls = await clsPromise;
      const fd = await fdPromise;

      classifier = cls;
      faceDetector = fd;
      ready = true;
      failed = false;
      state = 'ready';
      if (onStatus) try { onStatus({ state: 'ready', message: '' }); } catch (e) {}
      return { ready: true };
    } catch (err) {
      failed = true;
      ready = false;
      state = 'fallback';
      if (W.console && W.console.warn) W.console.warn('[ECHO_VISION] init fallback:', err && err.message || err);
      if (onStatus) try { onStatus({ state: 'fallback', message: '' }); } catch (e) {}
      return { ready: false, error: String(err && err.message || err) };
    }
  }

  function init(onStatus) {
    if (ready) {
      if (onStatus) try { onStatus({ state: 'ready', message: '' }); } catch (e) {}
      return Promise.resolve({ ready: true });
    }
    if (!initPromise) {
      initPromise = doInit(onStatus).then(res => {
        // Allow retry on next open if init failed (e.g. user came back online).
        if (!res.ready) initPromise = null;
        return res;
      });
    } else if (onStatus) {
      try { onStatus({ state: state === 'loading' ? 'loading' : state, message: state === 'loading' ? 'Waking up the Magic Window...' : '' }); } catch (e) {}
      initPromise.then(res => {
        try { onStatus({ state: res.ready ? 'ready' : 'fallback', message: '' }); } catch (e) {}
      });
    }
    return initPromise;
  }

  async function detectFaces(input) {
    if (!ready || !faceDetector) return [];
    const wrap = toCanvas(input);
    if (!wrap) return [];
    try {
      const res = faceDetector.detect(wrap.cv);
      return (res && Array.isArray(res.detections)) ? res.detections : [];
    } catch (e) {
      return [];
    } finally {
      clearOwned(wrap);
    }
  }

  function extractLabels(res, outMap) {
    const cats = res && res.classifications && res.classifications[0] && res.classifications[0].categories;
    if (!cats) return;
    for (let i = 0; i < cats.length; i++) {
      const c = cats[i];
      const name = String(c.categoryName || c.displayName || '').trim();
      const score = Number(c.score) || 0;
      if (!name || score <= 0) continue;
      const key = name.toLowerCase();
      const prev = outMap.get(key);
      if (!prev || score > prev.conf) {
        outMap.set(key, { id: key, label: name, conf: score });
      }
    }
  }

  async function classify(input) {
    if (!ready || !classifier) return { labels: [] };
    const wrap = toCanvas(input);
    if (!wrap) return { labels: [] };
    const merged = new Map();
    try {
      // 1) Full-frame classification
      const fullRes = classifier.classify(wrap.cv);
      extractLabels(fullRes, merged);

      // 2) 65% center-crop classification (helps when a pet or wild animal doesn't fill the whole lens)
      const w = wrap.cv.width, h = wrap.cv.height;
      const cw = Math.round(w * 0.65), ch = Math.round(h * 0.65);
      if (cw >= 64 && ch >= 64) {
        const sx = Math.round((w - cw) / 2), sy = Math.round((h - ch) / 2);
        const crop = ensureCropCanvas(cw, ch);
        if (crop) {
          crop.cx.drawImage(wrap.cv, sx, sy, cw, ch, 0, 0, cw, ch);
          const cropRes = classifier.classify(crop.cv);
          extractLabels(cropRes, merged);
          try { crop.cx.clearRect(0, 0, cw, ch); } catch (e) {}
        }
      }
    } catch (e) {
      return { labels: [] };
    } finally {
      clearOwned(wrap);
    }
    const labels = Array.from(merged.values()).sort((a, b) => b.conf - a.conf);
    return { labels };
  }

  W.ECHO_VISION = {
    init,
    detectFaces,
    classify,
    isReady: () => ready,
    status: () => state,
    CACHE_NAME
  };
})();
