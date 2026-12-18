# Verification

## 0.2.0 browser training studio
- Opened the real `file://…/app/index.html` entry point in Chromium Headless Shell 156 on Linux, with the browser explicitly offline. Checked desktop layout at 1280×850 and narrow layout at 390×950. Captures in the review set come from the running app with synthetic test data; they are not mockups or human results.
- Sent real Playwright keyboard and pointer events to the rendered canvas; verified a scored flick and tracking round, Space reposition in window-pointer practice, Escape pause, pause-button handling, background pause, resume/abort, actual lock rejection with explicit restart, resize pause and restoration, and synthetic movement in a full 92-shot calibration workflow including independent matched comparison rounds.
- Confirmed neutral for near-perfect unbiased synthetic input, 16/16 hits for both profiles, 32 scored comparison rows in CSV, local profile save/export/import/reset, and experimental treatment of native Windows JSON. No external requests or page errors. These checks do not establish human gain effects.
- The real managed test browser rejected unadjusted lock. A separate adapter fixture exercised the requested unadjusted option, relative motion events, lock loss, pause, resumption and release on finish. That is not a real successful raw/hardware lock test.
- Seven Node tests covered smooth scalar angles, per-packet replay, bias sign and neutrality, representative fit-model choices, sample bounds, counterbalanced matching, profile structure and training paths.
- Windows launch through the bundled CMD, actual Windows mouse input, exact browser/raw latency, prolonged practice and human aiming improvement have not been verified. Pointer mode is the explicit tested fallback; browser and device combinations can still vary.

## Preserved native v0.1 baseline
The previous executable compiled and passed 38 tests on Linux/Mono, including 16- and 24-byte Windows header fixtures. It was not tested through a Windows GUI or a physical mouse. The graphical redesign is in the separate offline browser edition, not the old executable.
