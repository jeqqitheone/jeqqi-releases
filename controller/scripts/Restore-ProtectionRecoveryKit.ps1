param([Parameter(Mandatory=$true)][string]$KitDirectory,[Parameter(Mandatory=$true)][string]$ExpectedManifestSha256,[switch]$Apply,[string]$ApprovedPlanSha256)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
Assert-LocalPath $KitDirectory
$manifestPath=Join-Path $KitDirectory 'kit.json'
if((Get-FileHash -LiteralPath $manifestPath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $ExpectedManifestSha256){throw 'Independent kit manifest hash mismatch.'}
$manifest=Get-Content -LiteralPath $manifestPath -Raw|ConvertFrom-Json
if($manifest.version -ne 1 -or $manifest.files.Count -ne 4 -or $manifest.containsPlaintextPassword){throw 'Invalid independent recovery kit.'}
foreach($file in $manifest.files){if($file.name -notin @('enrollment.json','vault.recovery.json','jeqqi-work-protection-recovery.exe','recovery.pfx')){throw 'Unexpected recovery filename.'};if((Get-FileHash -LiteralPath (Join-Path $KitDirectory $file.name) -Algorithm SHA256).Hash.ToLowerInvariant() -ne $file.sha256){throw 'Recovery kit payload hash mismatch.'}}
$config=Get-Content -LiteralPath (Join-Path $KitDirectory 'enrollment.json') -Raw|ConvertFrom-Json
$install=Join-Path $env:ProgramFiles 'JEQQI Work Protection';$data=Join-Path $env:ProgramData 'JEQQI Work Protection'
if($config.installRoot -ne $install -or $config.dataRoot -ne $data -or $config.recovery.sid -ne $manifest.recoverySid){throw 'Recovery kit target or role mismatch.'}
$vaultEntry=@($manifest.files|Where-Object name -eq 'vault.recovery.json');if($vaultEntry.Count -ne 1){throw 'Recovery ciphertext entry is not unique.'}
$configEntry=@($manifest.files|Where-Object name -eq 'enrollment.json');if($configEntry.Count -ne 1){throw 'Recovery enrollment entry is not unique.'}
$targetConfig=Join-Path $install ('offline-enrollment-'+$configEntry[0].sha256+'.json')
$targetVault=Join-Path $data ('offline-vault-'+$vaultEntry[0].sha256+'.json')
$plan=[ordered]@{Version=1;Operation='Restore recovery tooling and encrypted evidence only';ManifestSha256=$ExpectedManifestSha256;InstallRoot=$install;DataRoot=$data;Enrollment=$targetConfig;Vault=$targetVault;StartsService=$false;ExecutesVendorCommands=$false;OverwritesFiles=$false}
if(-not $Apply){[ordered]@{Plan=$plan;PlanSha256=(Get-ObjectHash $plan);Executed=$false}|ConvertTo-Json -Depth 12;return}
Assert-RecoveryAdministrator $config.recovery.sid
if((Get-ObjectHash $plan) -ne $ApprovedPlanSha256){throw 'Recovery restoration plan mismatch.'}
foreach($root in @($install,$data)){Assert-LocalPath $root;if(-not(Test-Path -LiteralPath $root)){New-Item -ItemType Directory -Path $root|Out-Null};Set-ProtectionAcl $root $config.recovery.sid $config.serviceSid $config.client.sid ($root -eq $data)}
$copies=@(@('enrollment.json',$targetConfig),@('vault.recovery.json',$targetVault),@('jeqqi-work-protection-recovery.exe',(Join-Path $install 'jeqqi-work-protection-recovery.exe')))
foreach($copy in $copies){$source=Join-Path $KitDirectory $copy[0];$target=$copy[1];Assert-LocalPath $target;if(Test-Path -LiteralPath $target){if((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash){throw 'An existing file differs. Preserve it for explicit owner review; no overwrite was performed.'}}else{Copy-Item -LiteralPath $source -Destination $target};if((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash){throw 'Restored recovery copy failed verification.'}}
[ordered]@{RecoveryEnrollment=$targetConfig;RecoveryVault=$targetVault;EncryptedPfx=(Join-Path $KitDirectory 'recovery.pfx');ServiceStarted=$false;VendorCommandsSent=$false;ExistingAccountingModified=$false}|ConvertTo-Json
