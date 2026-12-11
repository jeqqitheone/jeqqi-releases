param([Parameter(Mandatory=$true)][string]$CandidateDirectory,[switch]$ApproveSigning,[switch]$VerifyOnly)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$taskRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
$candidate = (Resolve-Path -LiteralPath $CandidateDirectory).Path
$outputRoot = (Resolve-Path -LiteralPath 'src-tauri/target').Path + [IO.Path]::DirectorySeparatorChar
if (!$candidate.StartsWith($outputRoot,[StringComparison]::OrdinalIgnoreCase)) { throw 'Candidate must be inside the isolated build-output directory.' }
if (Test-Path -LiteralPath (Join-Path $candidate 'superseded.json')) { throw 'This candidate is superseded. Use the current reviewed release candidate.' }
if ($ApproveSigning -eq $VerifyOnly) { throw 'Select either explicit signing approval or verification only.' }
$record = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $candidate 'candidate.json') | ConvertFrom-Json
if ($record.version -cne '0.1.16' -or $record.identifier -cne 'com.jeqqi.desktop' -or !$record.unsigned -or $record.signingKeyAccessed -or $record.installed) { throw 'Unexpected unsigned candidate receipt.' }
$manifest = Join-Path $candidate 'source-hashes.json'
if ((Get-FileHash -LiteralPath $manifest).Hash -cne $record.sourceManifestSha256) { throw 'Source manifest differs from the prepared candidate.' }
foreach ($source in (Get-Content -Raw -Encoding UTF8 -LiteralPath $manifest | ConvertFrom-Json)) {
    $file = Join-Path (Join-Path $candidate 'source') $source.path
    if ((Get-FileHash -LiteralPath $file).Hash -cne $source.sha256) { throw "Candidate source snapshot changed: $($source.path)" }
}
foreach ($file in $record.artifacts) {
    if ((Get-FileHash -LiteralPath $file.path).Hash -cne $file.sha256 -or (Get-Item -LiteralPath $file.path).Length -ne $file.bytes) { throw 'Candidate artifact changed.' }
}
$installer = Join-Path $candidate 'J.E.Q.Q.I._0.1.16_x64-setup.exe'
$signature = $installer + '.sig'
$configuration = Join-Path $candidate 'source/src-tauri/tauri.conf.json'
if ((Get-FileHash -LiteralPath $configuration).Hash -cne $record.configurationSha256) { throw 'Candidate configuration hash mismatch.' }
if ($ApproveSigning) {
    if (Test-Path -LiteralPath $signature) { throw 'A signature already exists. Verify it instead of overwriting it.' }
    foreach ($name in @('TAURI_SIGNING_PRIVATE_KEY','TAURI_SIGNING_PRIVATE_KEY_PATH','TAURI_SIGNING_PRIVATE_KEY_PASSWORD')) {
        if (Test-Path -LiteralPath "Env:$name") { throw "Use a fresh shell without $name overrides." }
    }
    $password = $null
    try {
        $password = Read-Host 'Updater signing-key password (private local input)' -AsSecureString
        $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = [Net.NetworkCredential]::new('', $password).Password
        & cargo tauri signer sign --private-key-path 'C:\Users\jabib\.tauri\jeqqi-updater.key' --app-version '0.1.16' $installer
        if ($LASTEXITCODE -ne 0) { throw 'Signing failed. Do not install this candidate.' }
    } finally {
        [Environment]::SetEnvironmentVariable('TAURI_SIGNING_PRIVATE_KEY_PASSWORD',$null,'Process')
        if ($null -ne $password) { $password.Dispose() }
    }
}
if (!(Test-Path -LiteralPath $signature -PathType Leaf)) { throw 'The candidate has not been signed. No installation is permitted.' }
$verification = & cargo run --quiet --offline --locked --manifest-path (Join-Path $candidate 'source/tools/verify-local-signature/Cargo.toml') --target-dir (Join-Path $taskRoot 'src-tauri/target/signature-verifier') -- $configuration $installer $signature '0.1.16'
if ($LASTEXITCODE -ne 0) { throw 'Updater signature, trusted version or filename verification failed.' }
$payload = & node --experimental-transform-types (Join-Path $candidate 'source/scripts/verify-local-payload.mts') $record.artifacts[1].path $record.artifacts[2].path
if ($LASTEXITCODE -ne 0) { throw 'Bundled executable verification failed.' }
[ordered]@{version='0.1.16';installer=$installer;installerSha256=(Get-FileHash -LiteralPath $installer).Hash;signatureSha256=(Get-FileHash -LiteralPath $signature).Hash;sourceManifestSha256=$record.sourceManifestSha256;signatureVerification=(($verification -join "`n") | ConvertFrom-Json);payloadComparison=(($payload -join "`n") | ConvertFrom-Json);installed=$false;verifiedUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $candidate 'signed-verification.json') -Encoding UTF8
Write-Output 'Signed updater artifact, trusted version and bundled executable verified. No installation or publication performed.'
