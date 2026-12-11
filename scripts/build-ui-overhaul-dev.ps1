param([ValidatePattern('^[a-z][a-z0-9-]{0,40}$')][string]$Label='ui-overhaul')
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$taskRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
function Get-SourceInventory {
    $paths = @(& rg --files src/frontend src/shared src-tauri/src) + @('src-tauri/Cargo.toml','src-tauri/Cargo.lock','src-tauri/tauri.conf.json','src-tauri/tauri.dev.conf.json','src-tauri/build.rs','src-tauri/capabilities/default.json','package.json','package-lock.json','vite.config.mts',$PSCommandPath)
    @($paths | Sort-Object -Unique | ForEach-Object { [ordered]@{path=$_;sha256=(Get-FileHash -LiteralPath $_).Hash} })
}
$sources = Get-SourceInventory
$stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ')
$output = Join-Path $taskRoot ('src-tauri/target/' + $Label + '-artifacts-' + $stamp)
$config = Get-Content -Raw -Encoding UTF8 -LiteralPath 'src-tauri/tauri.dev.conf.json' | ConvertFrom-Json
if ($config.identifier -cne 'com.jeqqi.desktop.dev' -or $config.bundle.createUpdaterArtifacts -ne $false) { throw 'Isolated Dev configuration is required.' }
$config.mainBinaryName = 'jeqqi-dev-' + $Label + '-' + $stamp
New-Item -ItemType Directory -Path $output | Out-Null
$configPath = Join-Path $output 'dev-build-config.json'
$config | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $configPath -Encoding UTF8
$environmentNames = @('PATH','CARGO_TARGET_DIR','CARGO_BUILD_JOBS','CARGO_NET_OFFLINE','JEQQI_DEV_WALLET','TAURI_CONFIG')
$previous = @{}
foreach ($name in $environmentNames) { $previous[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
try {
    $env:PATH = (Join-Path $taskRoot 'src-tauri/target/cloud-node/node-v24.22.1-win-x64') + ';' + $env:PATH
    $env:CARGO_TARGET_DIR = Join-Path $taskRoot 'src-tauri/target/isolated-dev'
    $env:CARGO_BUILD_JOBS = '1'
    $env:CARGO_NET_OFFLINE = 'true'
    $env:JEQQI_DEV_WALLET = '1'
    $env:TAURI_CONFIG = $null
    & cargo tauri build --no-bundle --config $configPath -- --locked -j 1
    if ($LASTEXITCODE -ne 0) { throw 'Isolated UI development build failed.' }
    $source = Join-Path $env:CARGO_TARGET_DIR ('release/' + $config.mainBinaryName + '.exe')
    $destination = Join-Path $output ($config.mainBinaryName + '.exe')
    Copy-Item -LiteralPath $source -Destination $destination
    $hash = (Get-FileHash -LiteralPath $source).Hash
    if ($hash -cne (Get-FileHash -LiteralPath $destination).Hash) { throw 'Development artifact copy hash mismatch.' }
    $after = Get-SourceInventory
    if (($sources | ConvertTo-Json -Depth 4 -Compress) -cne ($after | ConvertTo-Json -Depth 4 -Compress)) { throw 'Source changed during the build; the artifact is not qualified.' }
    $sources | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $output 'source-hashes.json') -Encoding UTF8
    [ordered]@{path=$destination;sha256=$hash;bytes=(Get-Item -LiteralPath $destination).Length;identifier=$config.identifier;updaterArtifacts=$false;launched=$false;signed=$false;createdUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $output 'artifact.json') -Encoding UTF8
    $output | Set-Content -LiteralPath (Join-Path $taskRoot 'src-tauri/target/ui-overhaul-artifact-path.txt') -Encoding UTF8
    Write-Output "Isolated Dev executable built and hash-verified without launch: $destination"
} finally {
    foreach ($name in $environmentNames) { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') }
}
