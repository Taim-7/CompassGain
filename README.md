# Compass Gain — Signal Yard (0.4.1)

Compass Gain is an offline aim trainer and directional mouse calibration lab. Signal Yard adds a small, playable first-person target game. The guided lab from 0.3 remains available and separate.

## Open it

1. Extract the whole ZIP. Don't open individual files directly from the compressed archive.
2. Open `app/index.html` in desktop Chrome or Edge. Pick **3D Arena**. On Windows, you can also open **Start Compass Gain.cmd** or **Start Signal Yard.cmd**. These shortcuts open the app in your default browser; no installer or download is needed.
3. Choose **Play 60 seconds**. Capture the mouse for free look. Where capture isn't available, **Play without capture** still lets you play with drag look.

This is a mouse-and-keyboard game. The narrower layout is for smaller desktop windows, not touchscreen support.

| Control | Action |
|---|---|
| WASD or arrow keys | Move in Free Roam |
| Mouse | Look around when captured |
| Drag on the scene | Look around when not captured |
| Left click | Tag a signal; drag-release does not shoot |
| Escape | Pause and release the mouse |

Score with different signal types and build a streak. Free Roam never supplies calibration evidence. Nothing is sent over the network. You can choose to save a best score locally.

## Measure here

**Measure flicks** opens four balanced blocks of fixed-position pop-ups inside the same yard. The browser must accept unadjusted mouse capture, and the input check must pass. Neutral hits with a clear first sweep may count; movement-key presses, misses, timeouts, changed viewport and ambiguous traces do not fit the map. A fitted map is a proposal, not improvement.

**Start blind comparison** compares the same 24 positions with the neutral and frozen proposed settings. Unscored settling shots are separate. Miss clicks are recorded; timeouts count as 2.5 seconds, and the time continues through a recoverable miss. To select a map for Free Roam, two promising comparisons with different randomisations at least ten minutes apart are required. Repeating another day is better. You still choose whether to use it, and it only applies when unadjusted capture and the measured display/turn setup match. A negative later comparison withdraws the selected map. You can reset it from **Results and reset**.

Arena and guided results do not mix. If a guided measurement lacks coverage, it can offer one bounded retry of previously unreadable shots while keeping the readable results. Maps aren't imported into Windows, a mouse, Aimlabs or any other game. See [arena method](docs/SIGNAL-YARD.md), [guided calibration](docs/GUIDED-CALIBRATION.md) and [external compatibility](docs/COMPATIBILITY.md). The optional archived Windows source is not the arena launch path.

## Verify from source

- `node --test tests/core.test.js tests/yard.test.js tests/retry.test.js`
- Install Playwright for Python and point `CHROMIUM` at a local Chromium executable. Run `python tests/browser.py` for guided calibration, then `python tests/yard_browser.py` for the arena and `python tests/retry_browser.py` for recovery from a saved five-round result. These scripts start from local files with the browser network offline.
- The Chromium mouse-drag and keyboard tests send browser events. The tests exercising unadjusted input beyond capture denial imitate an accepted transport and replay a deliberate synthetic path; they do **not** verify a physical mouse, Windows capture or individual benefit.

AI assisted the research, visual design, implementation and tests. Compass Gain and Signal Yard are independent projects and are not Corsair or Aimlabs products. [Notices](NOTICE.md).
