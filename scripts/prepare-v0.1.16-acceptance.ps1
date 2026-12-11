$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$taskRoot=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
$version='0.1.16'
$stamp=[DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ')
$prefix='acceptance-'+$stamp
$output=Join-Path $taskRoot ('src-tauri/target/v0.1.16-native-acceptance-'+$stamp)
if (Test-Path -LiteralPath $output) { throw 'Acceptance output already exists.' }
foreach ($name in @('TAURI_CONFIG','TAURI_SIGNING_PRIVATE_KEY','TAURI_SIGNING_PRIVATE_KEY_PATH','TAURI_SIGNING_PRIVATE_KEY_PASSWORD','JEQQI_ACCEPTANCE_LABEL')) { if (Test-Path -LiteralPath "Env:$name") { throw "Use a clean build shell without $name overrides." } }
. (Join-Path $PSScriptRoot 'release-sources.ps1')
$sources=Get-ReleaseSources
New-Item -ItemType Directory -Path $output | Out-Null
$config=Get-Content -Raw -Encoding UTF8 -LiteralPath 'src-tauri/tauri.dev.conf.json' | ConvertFrom-Json
$config.productName='J.E.Q.Q.I. Native Acceptance'
$config.mainBinaryName='jeqqi-native-acceptance-'+$stamp
$config.app.windows[0].title='J.E.Q.Q.I. 0.1.16 Native Acceptance - Synthetic Profile'
$configuration=Join-Path $output 'acceptance-config.json'
$config | ConvertTo-Json -Depth 12 | Set-Content -Encoding UTF8 -LiteralPath $configuration
$names=@('PATH','CARGO_TARGET_DIR','CARGO_NET_OFFLINE','CARGO_BUILD_JOBS','JEQQI_DEV_WALLET','JEQQI_ACCEPTANCE_LABEL')
$previous=@{}
foreach ($name in $names) { $previous[$name]=[Environment]::GetEnvironmentVariable($name,'Process') }
try {
    $env:PATH=(Join-Path $taskRoot 'src-tauri/target/cloud-node/node-v24.22.1-win-x64')+';'+$env:PATH
    $env:CARGO_TARGET_DIR=Join-Path $taskRoot 'src-tauri/target/isolated-dev'
    $env:CARGO_NET_OFFLINE='true'
    $env:CARGO_BUILD_JOBS='1'
    $env:JEQQI_DEV_WALLET='0'
    $env:JEQQI_ACCEPTANCE_LABEL=$prefix
    & cargo tauri build --no-bundle --config $configuration -- --locked -j 1
    if ($LASTEXITCODE -ne 0) { throw 'Acceptance build failed.' }
    $binary=Join-Path $output ($config.mainBinaryName+'.exe')
    Copy-Item -LiteralPath (Join-Path $env:CARGO_TARGET_DIR ('release/'+$config.mainBinaryName+'.exe')) -Destination $binary
    if ((Get-Item -LiteralPath $binary).VersionInfo.ProductVersion -cne $version) { throw 'Acceptance executable version mismatch.' }
    $after=Get-ReleaseSources
    if (($sources | ConvertTo-Json -Compress) -cne ($after | ConvertTo-Json -Compress)) { throw 'Acceptance source changed during compilation.' }
    foreach ($row in $sources) { $to=Join-Path (Join-Path $output 'source') $row.path; New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to) | Out-Null; Copy-Item -LiteralPath $row.path -Destination $to; if ((Get-FileHash -LiteralPath $to).Hash -cne $row.sha256) { throw 'Acceptance source-copy verification failed.' } }
    $sources | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $output 'source-hashes.json')
    & node --experimental-transform-types scripts/prepare-acceptance-fixtures.mts (Join-Path $output 'fixtures')
    if ($LASTEXITCODE -ne 0) { throw 'Synthetic fixture validation failed.' }
    [ordered]@{version=$version;identifier='com.jeqqi.desktop.dev';path=$binary;sha256=(Get-FileHash -LiteralPath $binary).Hash;productionFrontend=$true;profilePrefix=$prefix;workspaceRoot=$taskRoot;sourceManifestSha256=(Get-FileHash -LiteralPath (Join-Path $output 'source-hashes.json')).Hash;activityLockAuthorized=$false;mandatoryProfile=$true;nativeLaunched=$false;signed=$false;createdUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $output 'artifact.json')
    $receiptHash=(Get-FileHash -LiteralPath (Join-Path $output 'artifact.json')).Hash
    $wrapper=@'
param([ValidateSet('new','intermediate','longterm','grandfathered','estimates','pause')][string]$Scenario='new',[switch]$Launch)
$ErrorActionPreference='Stop'
$receipt=Join-Path $PSScriptRoot 'artifact.json'
if ((Get-FileHash -LiteralPath $receipt).Hash -cne '__RECEIPT__') { throw 'Acceptance receipt changed.' }
$record=Get-Content -Raw -Encoding UTF8 -LiteralPath $receipt | ConvertFrom-Json
$manifest=Join-Path $PSScriptRoot 'source-hashes.json'
if ((Get-FileHash -LiteralPath $manifest).Hash -cne $record.sourceManifestSha256) { throw 'Acceptance manifest changed.' }
foreach ($row in (Get-Content -Raw -Encoding UTF8 -LiteralPath $manifest | ConvertFrom-Json)) { if ((Get-FileHash -LiteralPath (Join-Path (Join-Path $PSScriptRoot 'source') $row.path)).Hash -cne $row.sha256) { throw 'Acceptance source snapshot changed.' } }
& (Join-Path $PSScriptRoot 'source/scripts/launch-v0.1.16-acceptance.ps1') -PackageDirectory $PSScriptRoot -WorkspaceRoot $record.workspaceRoot -Scenario $Scenario -Launch:$Launch
'@
    $wrapper.Replace('__RECEIPT__',$receiptHash) | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $output 'launch-native-acceptance.ps1')
    $output | Set-Content -Encoding UTF8 -LiteralPath 'src-tauri/target/v0.1.16-preparation/acceptance-path.txt'
    Write-Output "Isolated native acceptance package prepared without launch: $output"
} finally { foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') } }
