param([Parameter(Mandatory=$true)][string]$Scratch)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot '..\scripts\ProtectionPackage.psm1') -Force
$checks=[Collections.Generic.List[string]]::new()
function Assert-Qual([bool]$Condition,[string]$Name){if(-not $Condition){throw ('Qualification failed: '+$Name)};$checks.Add($Name)}
Assert-LocalPath $Scratch
if (Test-Path -LiteralPath $Scratch) { throw 'Use a fresh disposable qualification directory.' }
New-Item -ItemType Directory -Path $Scratch | Out-Null
$install=Join-Path $Scratch 'inactive-install';$data=Join-Path $Scratch 'inactive-data';$package=Join-Path $Scratch 'package';New-Item -ItemType Directory -Path $package | Out-Null
$config=[pscustomobject]@{version=1;serviceName='JEQQIWorkProtection';backend='mock';serviceSid='S-1-5-80-11-22-33-44-55';client=[pscustomobject]@{sid='S-1-5-21-11-22-33-1001'};recovery=[pscustomobject]@{sid='S-1-5-21-11-22-33-1002'};installRoot=$install;dataRoot=$data}
$files=@(foreach($name in @('jeqqi-work-protection.exe','jeqqi-work-protection-recovery.exe','jeqqi-protected-dev-client.exe','enrollment.json','public.json')){[pscustomobject]@{name=$name;sha256=('a'*64)}})
$manifest=[pscustomobject]@{version=1;files=$files}
$duplicate=[pscustomobject]@{version=1;files=@($files[0],$files[0],$files[2],$files[3],$files[4])}
$denied=$false;try{New-ServiceInstallPlan $config $package $duplicate | Out-Null}catch{$denied=$true};Assert-Qual $denied 'Duplicate payload names cannot replace a required package role'
$plan=New-ServiceInstallPlan $config $package $manifest
Assert-Qual ($plan.Mode -eq 'inactive_mock_service' -and $plan.NoStart -and $plan.NoProvisioning -and $plan.NoVendorCommands) 'Plan is inactive and cannot provision or run vendor commands'
Assert-Qual (@($plan.Operations | Where-Object Kind -eq 'SCM' | Where-Object {$_.Arguments[0] -eq 'start'}).Count -eq 0) 'No automatic SCM start operation'
Assert-Qual (($plan.Operations | Where-Object {$_.Kind -eq 'SCM' -and $_.Arguments[0] -eq 'create'}).Arguments -contains 'disabled') 'SCM creation is disabled'
$observed=[Collections.Generic.List[string]]::new();Invoke-ReviewedPlan $plan (Get-ObjectHash $plan) {param($op)$observed.Add($op.Kind)}
Assert-Qual ($observed.Count -eq $plan.Operations.Count) 'Reviewed operations execute through the injected fake executor only'
$denied=$false;try{Invoke-ReviewedPlan $plan ('0'*64) {param($op)throw 'An unapproved operation executed'}}catch{$denied=$true};Assert-Qual $denied 'Plan hash mismatch refuses execution'
$config.backend='real';$denied=$false;try{New-ServiceInstallPlan $config $package $manifest | Out-Null}catch{$denied=$true};Assert-Qual $denied 'Installer refuses real-backend packages';$config.backend='mock'
$original=$config.recovery.sid;$config.recovery.sid=$config.client.sid;$denied=$false;try{New-ServiceInstallPlan $config $package $manifest | Out-Null}catch{$denied=$true};Assert-Qual $denied 'Shared normal and recovery identity refused';$config.recovery.sid=$original
Write-JsonNew (Join-Path $package 'enrollment.json') $config;Write-JsonNew (Join-Path $package 'package.json') $manifest
$denied=$false;try{Write-JsonNew (Join-Path $package 'package.json') $manifest}catch{$denied=$true};Assert-Qual $denied 'Existing package files cannot be overwritten'
$result=& (Join-Path $PSScriptRoot '..\scripts\Install-ProtectionService.ps1') -PackageDirectory $package | ConvertFrom-Json
Assert-Qual (-not $result.Executed) 'Default installer invocation produces a plan only'
Assert-Qual (-not (Test-Path -LiteralPath $install) -and -not (Test-Path -LiteralPath $data)) 'Plan-only invocation creates no installation or service-data directories'
$result=& (Join-Path $PSScriptRoot '..\scripts\New-ProtectionRecoveryKey.ps1') -RecoverySid $original -PfxPath (Join-Path $Scratch 'never-created.pfx') -PublicOutput (Join-Path $Scratch 'never-created-public.json') | ConvertFrom-Json
Assert-Qual (-not $result.Executed -and -not (Test-Path -LiteralPath (Join-Path $Scratch 'never-created.pfx'))) 'Recovery key default invocation generates no certificate or key'
$result=& (Join-Path $PSScriptRoot '..\scripts\Verify-ProtectionRecovery.ps1') -EnrollmentPath (Join-Path $package 'enrollment.json') -PfxPath (Join-Path $Scratch 'never-created.pfx') -OutputPath (Join-Path $Scratch 'never-created-proof.json') | ConvertFrom-Json
Assert-Qual (-not $result.WritesActivationApproval -and -not (Test-Path -LiteralPath (Join-Path $Scratch 'never-created-proof.json'))) 'Proof preparation does not enable activation'
$result=& (Join-Path $PSScriptRoot '..\scripts\Invoke-ProtectionOfflineRecovery.ps1') -EnrollmentPath (Join-Path $package 'enrollment.json') -PfxPath (Join-Path $Scratch 'never-created.pfx') -Incident 'synthetic-recovery-qualification' | ConvertFrom-Json
Assert-Qual (-not $result.Executed -and -not $result.ReturnsPassword) 'Offline recovery requires its explicit execution gate'
$result=& (Join-Path $PSScriptRoot '..\scripts\Uninstall-ProtectionService.ps1') -EnrollmentPath (Join-Path $package 'enrollment.json') | ConvertFrom-Json
Assert-Qual (-not $result.Executed -and -not $result.Plan.DeletesFiles -and $result.Plan.PreservesEncryptedVault) 'Rollback default is a plan and retains encrypted recovery'
foreach($file in Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot '..\scripts') -File){$tokens=$null;$errors=$null;[void][Management.Automation.Language.Parser]::ParseFile($file.FullName,[ref]$tokens,[ref]$errors);Assert-Qual ($errors.Count -eq 0) ('PowerShell parser: '+$file.Name)}
[ordered]@{Checks=$checks;Count=$checks.Count;ActualServiceCommands=0;ActualVendorCommands=0;LiveSecretsGenerated=0} | ConvertTo-Json -Depth 10
