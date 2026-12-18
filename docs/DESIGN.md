# Visual and interaction design

**Direction:** a dark precision instrument, not a game launcher. A clean static grid
suggests an aiming surface without displaying competing dashboards. The palette is
charcoal with mint for selected controls/aim feedback, orange for focus and targets and
warm white for written information. Icons are original line SVGs; typography uses system fonts.

**Landing composition:** top bar with Practice / Calibrate / Profile; short editorial
label and headline; wide preview canvas on the left; compact session controls on the
right. Below, show last attempts for this setup, not a fake leaderboard or vanity score.
Controls are native labels/buttons with keyboard focus and a separate live status area.
On small screens, stack the preview and controls; actual practice assumes a mouse.

**In-session composition:** only canvas, timing/task label, and Pause. A large crosshair
or outline can be visually distinguished without relying on colour. Countdown, active,
pause, resume countdown, and results are distinct states. Pause stops time and
releases pointer lock; external focus/lock loss also pauses. No scoring through overlays.
Reduced-motion preferences suppress decorative effects, not training target movement.

**Practice modes:** Flick = one stationary target at a time, no click assistance.
A miss stays on the same target; the result separates median first-click movement time,
accuracy, and hits. Smooth Track = follow a predictable smooth moving target; capture
time inside it and mean radial error as duration-weighted, non-click measurements.
Practice cannot overwrite calibration or bias the held-out comparison. Session profile,
input and difficulty are frozen until a new attempt. Use fixed-length rounds and allow
a same-pattern retry. Practice history groups by setup as well as difficulty; it is not
evidence for a personalized gain. Patterns, timings and metrics are documented.

**Calibration:** four practice clicks, 48 calibration clicks, then 32 distinct scored
clicks plus eight warm-ups. Input settings can't be changed mid-run. ABBA / BAAB blocks
use matched target geometry and only show their identity after completion. Report
dispersion, crossings, pair wins, hit counts, time and error with no significance claim.
Saving is explicit and never applies anywhere else. Do not mix native and browser units.

**Profile:** eight gains in a CSS/original-SVG plot and table; active input label, clear
empty state, explicit save/replace/import/export/reset instructions. Native JSON imports
only the shape into practice mode after consent when measurement units differ. It is
not a measured browser setup and cannot be presented as one. Browser calibrations
remain tied to the same input mode and base setting.

**Integration:** no second player account or control of another process; one optional
instructions screen links to Aimlabs documented controls. No automatic calibration of
Aimlabs, firmware, driver or game. No audience outside this task was contacted.
