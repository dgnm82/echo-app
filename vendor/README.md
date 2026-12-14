# vendor/

## tone-15.1.22.min.js
- **What:** Tone.js **15.1.22** (npm `tone@15.1.22`, the `latest` tag on Dec 14 2026), file `build/Tone.js` from the npm tarball,
  copied unchanged. UMD, minified, one file, no bundler. Exposes `window.Tone`.
- **Size:** 345,500 bytes. sha256 `e290952fa43d9a7a780182a83c6fccf44d79cb7ae2cba102ef1f2b9d98124e22`.
- **License:** MIT, (c) 2014-2024 Yotam Mann. Full text: `tone-LICENSE.md`. The bundle's own header points to `Tone.js.LICENSE.txt`,
  which only repeats "@license MIT", so it isn't vendored separately.
- **Cache-bust:** the version is in the file name. Never edit the file in place. A new version gets a new name.
- **Loaded by:** sound.js, only when the Tone engine flag is on (`S.toneEngine === true`, or `?tone=1` for tests). With the flag off it
  is never requested.

### Network / phone-home audit (grep of the vendored file)
- `fetch(` appears twice:
  1. `ToneAudioBuffer.load(url)`: fetches a sample URL only when Tone is handed a URL. Echo passes already-decoded `AudioBuffer`s, so this never runs.
  2. standardized-audio-context's AudioWorklet `addModule(url)` loader: only if `addModule` is called. Echo never calls it.
- `new Worker` appears once: Tone's clock ticker, built from an in-page `Blob` (`URL.createObjectURL`). Not a network request.
- `navigator.mediaDevices` appears only in `Tone.UserMedia` (mic input). Echo doesn't use it.
- `console.log` prints a version banner once. Echo sets `window.TONE_SILENCE_LOGGING = true` before loading.
- `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`, analytics or telemetry: none.
- The only `http(s)://` string is a docs link inside a warning message: `https://github.com/Tonejs/Tone.js/wiki/Accurate-Timing`.
