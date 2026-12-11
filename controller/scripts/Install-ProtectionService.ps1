param([Parameter(Mandatory=$true)][string]$PackageDirectory,[switch]$Apply,[string]$ApprovedPlanSha256)
$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'ProtectionPackage.psm1') -Force
Assert-LocalPath $PackageDirectory
$config=Get-Content -LiteralPath (Join-Path $PackageDirectory 'enrollment.json') -Raw | ConvertFrom-Json
$manifest=Get-Content -LiteralPath (Join-Path $PackageDirectory 'package.json') -Raw | ConvertFrom-Json
$plan=New-ServiceInstallPlan $config $PackageDirectory $manifest
if (-not $Apply) { [ordered]@{Plan=$plan;PlanSha256=(Get-ObjectHash $plan);Executed=$false} | ConvertTo-Json -Depth 20; return }
Assert-RecoveryAdministrator $config.recovery.sid
if ($config.installRoot -ne (Join-Path $env:ProgramFiles 'JEQQI Work Protection') -or $config.dataRoot -ne (Join-Path $env:ProgramData 'JEQQI Work Protection')) { throw 'Installation target differs from the fixed protected locations.' }
if ((Test-Path -LiteralPath $config.installRoot) -or (Test-Path -LiteralPath $config.dataRoot) -or (Get-Service -Name JEQQIWorkProtection -ErrorAction SilentlyContinue)) { throw 'Existing service or data found. This installer never overwrites an enrollment or backup.' }
foreach($operation in $plan.Operations | Where-Object Kind -eq 'CopyVerifiedFile') { Assert-LocalPath $operation.Source; if ((Get-FileHash -LiteralPath $operation.Source -Algorithm SHA256).Hash.ToLowerInvariant() -ne $operation.SHA256) { throw 'Package hash mismatch before installation.' } }
Invoke-ReviewedPlan $plan $ApprovedPlanSha256 {
 param($operation)
 switch($operation.Kind){
  'CreateProtectedDirectory' { New-Item -ItemType Directory -Path $operation.Path | Out-Null; Set-ProtectionAcl $operation.Path $config.recovery.sid $config.serviceSid $config.client.sid $operation.Data }
  'CopyVerifiedFile' { Copy-Item -LiteralPath $operation.Source -Destination $operation.Path; if ((Get-FileHash -LiteralPath $operation.Path -Algorithm SHA256).Hash.ToLowerInvariant() -ne $operation.SHA256) { throw 'Installed package copy verification failed.' } }
  'SCM' { Invoke-ServiceCommand $operation.Arguments }
  default { throw 'Unknown installation operation.' }
 }
}
Write-JsonNew (Join-Path $config.installRoot 'installed-package.json') $manifest
$actualSid=[Security.Principal.NTAccount]::new('NT SERVICE\JEQQIWorkProtection').Translate([Security.Principal.SecurityIdentifier]).Value
if ($actualSid -ne $config.serviceSid) { throw 'The installed virtual service SID differs from enrollment; keep the service disabled.' }
$service=Get-Service -Name JEQQIWorkProtection
if ($service.Status -ne 'Stopped' -or $service.StartType -ne 'Disabled') { throw 'The newly installed service is not stopped and disabled.' }
[ordered]@{Installed=$true;Started=$false;Backend='mock';Provisioned=$false;RecoveryDataPreserved=$true} | ConvertTo-Json
