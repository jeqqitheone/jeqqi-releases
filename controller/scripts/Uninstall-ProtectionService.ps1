param([Parameter(Mandatory=$true)][string]$EnrollmentPath,[switch]$Apply,[string]$ApprovedPlanSha256,[switch]$ConfirmedDesignatedBlockReleased)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
Assert-LocalPath $EnrollmentPath
$config=Get-Content -LiteralPath $EnrollmentPath -Raw | ConvertFrom-Json
$plan=[ordered]@{Version=1;ServiceName='JEQQIWorkProtection';EnrollmentPath=$EnrollmentPath;Operations=@(@('config','JEQQIWorkProtection','start=','disabled'),@('stop','JEQQIWorkProtection'),@('delete','JEQQIWorkProtection'));DeletesFiles=$false;PreservesEncryptedVault=$true;PreservesPfx=$true}
if (-not $Apply) { [ordered]@{Plan=$plan;PlanSha256=(Get-ObjectHash $plan);Executed=$false} | ConvertTo-Json -Depth 10; return }
Assert-RecoveryAdministrator $config.recovery.sid
if ($config.serviceName -ne 'JEQQIWorkProtection' -or (Get-ObjectHash $plan) -ne $ApprovedPlanSha256) { throw 'Rollback plan mismatch.' }
if ((Test-Path -LiteralPath (Join-Path $config.dataRoot 'vault.recovery.json')) -and -not $ConfirmedDesignatedBlockReleased) { throw 'Complete independent recovery and verify every designated managed block is released before removing its controller.' }
Invoke-ServiceCommand $plan.Operations[0]
$service=Get-Service -Name JEQQIWorkProtection
if ($service.Status -ne 'Stopped') { Invoke-ServiceCommand $plan.Operations[1];$service.WaitForStatus('Stopped',[TimeSpan]::FromSeconds(30)) }
Invoke-ServiceCommand $plan.Operations[2]
$service.Close()
[ordered]@{ServiceDeletionRequested=$true;FilesDeleted=$false;EncryptedRecoveryDataPreserved=$true;ProductionApplicationModified=$false} | ConvertTo-Json
