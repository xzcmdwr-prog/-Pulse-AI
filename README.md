# Pulse AI | نبض

A bilingual, educational mobile-web prototype that explores estimating heart rate from fingertip color changes captured by a smartphone camera (camera-based PPG).

## Files
- `index.html` — app structure and Arabic/English interface
- `style.css` — responsive visual design
- `script.js` — camera access, optional torch request, signal sampling, rough peak-based BPM estimate, and local history
- `manifest.json` — installable web-app metadata
- `sw.js` — basic offline caching

## Run it
1. Upload all files to a GitHub repository.
2. In GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Wait for the Pages URL. Open it in Chrome on Android and allow camera permission.
5. The camera requires a secure context (HTTPS or localhost). Torch control is optional and depends on device/browser support.

## Important limitations
This is a learning prototype, not a medical device. The current algorithm uses a simplified red-channel signal and basic peak detection. It can be inaccurate due to movement, pressure, lighting, skin perfusion, camera hardware, and frame-rate variation. It does not diagnose any condition and must not be used for treatment decisions. Validate against a trusted pulse oximeter or medical monitor under supervised testing before making any accuracy claims.

The app does not upload camera frames or measurements to a server. Measurement history is stored locally in the browser on the device.
