param([Parameter(Mandatory=$true)][string]$EnrollmentPath,[Parameter(Mandatory=$true)][string]$PfxPath,[Parameter(Mandatory=$true)][string]$Incident,[switch]$ExecuteDesignatedStop,[switch]$QualificationBlock,[string]$VaultPath)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
if (-not $ExecuteDesignatedStop) { [ordered]@{Operation='Offline designated-block recovery';RequiresDisabledStoppedController=$true;RequiresSeparateAdministrator=$true;ReturnsPassword=$false;Executed=$false} | ConvertTo-Json; return }
foreach($path in @($EnrollmentPath,$PfxPath)){Assert-LocalPath $path}
if ($Incident -notmatch '^[A-Za-z0-9-]{16,80}$') { throw 'Use one deliberate, unique recovery incident ID.' }
$config=Get-Content -LiteralPath $EnrollmentPath -Raw | ConvertFrom-Json;Assert-RecoveryAdministrator $config.recovery.sid
$tool=Join-Path $config.installRoot 'jeqqi-work-protection-recovery.exe'
$fingerprint=(& $tool --fingerprint $EnrollmentPath).Trim();if ($LASTEXITCODE -ne 0) { throw 'Protected enrollment verification failed.' }
$ciphertext=if($VaultPath){Assert-LocalPath $VaultPath;$VaultPath}else{Join-Path $config.dataRoot 'vault.recovery.json'}
$vault=Get-Content -LiteralPath $ciphertext -Raw | ConvertFrom-Json
if ($vault.enrollmentSha256 -ne $fingerprint) { throw 'Vault binding mismatch.' }
$password=Read-Host 'Enter the independent encrypted recovery PFX password locally' -AsSecureString
$certificate=[Security.Cryptography.X509Certificates.X509Certificate2]::new($PfxPath,$password,[Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
$key=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($certificate);$plain=$null
try {
 if ($certificate.Thumbprint -ne $config.recoveryThumbprint) { throw 'Recovery certificate does not match enrollment.' }
 $plain=$key.Decrypt([Convert]::FromBase64String($vault.escrow),[Security.Cryptography.RSAEncryptionPadding]::OaepSHA256)
 $operation=if($QualificationBlock){'--offline-probe-stop'}else{'--offline-stop'}
 $arguments=@($operation,$EnrollmentPath,$Incident)
 if($VaultPath){$arguments[0]=if($QualificationBlock){'--offline-kit-probe-stop'}else{'--offline-kit-stop'};$arguments+=,$VaultPath}
 $info=[Diagnostics.ProcessStartInfo]::new();$info.FileName=$tool;$info.Arguments=($arguments|ForEach-Object{ConvertTo-NativeArgument $_}) -join ' '
 $info.UseShellExecute=$false;$info.CreateNoWindow=$true;$info.RedirectStandardInput=$true;$info.RedirectStandardOutput=$true;$info.RedirectStandardError=$true
 $process=[Diagnostics.Process]::Start($info);$output=$process.StandardOutput.ReadToEndAsync();$errors=$process.StandardError.ReadToEndAsync()
 $process.StandardInput.BaseStream.Write($plain,0,$plain.Length);$process.StandardInput.BaseStream.Close()
 if (-not $process.WaitForExit(30000)) { throw 'Recovery outcome unknown. Do not repeat it automatically.' }
 $code=$process.ExitCode;$process.Dispose();[void]$output.GetAwaiter().GetResult();[void]$errors.GetAwaiter().GetResult()
 if ($code -ne 0) { throw 'Recovery failed or was refused. Keep the encrypted recovery files and inspect the protected audit.' }
 [ordered]@{DesignatedStopProcessExitCode=0;ExternalBlockState='Unverified';PasswordDisplayed=$false;Incident=$Incident} | ConvertTo-Json
} finally {if($plain){[Array]::Clear($plain,0,$plain.Length)};$key.Dispose();$certificate.Dispose();$password.Dispose()}
