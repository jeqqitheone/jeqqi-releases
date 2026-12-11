param([Parameter(Mandatory=$true)][string]$EnrollmentPath,[Parameter(Mandatory=$true)][bool]$Enabled,[switch]$Apply,[string]$ApprovedPlanSha256)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
Assert-LocalPath $EnrollmentPath
$config=Get-Content -LiteralPath $EnrollmentPath -Raw|ConvertFrom-Json;$path=Join-Path $config.installRoot 'public.json'
$plan=[ordered]@{Version=1;PublicEnrollment=$path;OriginalSha256=(Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant();UseService=$Enabled;StartsService=$false;ProvisionsPassword=$false;ApprovesLiveBackend=$false}
if(-not $Apply){[ordered]@{Plan=$plan;PlanSha256=(Get-ObjectHash $plan);Executed=$false}|ConvertTo-Json -Depth 10;return}
Assert-RecoveryAdministrator $config.recovery.sid
if($config.installRoot -ne (Join-Path $env:ProgramFiles 'JEQQI Work Protection') -or (Get-ObjectHash $plan) -ne $ApprovedPlanSha256){throw 'Client-link path or plan mismatch.'}
Assert-LocalPath $path
$tool=Join-Path $config.installRoot 'jeqqi-work-protection-recovery.exe';$fingerprint=& $tool --fingerprint $EnrollmentPath
if($LASTEXITCODE -ne 0 -or $fingerprint -notmatch '^[0-9a-f]{64}$'){throw 'Protected enrollment verification failed.'}
$public=Get-Content -LiteralPath $path -Raw|ConvertFrom-Json;$public.useService=$Enabled
$stamp=(Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ');$pending=Join-Path $config.installRoot ('public-pending-'+$stamp+'.json');$backup=Join-Path $config.installRoot ('public-before-'+$stamp+'.json')
Write-JsonNew $pending $public
if(Test-Path -LiteralPath $backup){throw 'A client-link backup already exists.'}
[IO.File]::Replace($pending,$path,$backup)
[ordered]@{ClientLinkUpdated=$true;UseService=$Enabled;Backup=$backup;LiveActivationApproved=$false}|ConvertTo-Json
