@echo off
setlocal
cd /d "%~dp0"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (echo .NET Framework compiler not found. & exit /b 1)
if /i "%~1"=="test" goto test
"%CSC%" /nologo /codepage:65001 /optimize+ /platform:anycpu /target:winexe /out:"..\CompassGain.exe" /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Runtime.Serialization.dll /r:System.Xml.dll *.cs
exit /b %errorlevel%
:test
"%CSC%" /nologo /codepage:65001 /optimize+ /platform:anycpu /target:exe /out:"CompassGain-Checks.exe" /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Runtime.Serialization.dll /r:System.Xml.dll *.cs
if errorlevel 1 exit /b 1
CompassGain-Checks.exe --self-test
exit /b %errorlevel%
