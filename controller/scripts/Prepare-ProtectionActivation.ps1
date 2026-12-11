param([Parameter(Mandatory=$true)][string]$EnrollmentPath,[switch]$Apply,[string]$ApprovedPlanSha256)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
Assert-LocalPath $EnrollmentPath
$config=Get-Content -LiteralPath $EnrollmentPath -Raw | ConvertFrom-Json
$plan=[ordered]@{Version=1;EnrollmentPath=$EnrollmentPath;SourceSha256=(Get-FileHash -LiteralPath $EnrollmentPath -Algorithm SHA256).Hash.ToLowerInvariant();Change='Prepare real backend enrollment while disabled';StartsService=$false;GeneratesPassword=$false;ApprovesActivation=$false}
if(-not $Apply){[ordered]@{Plan=$plan;PlanSha256=(Get-ObjectHash $plan);Executed=$false}|ConvertTo-Json -Depth 10;return}
Assert-RecoveryAdministrator $config.recovery.sid
$root=[IO.Path]::GetFullPath((Join-Path $env:ProgramFiles 'JEQQI Work Protection'))
if([IO.Path]::GetFullPath($EnrollmentPath) -ne (Join-Path $root 'enrollment.json') -or $config.installRoot -ne $root -or (Get-ObjectHash $plan) -ne $ApprovedPlanSha256 -or $config.backend -ne 'mock'){throw 'Activation preparation path, plan or source mode mismatch.'}
if((Test-Path -LiteralPath (Join-Path $config.dataRoot 'vault.json')) -or (Test-Path -LiteralPath (Join-Path $config.dataRoot 'vault.recovery.json')) -or (Test-Path -LiteralPath (Join-Path $root 'activation.json'))){throw 'Existing credential or approval found; this operation never replaces an enrolled secret.'}
$tool=Join-Path $root 'jeqqi-work-protection-recovery.exe'; & $tool --assert-disabled $EnrollmentPath
if($LASTEXITCODE -ne 0){throw 'The controller must be disabled and stopped before preparing enrollment.'}
$stamp=(Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ');$backup=Join-Path $root ('enrollment-before-real-'+$stamp+'.json')
$original=[IO.File]::ReadAllBytes($EnrollmentPath);$stream=[IO.File]::Open($backup,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
try{$stream.Write($original,0,$original.Length);$stream.Flush($true)}finally{$stream.Dispose()}
if((Get-FileHash -LiteralPath $backup -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $EnrollmentPath -Algorithm SHA256).Hash){throw 'Enrollment rollback copy failed verification.'}
$config.backend='real';$pending=Join-Path $root ('enrollment-pending-'+$stamp+'.json');Write-JsonNew $pending $config
[IO.File]::Replace($pending,$EnrollmentPath,$null)
[ordered]@{EnrollmentPrepared=$true;Backup=$backup;ServiceStarted=$false;PasswordGenerated=$false;ActivationApproved=$false}|ConvertTo-Json
