# Legacy Windows calibrator (0.1.0)

This is the original calibration-only Windows application. For the redesigned
practice and calibration workflow, open `../app/index.html` instead. This
program does not modify games or system mouse sensitivity.

To build on Windows desktop with .NET Framework 4.8, run `Build.cmd` here.
It writes `CompassGain.exe` beside the repository/bundle README. The portable
release also includes the previously compiled unsigned native executable in
this folder; you do not need to build it to try it. If the OS does not trust
the binary, use the offline browser edition or inspect and build the source.
Run `Build.cmd test` to build and run the engine checks locally. Relative
foreground raw input in this native app is not the browser's movement API.

Native settings and profiles live in `%LOCALAPPDATA%\CompassGain\profile.json`.
Portable JSON is interoperable only as documented: the browser can try the
shape of a native file but needs its own calibration to measure a browser
input path. Native v0.1 does not claim support for browser input profiles.
