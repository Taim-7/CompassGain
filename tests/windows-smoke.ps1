param([Parameter(Mandatory=$true)][string]$Exe,[Parameter(Mandatory=$true)][string]$Output)
$ErrorActionPreference = 'Stop'
$Exe = (Resolve-Path -LiteralPath $Exe).Path
$Output = [System.IO.Path]::GetFullPath($Output)
New-Item -ItemType Directory -Force -Path $Output | Out-Null
function Run-Smoke([string]$Arguments) {
 $p = Start-Process -FilePath $Exe -ArgumentList $Arguments -PassThru
 if (-not $p.WaitForExit(45000)) { $p.Kill(); throw "Smoke timed out: $Arguments" }
 if ($p.ExitCode -ne 0) { throw "Smoke returned $($p.ExitCode): $Arguments" }
}
$models = Join-Path $Output 'model.txt'
Run-Smoke ('--self-test "' + $models + '"')
if ((Get-Content -LiteralPath $models -First 1) -ne 'PASS') { throw 'Embedded model check failed' }
Run-Smoke ('--gui-smoke "' + $Output + '"')
if (!(Test-Path -LiteralPath (Join-Path $Output 'gui-pass.txt'))) { throw 'GUI smoke did not finish' }
foreach ($Name in '01-baseline.png','02-measure.png','03-adjustment.png') {
 $f = Get-Item -LiteralPath (Join-Path $Output $Name)
 if ($f.Length -lt 12000) { throw "Rendered image appears empty: $Name" }
}
Get-FileHash -LiteralPath $Exe -Algorithm SHA256 | Format-List
