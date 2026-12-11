param([Parameter(Mandatory=$true)][string]$RecoverySid,[Parameter(Mandatory=$true)][string]$PfxPath,[Parameter(Mandatory=$true)][string]$PublicOutput,[switch]$Apply,[string]$ApprovedPlanSha256)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
Assert-Sid $RecoverySid;Assert-LocalPath $PfxPath;Assert-LocalPath $PublicOutput
$plan=[ordered]@{Version=1;Kind='IndependentRecoveryKey';RecoverySid=$RecoverySid;PfxPath=$PfxPath;PublicOutput=$PublicOutput;Algorithm='RSA-3072-OAEP-SHA256';CreatesBlockPassword=$false;InstallsService=$false}
if (-not $Apply) { [ordered]@{Plan=$plan;PlanSha256=(Get-ObjectHash $plan);Executed=$false} | ConvertTo-Json -Depth 10; return }
Assert-RecoveryAdministrator $RecoverySid
if ((Get-ObjectHash $plan) -ne $ApprovedPlanSha256 -or (Test-Path -LiteralPath $PfxPath) -or (Test-Path -LiteralPath $PublicOutput) -or (Test-Path -LiteralPath ($PublicOutput+'.pending.json'))) { throw 'Plan mismatch or existing recovery files; nothing may be overwritten.' }
$password=Read-Host 'Enter a strong password for the encrypted offline recovery PFX (not the Cold Turkey password)' -AsSecureString
if($password.Length -lt 16){$password.Dispose();throw 'Use an independently retained PFX password of at least 16 characters.'}
$certificate=New-SelfSignedCertificate -Type Custom -Subject 'CN=JEQQI Work Protection Recovery' -KeyAlgorithm RSA -KeyLength 3072 -Provider 'Microsoft Software Key Storage Provider' -KeyExportPolicy ExportableEncrypted -KeyUsage KeyEncipherment -CertStoreLocation Cert:\LocalMachine\My
Write-JsonNew ($PublicOutput+'.pending.json') ([ordered]@{Version=1;RecoveryThumbprint=$certificate.Thumbprint;EncryptedPfx=$PfxPath;ServiceInstalled=$false;BlockPasswordCreated=$false})
Export-PfxCertificate -Cert $certificate -FilePath $PfxPath -Password $password -CryptoAlgorithmOption AES256_SHA256 -NoClobber | Out-Null
$key=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($certificate)
try {
    $keyName=$key.Key.UniqueName
    if ($keyName -match '[\\/]' -or -not $keyName) { throw 'Unexpected private-key container name.' }
    $keyPath=Join-Path (Join-Path $env:ProgramData 'Microsoft\Crypto\Keys') $keyName
    foreach($path in @($PfxPath,$keyPath)) {
        Assert-LocalPath $path
        $acl=[Security.AccessControl.FileSecurity]::new();$acl.SetAccessRuleProtection($true,$false);$acl.SetOwner([Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))
        foreach($sid in @('S-1-5-18',$RecoverySid)){[void]$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($sid),[Security.AccessControl.FileSystemRights]::FullControl,[Security.AccessControl.AccessControlType]::Allow))}
        Set-Acl -LiteralPath $path -AclObject $acl
    }
    $parameters=$key.ExportParameters($false);$memory=[IO.MemoryStream]::new();$writer=[IO.BinaryWriter]::new($memory)
    try {
        foreach($value in @([uint32]0x31415352,[uint32]3072,[uint32]$parameters.Exponent.Length,[uint32]$parameters.Modulus.Length,[uint32]0,[uint32]0)){$writer.Write($value)}
        $writer.Write($parameters.Exponent);$writer.Write($parameters.Modulus);$writer.Flush();$public=[Convert]::ToBase64String($memory.ToArray())
    } finally {$writer.Dispose();$memory.Dispose()}
    Write-JsonNew $PublicOutput ([ordered]@{Version=1;RecoverySid=$RecoverySid;RecoveryThumbprint=$certificate.Thumbprint;RecoveryPublicKey=$public;PfxSha256=(Get-FileHash -LiteralPath $PfxPath -Algorithm SHA256).Hash.ToLowerInvariant()})
    [ordered]@{PublicConfiguration=$PublicOutput;EncryptedOfflineBackup=$PfxPath;BlockPasswordCreated=$false;ServiceInstalled=$false} | ConvertTo-Json
} finally {$key.Dispose();$certificate.Dispose();$password.Dispose()}
