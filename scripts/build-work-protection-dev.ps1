param()
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$nodeDirectory = Join-Path $taskRoot 'src-tauri\target\cloud-node\node-v24.22.1-win-x64'
$devConfig = Get-Content -LiteralPath (Join-Path $taskRoot 'src-tauri\tauri.dev.conf.json') -Raw | ConvertFrom-Json
if ($devConfig.identifier -ne 'com.jeqqi.desktop.dev' -or $devConfig.bundle.createUpdaterArtifacts -ne $false) { throw 'Isolated Dev identity or unsigned-build boundary failed.' }
if (-not (Test-Path -LiteralPath (Join-Path $nodeDirectory 'node.exe'))) { throw 'The established local Node 24 runtime is unavailable.' }
$previousPath = $env:PATH
$previousTarget = $env:CARGO_TARGET_DIR
$previousJobs = $env:CARGO_BUILD_JOBS
$previousOffline = $env:CARGO_NET_OFFLINE
$previousWallet = $env:JEQQI_DEV_WALLET
$previousTauriConfig = $env:TAURI_CONFIG
function Get-ProtectionSources {
    $paths=@(& rg --files src/frontend src/shared src-tauri/src controller) + @('src-tauri/Cargo.toml','src-tauri/Cargo.lock','src-tauri/tauri.conf.json','src-tauri/tauri.dev.conf.json','src-tauri/build.rs','src-tauri/capabilities/default.json','package.json','package-lock.json','vite.config.mts',$PSCommandPath,'docs/cold-turkey-selective-activation.md')
    @($paths | Sort-Object -Unique | ForEach-Object { [ordered]@{path=$_;sha256=(Get-FileHash -LiteralPath $_).Hash} })
}
Push-Location $taskRoot
try {
    $sources=Get-ProtectionSources
    $stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
    $output = Join-Path $taskRoot ('src-tauri\target\work-protection-artifacts-' + $stamp)
    New-Item -ItemType Directory -Path $output | Out-Null
    $devConfig.mainBinaryName='jeqqi-dev-work-protection-'+$stamp
    $configPath=Join-Path $output 'dev-build-config.json'
    $devConfig | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $configPath -Encoding UTF8
    $env:PATH = $nodeDirectory + ';' + $env:PATH
    $env:CARGO_TARGET_DIR = Join-Path $taskRoot 'src-tauri\target\isolated-dev'
    $env:CARGO_BUILD_JOBS = '1'
    $env:CARGO_NET_OFFLINE = 'true'
    $env:JEQQI_DEV_WALLET = '1'
    $env:TAURI_CONFIG = $null
    & cargo tauri build --no-bundle --config $configPath -- --locked -j 1
    if ($LASTEXITCODE -ne 0) { throw 'Isolated Dev build failed.' }
    & cargo build --manifest-path controller/Cargo.toml --release --locked --no-default-features -j 1 --bins
    if ($LASTEXITCODE -ne 0) { throw 'Protected controller artifact build failed.' }
    $files = @(
        @{ Source = ($devConfig.mainBinaryName+'.exe'); Target = ($devConfig.mainBinaryName+'.exe') },
        @{ Source = 'jeqqi-work-protection.exe'; Target = 'jeqqi-work-protection.exe' },
        @{ Source = 'jeqqi-work-protection-recovery.exe'; Target = 'jeqqi-work-protection-recovery.exe' }
    )
    $manifest = foreach ($file in $files) {
        $source = Join-Path $env:CARGO_TARGET_DIR ('release\' + $file.Source)
        $destination = Join-Path $output $file.Target
        Copy-Item -LiteralPath $source -Destination $destination
        $sourceHash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
        $copyHash = (Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash
        if ($sourceHash -ne $copyHash) { throw 'Isolated artifact copy verification failed.' }
        [pscustomobject]@{ Path = $destination; SHA256 = $copyHash }
    }
    $manifest | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $output 'artifacts.json') -Encoding UTF8
    $toolsDirectory=Join-Path $output 'service-tools';New-Item -ItemType Directory -Path $toolsDirectory | Out-Null
    foreach($tool in Get-ChildItem -LiteralPath (Join-Path $taskRoot 'controller\scripts') -File){Copy-Item -LiteralPath $tool.FullName -Destination (Join-Path $toolsDirectory $tool.Name)}
    Copy-Item -LiteralPath (Join-Path $taskRoot 'docs\cold-turkey-selective-activation.md') -Destination (Join-Path $output 'OWNER-ACTIVATION.md')
    Copy-Item -LiteralPath (Join-Path $taskRoot 'controller/examples/access-policy.json') -Destination (Join-Path $output 'access-policy.example.json')
    @(Get-ChildItem -LiteralPath $toolsDirectory -File | ForEach-Object {[pscustomobject]@{Name=$_.Name;SHA256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash}}) | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $output 'service-tools.json') -Encoding UTF8
    $after=Get-ProtectionSources
    if (($sources | ConvertTo-Json -Depth 4 -Compress) -cne ($after | ConvertTo-Json -Depth 4 -Compress)) { throw 'Source changed during the build; the artifacts are not qualified.' }
    $sources | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $output 'source-hashes.json') -Encoding UTF8
    $output | Set-Content -LiteralPath (Join-Path $taskRoot 'src-tauri/target/work-protection-artifact-path.txt') -Encoding UTF8
    $manifest | ConvertTo-Json
} finally {
    $env:PATH = $previousPath
    $env:CARGO_TARGET_DIR = $previousTarget
    $env:CARGO_BUILD_JOBS = $previousJobs
    $env:CARGO_NET_OFFLINE = $previousOffline
    $env:JEQQI_DEV_WALLET = $previousWallet
    $env:TAURI_CONFIG = $previousTauriConfig
    Pop-Location
}
