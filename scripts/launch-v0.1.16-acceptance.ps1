param([Parameter(Mandatory=$true)][string]$PackageDirectory,[Parameter(Mandatory=$true)][string]$WorkspaceRoot,[ValidateSet('new','intermediate','longterm','grandfathered','estimates','pause')][string]$Scenario='new',[switch]$Launch)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$taskRoot=(Resolve-Path -LiteralPath $WorkspaceRoot).Path
Set-Location -LiteralPath $taskRoot
$package=(Resolve-Path -LiteralPath $PackageDirectory).Path
$target=(Resolve-Path -LiteralPath 'src-tauri/target').Path+[IO.Path]::DirectorySeparatorChar
if (!$package.StartsWith($target,[StringComparison]::OrdinalIgnoreCase)) { throw 'Acceptance package must be inside the isolated output directory.' }
$record=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $package 'artifact.json') | ConvertFrom-Json
if ($record.identifier -cne 'com.jeqqi.desktop.dev' -or $record.version -cne '0.1.16' -or !$record.productionFrontend -or $record.activityLockAuthorized) { throw 'Unexpected native acceptance package.' }
if ((Get-FileHash -LiteralPath $record.path).Hash -cne $record.sha256) { throw 'Acceptance executable differs from its reviewed hash.' }
foreach ($name in @('WEBVIEW2_USER_DATA_FOLDER','WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS','TAURI_CONFIG','JEQQI_DEV_WALLET','JEQQI_ACCEPTANCE_LABEL')) {
    if (Test-Path -LiteralPath "Env:$name") { throw "Use a fresh terminal without $name overrides." }
}
$node=Join-Path $taskRoot 'src-tauri/target/cloud-node/node-v24.22.1-win-x64/node.exe'
$operation=@{True='prepare';False='verify'}[$Launch.ToString()]
& $node --experimental-transform-types (Join-Path $package 'source/scripts/prepare-acceptance-session.mts') $package $Scenario $operation
if ($LASTEXITCODE -ne 0) { throw 'Acceptance profile verification failed. Nothing will be launched.' }
if (!$Launch) { Write-Output 'Acceptance verification passed. No application was launched.'; exit 0 }
$label=$record.profilePrefix+'-'+$Scenario
Write-Output 'Opening only the disposable synthetic acceptance profile. Real activity locks remain disabled.'
& $record.path '--jeqqi-qual-profile' $label
if ($LASTEXITCODE -ne 0) { throw "Acceptance process exited with code $LASTEXITCODE." }
