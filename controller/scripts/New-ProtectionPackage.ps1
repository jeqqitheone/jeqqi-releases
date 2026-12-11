param(
 [Parameter(Mandatory=$true)][string]$ArtifactDirectory,
 [Parameter(Mandatory=$true)][string]$DevExecutable,
 [Parameter(Mandatory=$true)][string]$ColdTurkeyExecutable,
 [Parameter(Mandatory=$true)][string]$ClientSid,
 [Parameter(Mandatory=$true)][string]$RecoverySid,
 [Parameter(Mandatory=$true)][string]$ServiceSid,
 [Parameter(Mandatory=$true)][string]$RecoveryPublicKey,
 [Parameter(Mandatory=$true)][string]$RecoveryThumbprint,
 [Parameter(Mandatory=$true)][string]$OutputDirectory,
 [string]$BlockName='J.E.Q.Q.I. Work Restrictions',
 [string]$QualificationBlockName='JEQQI Qualification Disposable',
 [string]$AccessPolicyPath=''
)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
foreach($path in @($ArtifactDirectory,$DevExecutable,$ColdTurkeyExecutable,$OutputDirectory)){Assert-LocalPath $path}
foreach($sid in @($ClientSid,$RecoverySid,$ServiceSid)){Assert-Sid $sid}
if ((Test-Path -LiteralPath $OutputDirectory) -or $ServiceSid -notlike 'S-1-5-80-*' -or $ClientSid -eq $RecoverySid) { throw 'Use a new package directory and separately enrolled Windows identities.' }
if ((Get-Item -LiteralPath $DevExecutable).VersionInfo.ProductName -ne 'J.E.Q.Q.I. Dev') { throw 'Only an isolated Dev client may be packaged in this development phase.' }
if ([IO.Path]::GetFileName($ColdTurkeyExecutable) -ne 'Cold Turkey Blocker.exe' -or $BlockName.Length -lt 1 -or $BlockName.Length -gt 120 -or $BlockName -match '(^-|["\\\x00-\x1f])' -or $BlockName.Trim() -ne $BlockName) { throw 'Invalid designated CLI or block name.' }
$publicBytes=[Convert]::FromBase64String($RecoveryPublicKey)
if ($publicBytes.Length -lt 400 -or $RecoveryThumbprint -notmatch '^[a-fA-F0-9]{40}$') { throw 'Provide the public RSA recovery key and certificate thumbprint only.' }
$installRoot=Join-Path $env:ProgramFiles 'JEQQI Work Protection'; $dataRoot=Join-Path $env:ProgramData 'JEQQI Work Protection'
$image={param($source,$target) [ordered]@{path=$target;sha256=(Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant()}}
$controller=Join-Path $ArtifactDirectory 'jeqqi-work-protection.exe';$recovery=Join-Path $ArtifactDirectory 'jeqqi-work-protection-recovery.exe'
$config=[ordered]@{version=1;serviceName='JEQQIWorkProtection';serviceSid=$ServiceSid;installRoot=$installRoot;dataRoot=$dataRoot;controller=(& $image $controller (Join-Path $installRoot 'jeqqi-work-protection.exe'));client=[ordered]@{image=(& $image $DevExecutable (Join-Path $installRoot 'jeqqi-protected-dev-client.exe'));sid=$ClientSid};recovery=[ordered]@{image=(& $image $recovery (Join-Path $installRoot 'jeqqi-work-protection-recovery.exe'));sid=$RecoverySid};cli=(& $image $ColdTurkeyExecutable $ColdTurkeyExecutable);blockName=$BlockName;recoveryPublicKey=$RecoveryPublicKey;recoveryThumbprint=$RecoveryThumbprint;backend='mock';qualificationBlock=$QualificationBlockName}
if ($AccessPolicyPath) { Assert-LocalPath $AccessPolicyPath; $config.accessPolicy=Get-Content -LiteralPath $AccessPolicyPath -Raw -Encoding UTF8 | ConvertFrom-Json }
New-Item -ItemType Directory -Path $OutputDirectory | Out-Null
Copy-Item -LiteralPath $controller -Destination (Join-Path $OutputDirectory 'jeqqi-work-protection.exe')
Copy-Item -LiteralPath $recovery -Destination (Join-Path $OutputDirectory 'jeqqi-work-protection-recovery.exe')
Copy-Item -LiteralPath $DevExecutable -Destination (Join-Path $OutputDirectory 'jeqqi-protected-dev-client.exe')
Write-JsonNew (Join-Path $OutputDirectory 'enrollment.json') $config
Write-JsonNew (Join-Path $OutputDirectory 'public.json') ([ordered]@{version=1;useService=$false;installRoot=$installRoot;controller=$config.controller;serviceSid=$ServiceSid;recoverySid=$RecoverySid})
$fingerprint=& (Join-Path $OutputDirectory 'jeqqi-work-protection.exe') --validate-enrollment (Join-Path $OutputDirectory 'enrollment.json')
if($LASTEXITCODE -ne 0 -or $fingerprint -notmatch '^[0-9a-f]{64}$'){throw 'The typed native enrollment and recovery-key validation failed. The candidate is not installable.'}
$files=@(foreach($name in @('jeqqi-work-protection.exe','jeqqi-work-protection-recovery.exe','jeqqi-protected-dev-client.exe','enrollment.json','public.json')){[ordered]@{name=$name;sha256=(Get-FileHash -LiteralPath (Join-Path $OutputDirectory $name) -Algorithm SHA256).Hash.ToLowerInvariant()}})
$manifest=[ordered]@{version=1;files=$files};Write-JsonNew (Join-Path $OutputDirectory 'package.json') $manifest
$plan=New-ServiceInstallPlan ([pscustomobject]$config) $OutputDirectory ([pscustomobject]$manifest)
Write-JsonNew (Join-Path $OutputDirectory 'install-plan.json') $plan
[ordered]@{PackageDirectory=$OutputDirectory;PlanSha256=(Get-ObjectHash $plan);ServiceInstalled=$false;PasswordsGenerated=$false} | ConvertTo-Json
