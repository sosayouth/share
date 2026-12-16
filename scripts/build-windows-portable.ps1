$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'
$target = Join-Path $dist 'windows-portable'
$tmp = Join-Path $env:RUNNER_TEMP 'share-node-22.24.0'
$zip = Join-Path $tmp 'node.zip'
$nodeZipSha = '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366'
$nodeExeSha = 'f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825'
if (Test-Path $target) { Remove-Item -Recurse -Force $target }
if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
New-Item -ItemType Directory -Path $tmp,$target,(Join-Path $target 'runtime') | Out-Null
Invoke-WebRequest -Uri 'https://nodejs.org/dist/v22.24.0/node-v22.24.0-win-x64.zip' -OutFile $zip
if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $nodeZipSha) { throw 'Official Node archive SHA256 mismatch' }
Expand-Archive -LiteralPath $zip -DestinationPath $tmp
$source = Join-Path $tmp 'node-v22.24.0-win-x64'
if ((Get-FileHash -LiteralPath (Join-Path $source 'node.exe') -Algorithm SHA256).Hash -ne $nodeExeSha) { throw 'Official Node executable SHA256 mismatch' }
Copy-Item (Join-Path $source 'node.exe') (Join-Path $target 'runtime/node.exe')
Copy-Item (Join-Path $source 'LICENSE') (Join-Path $target 'runtime/LICENSE.txt')
Copy-Item (Join-Path $dist 'lan') (Join-Path $target 'app') -Recurse
Copy-Item (Join-Path $root 'launch/SHARE.cmd') $target
$csc = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if (!(Test-Path -LiteralPath $csc)) { throw 'Windows .NET Framework compiler unavailable' }
$exe = Join-Path $target 'SHARE.exe'
& $csc /nologo /target:exe /platform:x64 /optimize+ /codepage:65001 /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll "/out:$exe" (Join-Path $root 'launch/ShareLauncher.cs')
if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $exe)) { throw 'SHARE.exe compilation failed' }
Write-Host 'SHARE_EXE_BUILD_PASS'

Copy-Item (Join-Path $root 'launch/PORTABLE_README.txt') $target
Copy-Item (Join-Path $root 'launch/START_LAN.cmd') $target
Copy-Item (Join-Path $root 'launch/LAN_PROFILE.example.json') $target
foreach ($f in @('portable-start.mjs','network-setup.mjs')) { Copy-Item (Join-Path $root ('launch/'+$f)) (Join-Path $target 'app') }
$manifestPath = Join-Path $target 'app/MANIFEST.json'
$m = Get-Content -Raw $manifestPath | ConvertFrom-Json
foreach ($f in @('portable-start.mjs','network-setup.mjs')) {
  $p = Join-Path $target ('app/'+$f)
  $m.files += @{path=$f;bytes=(Get-Item $p).Length;sha256=(Get-FileHash $p -Algorithm SHA256).Hash.ToLowerInvariant()}
}
$m | ConvertTo-Json -Depth 8 | Set-Content -Encoding utf8NoBOM $manifestPath
Write-Host 'SHARE_PORTABLE_BUILD_PASS node=22.24.0 win-x64 official-sha256=matched'
