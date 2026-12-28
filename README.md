# Pulse AI | نبض — Prototype v0.2

An educational bilingual mobile-web prototype exploring camera-based optical pulse-signal capture at the **inner wrist**.

## How it works
- Requests the rear smartphone camera and attempts to enable its torch.
- Samples average pixel intensity from a central camera region as a rough optical PPG signal.
- Applies simple smoothing, peak detection and interval consistency checks.
- Saves measurement history locally in the browser.
- Includes an offline service worker cache after the first successful online visit.

## Important limitations
This is **not a medical device** and is not validated for accurate wrist heart-rate measurement. Camera placement, flash-camera geometry, skin perfusion, movement, pressure, camera frame rate and device-specific processing can make the signal unusable or misleading. A phone camera is not a dedicated medical optical sensor. The displayed BPM and signal-quality estimate are experimental and must not be used for diagnosis, treatment, or emergency decisions.

The 60–100 BPM range is a general reference for many adults at rest, not a universal normal range. Fitness, age, medicines, symptoms and activity matter. Seek urgent help for chest pain, severe shortness of breath, fainting or severe dizziness regardless of the displayed number.

## Offline
The service worker caches the app files after the first visit while online. Camera access still requires a secure HTTPS context and browser permission. Offline availability does not guarantee camera/torch support.

## Files
- `index.html` interface
- `style.css` styling
- `script.js` camera sampling, experimental signal processing, local history and safety messaging
- `manifest.json` install metadata
- `sw.js` offline cache
