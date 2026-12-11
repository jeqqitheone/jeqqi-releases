Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
function Get-BytesHash([byte[]]$Bytes) { $sha=[Security.Cryptography.SHA256]::Create(); try { ([BitConverter]::ToString($sha.ComputeHash($Bytes))).Replace('-','').ToLowerInvariant() } finally { $sha.Dispose() } }
function Get-ObjectHash($Value) { Get-BytesHash ([Text.Encoding]::UTF8.GetBytes(($Value | ConvertTo-Json -Depth 20 -Compress))) }
function Write-JsonNew([string]$Path,$Value) {
    $bytes=[Text.Encoding]::UTF8.GetBytes(($Value | ConvertTo-Json -Depth 20 -Compress))
    $file=[IO.File]::Open($Path,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
    try { $file.Write($bytes,0,$bytes.Length); $file.Flush($true) } finally { $file.Dispose() }
}
function Assert-LocalPath([string]$Path) {
    if (-not [IO.Path]::IsPathRooted($Path) -or $Path.StartsWith('\\') -or $Path.Contains('"') -or $Path -match '(^|[\\/])\.\.([\\/]|$)') { throw 'A local absolute path without traversal or quotes is required.' }
    $cursor=[IO.Path]::GetFullPath($Path)
    while ($cursor) {
        if (Test-Path -LiteralPath $cursor) { if ((Get-Item -LiteralPath $cursor -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse points are forbidden in protected package paths.' } }
        $cursor=[IO.Path]::GetDirectoryName($cursor)
    }
}
function Assert-Sid([string]$Sid) { $parsed=[Security.Principal.SecurityIdentifier]::new($Sid); if ($parsed.Value -ne $Sid) { throw 'A canonical Windows SID is required.' } }
function Assert-RecoveryAdministrator([string]$Sid) {
    $identity=[Security.Principal.WindowsIdentity]::GetCurrent()
    $principal=[Security.Principal.WindowsPrincipal]::new($identity)
    if ($identity.User.Value -ne $Sid -or -not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Run this operation as the separately enrolled, elevated recovery administrator.' }
}
function ConvertTo-NativeArgument([string]$Value) {
    $builder=[Text.StringBuilder]::new(); [void]$builder.Append('"'); $slashes=0
    foreach ($character in $Value.ToCharArray()) {
        if ($character -eq '\') { $slashes++; continue }
        if ($character -eq '"') { [void]$builder.Append(('\' * (2*$slashes+1))); [void]$builder.Append('"'); $slashes=0; continue }
        [void]$builder.Append(('\' * $slashes)); $slashes=0; [void]$builder.Append($character)
    }
    [void]$builder.Append(('\' * (2*$slashes))); [void]$builder.Append('"'); $builder.ToString()
}
function Invoke-ServiceCommand([string[]]$Arguments) {
    $info=[Diagnostics.ProcessStartInfo]::new(); $info.FileName=Join-Path $env:SystemRoot 'System32\sc.exe'
    $info.Arguments=($Arguments | ForEach-Object { ConvertTo-NativeArgument $_ }) -join ' '
    $info.UseShellExecute=$false; $info.CreateNoWindow=$true; $info.RedirectStandardOutput=$true; $info.RedirectStandardError=$true
    $process=[Diagnostics.Process]::Start($info)
    $output=$process.StandardOutput.ReadToEndAsync(); $errorOutput=$process.StandardError.ReadToEndAsync()
    if (-not $process.WaitForExit(30000)) { throw 'SCM operation timed out; preserve the partial package and inspect its state.' }
    $code=$process.ExitCode; $process.Dispose()
    if ($code -ne 0) { throw ('SCM operation failed with exit code ' + $code + '; no vendor command was sent.') }
    [void]$output.GetAwaiter().GetResult(); [void]$errorOutput.GetAwaiter().GetResult()
}
function Set-ProtectionAcl([string]$Path,[string]$RecoverySid,[string]$ServiceSid,[string]$ClientSid,[bool]$Data) {
    $item=Get-Item -LiteralPath $Path -Force
    $acl=if ($item.PSIsContainer) { [Security.AccessControl.DirectorySecurity]::new() } else { [Security.AccessControl.FileSecurity]::new() }
    $acl.SetAccessRuleProtection($true,$false); $acl.SetOwner([Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))
    $inherit=if ($item.PSIsContainer) { [Security.AccessControl.InheritanceFlags]'ContainerInherit,ObjectInherit' } else { [Security.AccessControl.InheritanceFlags]::None }
    $entries=@(@('S-1-5-18','FullControl'),@($RecoverySid,'FullControl'),@($ServiceSid,$(if($Data){'Modify'}else{'ReadAndExecute'})))
    if (-not $Data) { $entries+=,@($ClientSid,'ReadAndExecute') }
    foreach ($entry in $entries) { $rule=[Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($entry[0]),[Security.AccessControl.FileSystemRights]$entry[1],$inherit,[Security.AccessControl.PropagationFlags]::None,[Security.AccessControl.AccessControlType]::Allow); [void]$acl.AddAccessRule($rule) }
    Set-Acl -LiteralPath $Path -AclObject $acl
}
function New-ServiceInstallPlan($Config,[string]$PackageRoot,$Manifest) {
    if ($Config.version -ne 1 -or $Config.serviceName -ne 'JEQQIWorkProtection' -or $Config.backend -ne 'mock') { throw 'Installation packages must be version 1, mock-only and inactive.' }
    foreach($sid in @($Config.serviceSid,$Config.client.sid,$Config.recovery.sid)){Assert-Sid $sid}
    if (@($Config.serviceSid,$Config.client.sid,$Config.recovery.sid | Select-Object -Unique).Count -ne 3) { throw 'Service, normal user and recovery administrator must be separate identities.' }
    foreach($path in @($PackageRoot,$Config.installRoot,$Config.dataRoot)){Assert-LocalPath $path}
    $operations=@(
        [ordered]@{Kind='CreateProtectedDirectory';Path=$Config.installRoot;Data=$false},
        [ordered]@{Kind='CreateProtectedDirectory';Path=$Config.dataRoot;Data=$true}
    )
    foreach($file in $Manifest.files){
        if ($file.name -notin @('jeqqi-work-protection.exe','jeqqi-work-protection-recovery.exe','jeqqi-protected-dev-client.exe','enrollment.json','public.json')) { throw 'Unexpected package filename.' }
        if ($file.sha256 -notmatch '^[0-9a-f]{64}$') { throw 'Invalid package file hash.' }
        $operations+=,[ordered]@{Kind='CopyVerifiedFile';Source=(Join-Path $PackageRoot $file.name);Path=(Join-Path $Config.installRoot $file.name);SHA256=$file.sha256}
    }
    if ($operations.Count -ne 7 -or @($Manifest.files.name | Select-Object -Unique).Count -ne 5) { throw 'The package must contain exactly five unique reviewed payload files.' }
    $binary='"'+(Join-Path $Config.installRoot 'jeqqi-work-protection.exe')+'" --service "'+(Join-Path $Config.installRoot 'enrollment.json')+'"'
    $operations+=,[ordered]@{Kind='SCM';Arguments=@('create','JEQQIWorkProtection','binPath=',$binary,'start=','disabled','obj=','NT SERVICE\JEQQIWorkProtection','DisplayName=','J.E.Q.Q.I. Work Protection')}
    $operations+=,[ordered]@{Kind='SCM';Arguments=@('sidtype','JEQQIWorkProtection','unrestricted')}
    $operations+=,[ordered]@{Kind='SCM';Arguments=@('sdset','JEQQIWorkProtection',('D:P(A;;GA;;;SY)(A;;GA;;;'+$Config.recovery.sid+')(A;;CCLC;;;'+$Config.client.sid+')'))}
    $operations+=,[ordered]@{Kind='SCM';Arguments=@('failure','JEQQIWorkProtection','reset=','86400','actions=','restart/5000/restart/15000/restart/60000')}
    $operations+=,[ordered]@{Kind='SCM';Arguments=@('failureflag','JEQQIWorkProtection','1')}
    [ordered]@{Version=1;Mode='inactive_mock_service';ServiceName='JEQQIWorkProtection';RecoverySid=$Config.recovery.sid;Operations=$operations;NoStart=$true;NoProvisioning=$true;NoVendorCommands=$true}
}
function Invoke-ReviewedPlan($Plan,[string]$ApprovedHash,[scriptblock]$Executor) {
    if ((Get-ObjectHash $Plan) -ne $ApprovedHash) { throw 'The installation plan differs from the reviewed SHA-256.' }
    foreach($operation in $Plan.Operations) { & $Executor $operation }
}
Export-ModuleMember -Function *
