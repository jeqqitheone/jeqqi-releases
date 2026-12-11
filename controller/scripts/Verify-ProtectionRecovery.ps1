param([Parameter(Mandatory=$true)][string]$EnrollmentPath,[Parameter(Mandatory=$true)][string]$PfxPath,[Parameter(Mandatory=$true)][string]$OutputPath,[switch]$Verify)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
if (-not $Verify) { [ordered]@{Operation='Verify encrypted PFX against sealed vault';ExecutesVendorCommands=$false;WritesActivationApproval=$false;RequiresSeparateAdministrator=$true} | ConvertTo-Json; return }
foreach($path in @($EnrollmentPath,$PfxPath,$OutputPath)){Assert-LocalPath $path}
$config=Get-Content -LiteralPath $EnrollmentPath -Raw | ConvertFrom-Json;Assert-RecoveryAdministrator $config.recovery.sid
$tool=Join-Path $config.installRoot 'jeqqi-work-protection-recovery.exe'
$fingerprint=(& $tool --fingerprint $EnrollmentPath).Trim()
if ($LASTEXITCODE -ne 0 -or $fingerprint -notmatch '^[0-9a-f]{64}$') { throw 'Protected enrollment verification failed before recovery.' }
$vaultPath=Join-Path $config.dataRoot 'vault.recovery.json';$vault=Get-Content -LiteralPath $vaultPath -Raw | ConvertFrom-Json
if ($vault.enrollmentSha256 -ne $fingerprint -or (Test-Path -LiteralPath $OutputPath)) { throw 'Vault binding mismatch or existing proof output.' }
$password=Read-Host 'Enter the offline recovery PFX password locally' -AsSecureString
$certificate=[Security.Cryptography.X509Certificates.X509Certificate2]::new($PfxPath,$password,[Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
$key=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($certificate)
$plain=$null;$challengeBytes=$null
try {
 if ($certificate.Thumbprint -ne $config.recoveryThumbprint) { throw 'Recovery certificate does not match enrollment.' }
 $plain=$key.Decrypt([Convert]::FromBase64String($vault.escrow),[Security.Cryptography.RSAEncryptionPadding]::OaepSHA256)
 $prefix=[Text.Encoding]::UTF8.GetBytes("JEQQI-RECOVERY-v1`0");$challenge=[Text.Encoding]::UTF8.GetBytes($vault.challenge)
 $challengeBytes=[byte[]]::new($prefix.Length+$plain.Length+$challenge.Length);[Array]::Copy($prefix,0,$challengeBytes,0,$prefix.Length);[Array]::Copy($plain,0,$challengeBytes,$prefix.Length,$plain.Length);[Array]::Copy($challenge,0,$challengeBytes,$prefix.Length+$plain.Length,$challenge.Length)
 $response=Get-BytesHash $challengeBytes
 if ($response -ne $vault.response) { throw 'Independent escrow round-trip failed.' }
 Write-JsonNew $OutputPath ([ordered]@{version=1;enrollmentSha256=$fingerprint;vaultSha256=(Get-FileHash -LiteralPath $vaultPath -Algorithm SHA256).Hash.ToLowerInvariant();recoveryResponse=$response;ownerApproved=$false;sessionZeroQualified=$false;argumentExposureQualified=$false;offlineRecoveryQualified=$false;evidenceSha256=('0'*64)})
 [ordered]@{RecoveryVerified=$true;CandidateApproval=$OutputPath;ActivationEnabled=$false;VendorCommandsSent=$false} | ConvertTo-Json
} finally {if($plain){[Array]::Clear($plain,0,$plain.Length)};if($challengeBytes){[Array]::Clear($challengeBytes,0,$challengeBytes.Length)};$key.Dispose();$certificate.Dispose();$password.Dispose()}
