param([Parameter(Mandatory=$true)][string]$EnrollmentPath,[Parameter(Mandatory=$true)][string]$PfxPath,[Parameter(Mandatory=$true)][string]$Destination,[switch]$Apply,[string]$ApprovedPlanSha256)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
foreach($path in @($EnrollmentPath,$PfxPath,$Destination)){Assert-LocalPath $path}
$config=Get-Content -LiteralPath $EnrollmentPath -Raw | ConvertFrom-Json
$sources=@([ordered]@{name='enrollment.json';path=$EnrollmentPath},[ordered]@{name='vault.recovery.json';path=(Join-Path $config.dataRoot 'vault.recovery.json')},[ordered]@{name='jeqqi-work-protection-recovery.exe';path=$config.recovery.image.path},[ordered]@{name='recovery.pfx';path=$PfxPath})
$files=@(foreach($source in $sources){[ordered]@{name=$source.name;path=$source.path;sha256=(Get-FileHash -LiteralPath $source.path -Algorithm SHA256).Hash.ToLowerInvariant()}})
$plan=[ordered]@{Version=1;Operation='Export encrypted independent recovery kit';Destination=$Destination;Files=$files;ContainsPlaintextPassword=$false;ExecutesVendorCommands=$false}
if(-not $Apply){[ordered]@{Plan=$plan;PlanSha256=(Get-ObjectHash $plan);Executed=$false}|ConvertTo-Json -Depth 12;return}
Assert-RecoveryAdministrator $config.recovery.sid
if((Get-ObjectHash $plan) -ne $ApprovedPlanSha256 -or (Test-Path -LiteralPath $Destination)){throw 'Recovery kit plan mismatch or existing destination.'}
$fullDestination=[IO.Path]::GetFullPath($Destination)
if($fullDestination.StartsWith([IO.Path]::GetFullPath($config.installRoot),[StringComparison]::OrdinalIgnoreCase) -or $fullDestination.StartsWith([IO.Path]::GetFullPath($config.dataRoot),[StringComparison]::OrdinalIgnoreCase)){throw 'Use a separate, administrator-controlled recovery location.'}
New-Item -ItemType Directory -Path $Destination|Out-Null
Set-ProtectionAcl $Destination $config.recovery.sid $config.recovery.sid $config.recovery.sid $true
foreach($file in $files){$target=Join-Path $Destination $file.name;Copy-Item -LiteralPath $file.path -Destination $target;if((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -ne $file.sha256){throw 'Recovery kit copy verification failed; do not activate.'}}
Write-JsonNew (Join-Path $Destination 'kit.json') ([ordered]@{version=1;files=$files;recoverySid=$config.recovery.sid;containsPlaintextPassword=$false})
[ordered]@{VerifiedEncryptedKit=$Destination;ManifestSha256=(Get-FileHash -LiteralPath (Join-Path $Destination 'kit.json') -Algorithm SHA256).Hash.ToLowerInvariant();VendorCommandsSent=$false}|ConvertTo-Json
