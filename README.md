# Compass Gain

An offline aim trainer and directional sensitivity experiment. It is not a driver and does not change your mouse DPI, Windows settings or game input.

## Open it

Extract the ZIP and open `app/index.html` in a recent desktop browser with a mouse. On Windows, **Start Compass Gain.cmd** opens the same local file in your default browser. No setup, internet, account, permissions beyond the browser's ordinary pointer lock, or server are needed. Source checkouts work the same way.

- **Practice:** Flick to stationary targets or smoothly track a moving target in a 30-second round. Choose Neutral or a saved profile and one of three difficulties. Use **Repeat same pattern** to reuse the geometry, not as a substitute for a blind test.
- **Calibrate:** Recenter at the cross and press Space to show each target. Click once, even if you miss. Use the four warm-ups to check Base scale. The app fits a conservative profile from 48 shots and then gives both profiles the same 16 scored targets, without identifying the active one. Look at error and time together.
- **Profile:** Save, review, import, export or reset the gains. Practice history is local to the browser. If local storage is unavailable, export the profile to keep it. File-based storage can be location-dependent; export before moving the app. Draft or aborted attempts are never added to history.
- **Pause:** Press Escape or use Pause. Focus loss, lock loss and leaving the canvas in Window pointer mode also pause. If range size or zoom changes, restore it before continuing. Keep the same mouse, physical DPI, operating-system settings and screen setup for comparable results.

The browser requests unadjusted movement in **Raw lock** mode. If the browser declines, you can start a *new* session in **Window pointer** mode. This fallback uses CSS pointer units and may include system acceleration. While practising in Window pointer mode, hold Space and reposition the desktop cursor inside the range without moving the aim point. In browser practice, cross-input or older native profile imports reuse only the directional shape as an explicitly marked experiment; recalibrate to get a measured profile in the new setup. The game's sensitivity and the browser Base scale are not interchangeable.

**Native v0.1** is preserved separately in `native/`: the original Windows-only calibration baseline (not the redesigned training UI). The portable bundle contains the old native executable; in the source repository, build it with `native/Build.cmd` on Windows with .NET Framework 4.8. Run `native/Build.cmd test` to run its 38 checks. The binary is unsigned and not required for browser practice.

## Interoperability

You can train alongside Aimlabs using the same hardware DPI and match your game sensitivity using Aimlabs' own PC settings. Compass Gain cannot import Aimlabs data, write a profile to Aimlabs, or apply the browser profile to a game. See [Compatibility](docs/COMPATIBILITY.md) for the supported manual paths and evidence.

## Verification and source

[Design](docs/DESIGN.md) explains the interface, [Verification](docs/VERIFICATION.md) records what ran, and [Compatibility](docs/COMPATIBILITY.md) lists research sources and limitations. Start with `node --test tests/engine.test.js` for the new engine if you have Node.js. The browser smoke tests use Python Playwright and a desktop Chromium executable from the `CHROMIUM` environment variable; they are not needed to use the app.

AI assisted with research, interface design, code, and tests. Compass Gain is independent and is not an Aimlabs, Corsair, Razer, Custom Curve or Raw Accel product. See [Notices](NOTICE.md).
