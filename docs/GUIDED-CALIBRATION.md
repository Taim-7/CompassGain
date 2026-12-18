# Guided calibration

An offline, calibration-first experiment with foreground mouse input. It checks how the first sweep lands, tests a small directional proposal, and lets you keep neutral.

## Start

Extract the ZIP and open **app/index.html** in a current desktop browser with a mouse. On Windows, **Start Compass Gain.cmd** opens the same file in your default browser. No installation, account, server, game process, or driver is required. The Windows command launcher itself has not been tested on physical Windows.

1. **Calibrate my aim.** Use your normal mouse and DPI. Choose the local scale, or enter a measured cm/360, nominal DPI and horizontal FOV for approximate game travel. This assumes raw unit/count correspondence, which browsers do not universally guarantee.
2. **Check mouse input.** The browser must accept unadjusted Pointer Lock for the calibration lane. Immediately after the connection holds, stay still for a moment, then sweep comfortably left/right and up/down and click. If unadjusted input is denied, you can still use 2D practice. **Esc** pauses and releases the pointer at any time. Loss of pointer lock or focus pauses. If viewport/zoom changes, restore both or restart; never combine incompatible runs.
3. **Measure.** Four short blocks of 16 targets, eight directions and two ranges. During a shot, flick normally, correct if needed and click once. The estimated first sweep is distinct from where you finally click. Take a breath between blocks. Completed blocks are checkpointed locally.
4. **Review and compare.** No proposal is a possible good result. If there's adequate repeatable evidence, the app suggests a small map without changing the overall base. A blind 24-pair comparison uses matching targets in counterbalanced blocks. Miss clicks do not end the target and timeouts count as 2.5 seconds. Compare hits and time before keeping anything.
5. **Use locally or repeat.** Nothing changes until you select a profile for this app. A single positive comparison is promising, not proof; run the same proposal again after a break, ideally on another day. Local data includes an export and a reset. Practice offers flick and tracking separately without fitting a profile. Hold Space to reposition in Window pointer practice.

### Limits

This is not an input driver, hardware DPI tool, firmware tool, Aimlabs importer, overlay, game integration, or guaranteed improvement in competitive play. You can keep the same hardware DPI and use Aimlabs’ own normal game sensitivity settings, but the signed-direction map is for Compass Gain only. Window pointer uses CSS movement and may include OS acceleration, so it is deliberately excluded from angular calibration. See [external compatibility](docs/COMPATIBILITY.md) and [method/verification](docs/METHOD.md).

Local browser storage can be scoped to the file location; export before moving the bundle. Exports contain local settings and measurement/pair summaries, not raw motion paths. Older Compass Gain JSON can be inspected as an unverified shape but not made active. The original native calibration source is archived under `archive/windows-0.1/`; it is not the redesigned launcher and no native binary is needed.

AI assisted with research, product design, implementation and testing. Compass Gain is independent; it is not a Corsair, Aimlabs or any other vendor product.

## Recover an incomplete prior measurement

Open the updated app from the same existing folder and desktop browser profile, then choose **Open last measurement**. If the previous result is still there, **Retry targeted shots** keeps the readable shots and only revisits selected unclear slots. The list identifies the missing direction, near or far distance and round group. With a saved measurement made after the older optional extra block, the same route still works. Keep window size, zoom, mouse and DPI the same. Different browsers or paths may use different storage; export a measurement summary for safekeeping from **Results** before replacing files. An exported summary is not an importable calibration.
