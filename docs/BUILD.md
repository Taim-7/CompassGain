# Build and verify

Requires the official .NET 8 SDK. On Windows, from the source folder:

    dotnet run --project tests/ModelChecks.csproj
    dotnet publish src/CompassGain.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o portable
    powershell -NoProfile -File tests/windows-smoke.ps1 -Exe portable/CompassGain.exe -Output windows-qa

The Windows smoke launches the exact executable for embedded algorithm tests and a Windows Forms layout/paint run. It verifies rendered screens; it does not manufacture hardware mouse reports or prove calibration effectiveness. The model test can also run on Linux. The workflow template in tests/windows-qa.yml is not enabled as repository automation by this archive.

The one-file executable contains .NET 8 x64. Its runtime may extract bundled native components under the running user's temp folder. It is not an installer. The portable package includes runtime notices. The source package contains no Microsoft binaries or scene images.
