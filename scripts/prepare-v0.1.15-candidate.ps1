$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$taskRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
$version = '0.1.15'
$config = Get-Content -Raw -Encoding UTF8 -LiteralPath 'src-tauri/tauri.conf.json' | ConvertFrom-Json
if ($config.version -cne $version -or $config.identifier -cne 'com.jeqqi.desktop' -or $config.mainBinaryName -cne 'jeqqi' -or !$config.bundle.createUpdaterArtifacts -or !$config.plugins.updater.requireSignedVersion) { throw 'Unexpected production configuration.' }
foreach ($name in @('TAURI_CONFIG','TAURI_SIGNING_PRIVATE_KEY','TAURI_SIGNING_PRIVATE_KEY_PATH','TAURI_SIGNING_PRIVATE_KEY_PASSWORD')) {
    if (Test-Path -LiteralPath "Env:$name") { throw "Use a shell without $name overrides. No signing is permitted during preparation." }
}
function Get-CandidateSources {
    $paths = @(& rg --files src/frontend src/shared src-tauri/src controller scripts tools quals) + @('src-tauri/Cargo.toml','src-tauri/Cargo.lock','src-tauri/tauri.conf.json','src-tauri/build.rs','src-tauri/capabilities/default.json','package.json','package-lock.json','vite.config.mts','tsconfig.frontend.json','vitest.config.mts')
    if ($LASTEXITCODE -ne 0) { throw 'Could not inventory candidate sources.' }
    @($paths | Sort-Object -Unique | ForEach-Object { [ordered]@{path=$_;sha256=(Get-FileHash -LiteralPath $_).Hash} })
}
$sources = Get-CandidateSources
$stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ')
$output = Join-Path $taskRoot ('src-tauri/target/v0.1.15-candidate-' + $stamp)
if (Test-Path -LiteralPath $output) { throw 'Candidate output already exists.' }
New-Item -ItemType Directory -Path $output | Out-Null
$overlay = Join-Path $output 'unsigned-build-config.json'
'{"bundle":{"createUpdaterArtifacts":false}}' | Set-Content -LiteralPath $overlay -Encoding UTF8
$productionPath = Join-Path $env:LOCALAPPDATA 'J.E.Q.Q.I/jeqqi.exe'
$productionHash = (Get-FileHash -LiteralPath $productionPath).Hash
$productionVersion = (Get-Item -LiteralPath $productionPath).VersionInfo.ProductVersion
if ($productionVersion -cne '0.1.14') { throw 'Installed production is not the expected v0.1.14.' }
$names = @('PATH','CARGO_TARGET_DIR','CARGO_NET_OFFLINE','CARGO_BUILD_JOBS','JEQQI_DEV_WALLET')
$previous = @{}
foreach ($name in $names) { $previous[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
try {
    $env:PATH = (Join-Path $taskRoot 'src-tauri/target/cloud-node/node-v24.22.1-win-x64') + ';' + $env:PATH
    $env:CARGO_TARGET_DIR = Join-Path $taskRoot 'src-tauri/target/isolated-dev'
    $env:CARGO_NET_OFFLINE = 'true'
    $env:CARGO_BUILD_JOBS = '1'
    $env:JEQQI_DEV_WALLET = '0'
    & node --experimental-transform-types scripts/release-version.mts v0.1.15
    if ($LASTEXITCODE -ne 0) { throw 'Release version validation failed.' }
    $started = [DateTime]::UtcNow
    & cargo tauri build --ci --config $overlay -- --locked -j 1
    if ($LASTEXITCODE -ne 0) { throw 'Unsigned release candidate build failed.' }
    $installerName = 'J.E.Q.Q.I._0.1.15_x64-setup.exe'
    $installerSource = Join-Path $env:CARGO_TARGET_DIR ('release/bundle/nsis/' + $installerName)
    $binarySource = Join-Path $env:CARGO_TARGET_DIR 'release/jeqqi.exe'
    foreach ($source in @($installerSource,$binarySource)) {
        $file = Get-Item -LiteralPath $source
        if ($file.Length -le 0 -or $file.LastWriteTimeUtc -lt $started) { throw 'Missing, empty or stale candidate output.' }
        Copy-Item -LiteralPath $source -Destination $output
    }
    $installer = Join-Path $output $installerName
    $binary = Join-Path $output 'jeqqi.exe'
    if (Test-Path -LiteralPath ($installer + '.sig')) { throw 'Preparation must not create a signature.' }
    if ((Get-Item -LiteralPath $binary).VersionInfo.ProductVersion -cne $version) { throw 'Incorrect executable product version.' }
    $unpacked = Join-Path $output 'unpacked'
    & 'C:\Program Files\7-Zip\7z.exe' x $installer "-o$unpacked" '-y' '-r' 'jeqqi.exe' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'NSIS payload extraction failed.' }
    $payloads = @(Get-ChildItem -LiteralPath $unpacked -Filter jeqqi.exe -File -Recurse)
    if ($payloads.Count -ne 1) { throw 'Expected exactly one bundled executable.' }
    $comparison = & node --experimental-transform-types scripts/verify-local-payload.mts $binary $payloads[0].FullName
    if ($LASTEXITCODE -ne 0) { throw 'NSIS payload differs from the candidate executable.' }
    $payload = ($comparison -join "`n") | ConvertFrom-Json
    $after = Get-CandidateSources
    if (($sources | ConvertTo-Json -Compress) -cne ($after | ConvertTo-Json -Compress)) { throw 'Source changed during packaging.' }
    if ((Get-FileHash -LiteralPath $productionPath).Hash -cne $productionHash) { throw 'Installed production executable changed during preparation.' }
    foreach ($entry in $sources) {
        $destination = Join-Path (Join-Path $output 'source') $entry.path
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
        Copy-Item -LiteralPath $entry.path -Destination $destination
        if ((Get-FileHash -LiteralPath $destination).Hash -cne $entry.sha256) { throw 'Source snapshot hash mismatch.' }
    }
    $sources | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $output 'source-hashes.json') -Encoding UTF8
    $artifacts = @($installer,$binary,$payloads[0].FullName) | ForEach-Object { [ordered]@{path=$_;bytes=(Get-Item -LiteralPath $_).Length;sha256=(Get-FileHash -LiteralPath $_).Hash} }
    [ordered]@{version=$version;identifier=$config.identifier;sourceHead=(& git rev-parse HEAD);uncommittedSourceSnapshot=$true;sourceFiles=$sources.Count;sourceManifestSha256=(Get-FileHash -LiteralPath (Join-Path $output 'source-hashes.json')).Hash;configurationSha256=(Get-FileHash -LiteralPath 'src-tauri/tauri.conf.json').Hash;artifacts=$artifacts;payloadComparison=$payload;unsigned=$true;signingKeyAccessed=$false;nativeLaunched=$false;installed=$false;productionVersion=$productionVersion;productionExecutableUnchanged=$true;productionProfileOpened=$false;createdUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $output 'candidate.json') -Encoding UTF8
    $output | Set-Content -LiteralPath (Join-Path $taskRoot 'src-tauri/target/v0.1.15-preparation/candidate-path.txt') -Encoding UTF8
    Write-Output "Unsigned production candidate prepared without launch, signing or installation: $output"
} finally {
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') }
}
