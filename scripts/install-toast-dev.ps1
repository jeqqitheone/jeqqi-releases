param([Parameter(Mandatory=$true)][string]$Receipt)
$ErrorActionPreference = 'Stop'
$package = Get-Content -LiteralPath $Receipt -Raw | ConvertFrom-Json
$project = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$profileParent = [System.IO.Path]::GetFullPath((Join-Path $project 'src-tauri\target\qualification-profiles')) + '\'
$profile = [System.IO.Path]::GetFullPath($package.profile)
if ($package.identity -cne 'com.jeqqi.desktop.dev' -or $package.productName -cne 'J.E.Q.Q.I. Toast Dev' -or $package.binary -cne 'jeqqi-toast-dev' -or $package.version -cne '0.1.12') { throw 'Unexpected Dev package identity.' }
if (-not $profile.StartsWith($profileParent,[System.StringComparison]::OrdinalIgnoreCase)) { throw 'The Dev profile must stay inside the qualification directory.' }
$overlay = Get-Content -LiteralPath $package.config -Raw | ConvertFrom-Json
if ($overlay.app.appDirectoriesOverride -cne $package.profile -or $overlay.bundle.createUpdaterArtifacts -ne $false -or $overlay.bundle.windows.nsis.installMode -cne 'currentUser') { throw 'Dev profile or installer scope differs from the reviewed configuration.' }
$installer = Join-Path $project 'src-tauri\target\isolated-dev\release\bundle\nsis\J.E.Q.Q.I. Toast Dev_0.1.12_x64-setup.exe'
$payload = Join-Path $project 'src-tauri\target\isolated-dev\release\jeqqi-toast-dev.exe'
$source = Get-Content -LiteralPath (Join-Path $project 'src-tauri\target\isolated-dev\release\nsis\x64\installer.nsi') -Raw
foreach ($definition in @('!define PRODUCTNAME "J.E.Q.Q.I. Toast Dev"','!define BUNDLEID "com.jeqqi.desktop.dev"','!define INSTALLMODE "currentUser"','!define MAINBINARYNAME "jeqqi-toast-dev"')) { if (-not $source.Contains($definition)) { throw "Unexpected installer definition: $definition" } }
$installPath = Join-Path $env:LOCALAPPDATA 'J.E.Q.Q.I. Toast Dev'
$production = Join-Path $env:LOCALAPPDATA 'J.E.Q.Q.I\jeqqi.exe'
$productionShortcut = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\J.E.Q.Q.I..lnk'
$registration = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\J.E.Q.Q.I. Toast Dev'
if ((Test-Path -LiteralPath $installPath) -or (Test-Path -LiteralPath $registration)) { throw 'The isolated Dev install target already exists; review it before replacing anything.' }
$productionHash = (Get-FileHash -LiteralPath $production -Algorithm SHA256).Hash
$shortcutHash = (Get-FileHash -LiteralPath $productionShortcut -Algorithm SHA256).Hash
$installerHash = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash
$sourcePayloadHash = (Get-FileHash -LiteralPath $payload -Algorithm SHA256).Hash
$expectedPayload = [System.IO.File]::ReadAllBytes($payload)
$marker = '__TAURI_BUNDLE_TYPE_VAR_UNK'
$binaryText = [System.Text.Encoding]::ASCII.GetString($expectedPayload)
$markerAt = $binaryText.IndexOf($marker,[System.StringComparison]::Ordinal)
if ($markerAt -lt 0 -or $binaryText.LastIndexOf($marker,[System.StringComparison]::Ordinal) -ne $markerAt) { throw 'Expected exactly one Tauri bundle marker in the canonical payload.' }
# Tauri changes only this marker when embedding the NSIS payload, then restores the canonical executable.
[System.Array]::Copy([System.Text.Encoding]::ASCII.GetBytes('__TAURI_BUNDLE_TYPE_VAR_NSS'),0,$expectedPayload,$markerAt,$marker.Length)
$payloadHash = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash($expectedPayload)).Replace('-','')
$record = Join-Path $package.output 'installation.json'
if (Test-Path -LiteralPath $record) { throw 'An installation receipt already exists; it must not be overwritten.' }
@{installer=$installer;installerSha256=$installerHash;payloadSha256=$payloadHash;installPath=$installPath;profile=$profile;productionSha256=$productionHash;productionShortcutSha256=$shortcutHash;status='prepared'} | ConvertTo-Json | Set-Content -LiteralPath $record -Encoding UTF8
if ((Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash -cne $installerHash) { throw 'The installer changed after verification.' }
$process = Start-Process -FilePath $installer -ArgumentList @('/S',('/D=' + $installPath)) -Wait -PassThru -WindowStyle Hidden
$exitCode = $process.ExitCode
if ($exitCode -ne 0) { throw "The isolated Dev installer returned $exitCode. Production was not installed or updated." }
$installed = Join-Path $installPath 'jeqqi-toast-dev.exe'
if ((Get-FileHash -LiteralPath $installed -Algorithm SHA256).Hash -cne $payloadHash) { throw 'The installed Dev executable differs from the bundled payload.' }
if ((Get-FileHash -LiteralPath $production -Algorithm SHA256).Hash -cne $productionHash -or (Get-FileHash -LiteralPath $productionShortcut -Algorithm SHA256).Hash -cne $shortcutHash) { throw 'Production executable or shortcut changed; stop verification.' }
$entry = Get-ItemProperty -LiteralPath $registration
if ($entry.DisplayName -cne 'J.E.Q.Q.I. Toast Dev' -or $entry.DisplayVersion -cne '0.1.12') { throw 'Unexpected isolated Dev registration.' }
@{installer=$installer;installerSha256=$installerHash;payloadSha256=$payloadHash;installed=$installed;installPath=$installPath;profile=$profile;identity=$package.identity;productionSha256=$productionHash;productionShortcutSha256=$shortcutHash;exitCode=$exitCode;status='installed';launched=$false} | ConvertTo-Json | Set-Content -LiteralPath $record -Encoding UTF8
Write-Output (Get-Content -LiteralPath $record -Raw)
