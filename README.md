# Compass Gain 0.5.0 for Windows

Compass Gain measures directional mouse differences at your usual sensitivity. It preserves the app's average turn and does not change hardware DPI. The first-person beacon game is the measurement surface, not a separate app, and works offline.

1. Extract the ZIP. Double-click **CompassGain.exe** on Windows 10/11 x64. There is no installer, browser dependency or administrator step. The executable is unsigned; check its hash before running an unfamiliar download.
2. **Baseline:** enter the DPI you already use and, if known, your measured cm per full turn. **Use cm / 360°** converts those values to the app's angular gain; it does not discover DPI or change the device. Alternatively enter the base turn directly and use **Check how it feels**.
3. **Start measuring:** look at the scene and hold briefly for each beacon. Click to tag it. The moving beacon each round supports WASD or arrow movement and does not count toward the fit. **Escape** pauses and releases the mouse.
4. Between rounds, a repeatable directional pattern can trigger a small change. See the reasons, freeze, undo or reset from the same window. Sparse, contradictory or common-mode results can correctly leave the map neutral.
5. **Compare with baseline** tests the frozen adjustment separately. The two settings remain hidden during the comparison. Keep a promising profile explicitly; the default is unchanged.

A selected profile affects only Compass Gain. There is no aim assist, interaction with other apps, driver or online service. See [method](docs/METHOD.md), [Aimlabs research](docs/AIMLABS-RESEARCH.md), and [building and validation](docs/BUILD.md).

AI assisted the research, visual design, implementation and tests. This project is independent of Microsoft, Corsair and Aimlabs.
