# Selective Work Protection explicit branch inventory

This inventory is a superset of explicit `if` tokens in the touched Rust/TypeScript modules and qualifications, including pre-existing branches. It is not a claim that every branch was added by this batch. Validation uses assertions and the existing state engine; policy uses one precedence table. No new wallet or accounting branches were added.

## Reasons for retained branches

- `controller/src/access.rs`: Validate policy and temporal authority; exact duplicates return without renewing grants; only a currently eligible builtin can reserve allowance.
- `controller/src/group.rs`: Retain interrupted intent for recovery; skip unchanged persistence; dispatch restrictive targets before releases; recheck real deadlines.
- `controller/src/main.rs`: Select explicit mock/SCM modes; reject invalid local paths, existing foreign profiles and unauthorized selective messages.
- `controller/src/native.rs`: Reject unsafe process/ACL/vendor state; refuse open management UI and monitoring; never resume a suspended child under the wrong identity.
- `controller/src/service.rs`: Maintain SCM lifecycle; keep online recovery reachable and require explicit privileged operations.
- `src-tauri/src/work_protection.rs`: Limit entry to Dev; heartbeat only live intent; check target identity; send restrictive intent before potentially invalid plan updates; stop on transport errors.
- `controller/src/lib.rs`: Validate ordered session transitions; durable intent and unknown outcomes; avoid duplicate vendor commands.
- `controller/src/pipe.rs`: Bound and authenticate IPC; bounded transport loops; reject unauthorized processes.
- `src/frontend/hooks/useWorkProtection.ts`: Avoid concurrent polls; do not send before settings/loading/Dev eligibility; reject unexpected target identity.
- `src/frontend/components/ColdTurkeySection.tsx`: Avoid concurrent status polls; controls retain existing enrollment guards.

Qualification branches select synthetic scenarios, assert denial or bound hidden fixture lifetimes. Existing recovery-client branches select explicit administrator-only operations; no default operation executes. New build-script conditions assert Dev identity, tool availability, exit codes, copy hashes and unchanged source inventory. The optional policy-file condition only adds non-secret reviewed configuration to a mock-only package.

The polling cancellation branch rejects a disposed publisher after asynchronous hashing. Its observation is constructed from current state after the await. A one-entry canonical-plan digest cache avoids repeated crypto operations without caching activity authorization. Existing Adaptive Schedule branches are included below; this batch changes only its access-request copy.

## Source locations

| File and line | Explicit tokens | Source excerpt |
| --- | --- | --- |
| `controller/src/access.rs:7` | 1 | `match parts.as_slice(){[y,m,d] if y.len()==4&&m.len()==2&&d.len()==2&&parts.iter().all( / s / s.bytes().all( / b / b.is_ascii_digit()))=>{` |
| `controller/src/access.rs:9` | 1 | `(Ok(y),Ok(m),Ok(d)) if (1900..=2200).contains(&y)&&(1..=12).contains(&m)=>d>=1&&d<=[31,28+u32::from(y%4==0&&(y%100!=0 /  / y%400==0)),31,30,31,30,31,31,30,31,30,31][m-1],_=>false` |
| `controller/src/access.rs:34` | 1 | `(_,Mode::Idle / Mode::OffDuty,Some(_),true) if self.meals=>[!self.off_duty[0],false,!self.off_duty[2]],` |
| `controller/src/access.rs:36` | 1 | `(_,Mode::Breaking,_,true) if self.allow_break=>[false;3],` |
| `controller/src/access.rs:38` | 1 | `(_,Mode::TrackingPaused,Some(_),true) if self.meals=>[true,false,true],` |
| `controller/src/access.rs:92` | 1 | `if old==Some(&f){return Ok(self.decide(p,now));}` |
| `controller/src/access.rs:96` | 1 | `if let Some(w)=available.filter( / w / !self.grants.iter().any( / g / g.id==w.id)&&(match w.kind{Kind::Free=>p.free_general /  / p.free_recreation /  / p.free_youtube&&w.youtube,_=>p.meals&&w.youtube})&&matches!(f.request.observation.mo` |
| `controller/src/access.rs:106` | 1 | `match self.last.as_ref(){Some(f) if !self.recovered&&!self.pending=>{` |
| `controller/src/group.rs:37` | 1 | `if self.ledger.pending {` |
| `controller/src/group.rs:41` | 1 | `if self.ledger.last.is_none() /  / self.ledger.recovered{return self.reconcile(general,now);}` |
| `controller/src/group.rs:43` | 1 | `if std::iter::once(&*general).chain(self.sides.iter()).zip(desired).all( / (c,d) / c.state.desired==d){return self.reconcile(general,now);}` |
| `controller/src/group.rs:45` | 1 | `for (c,blocked) in std::iter::once(&mut *general).chain(self.sides.iter_mut()).zip(desired){let mut s=c.state.clone();if s.desired!=blocked{s.desired=blocked;s.record(now,Outcome::Queued,"bounded_access_transition");c.pe` |
| `controller/src/group.rs:54` | 1 | `if authorized.recovered /  / !authorized.decide(&self.policy,at)[i]{c.reconcile(at)?;}` |
| `controller/src/native.rs:21` | 1 | `require(path.is_absolute()&&!path.components().any( / c / matches!(c,std::path::Component::ParentDir))&&matches!(path.components().next(),Some(std::path::Component::Prefix(p)) if matches!(p.kind(),std::path::Prefix::Disk(_) / ` |
| `controller/src/native.rs:38` | 1 | `if header.AceType==0 {` |
| `controller/src/native.rs:71` | 1 | `if String::from_utf16_lossy(&entry.szExeFile[..length]).eq_ignore_ascii_case("Cold Turkey Blocker.exe"){return Ok(true);}` |
| `controller/src/native.rs:92` | 1 | `for name in ["APPDATA","LOCALAPPDATA","PROGRAMDATA","PROGRAMFILES","PROGRAMFILES(X86)","SYSTEMDRIVE","SYSTEMROOT","TEMP","TMP","USERPROFILE","WINDIR"] {if let Some(value)=std::env::var_os(name){entries.insert(name.to_own` |
| `controller/src/native.rs:101` | 1 | `if !correct {unsafe{TerminateProcess(child.0,1);}return Err("CLI child identity validation failed before execution".into());}` |
| `controller/src/native.rs:102` | 1 | `if unsafe{ResumeThread(thread.0)}==u32::MAX {unsafe{TerminateProcess(child.0,1);}return Err("CLI resume failed before execution".into());}` |
| `controller/src/native.rs:180` | 1 | `if !service.is_null(){unsafe{CloseServiceHandle(service);}return Err("Known process-command monitoring is installed; password execution requires a different supported integration".into());}` |
| `controller/src/pipe.rs:105` | 1 | `if !connected && error!=ERROR_PIPE_CONNECTED {return Ok(false);}` |
| `controller/src/pipe.rs:115` | 1 | `Ok(n)=>{bytes.extend_from_slice(&chunk[..n]);require(bytes.len()<=MAX_FRAME,"Controller request too large")?;if bytes.last()==Some(&b'\n'){break;}},` |
| `controller/src/pipe.rs:116` | 1 | `Err(e) if e.raw_os_error()==Some(ERROR_NO_DATA as i32)=>{},` |
| `controller/src/pipe.rs:132` | 1 | `match self.file.read(&mut ack) {Ok(1)=>break,Ok(0)=>{},Err(e) if e.raw_os_error()==Some(ERROR_NO_DATA as i32)=>{},_=>break}` |
| `controller/src/pipe.rs:154` | 1 | `if available>0 {` |
| `controller/src/pipe.rs:158` | 1 | `if response.last()==Some(&b'\n'){break;}` |
| `controller/src/service.rs:20` | 1 | `let group=match config.access_policy.clone(){None=>None,Some(policy)=>{let root=config.data_root.join(format!("access-{}",config.fingerprint()?));std::fs::create_dir_all(&root).map_err( / _ / "Managed journal directory unava` |
| `controller/src/service.rs:77` | 1 | `if handle.is_null(){return;}` |
| `controller/src/service.rs:96` | 1 | `if service.0.is_null(){return match unsafe{GetLastError()}{ERROR_SERVICE_DOES_NOT_EXIST=>Ok("controller_absent"),_=>Err("Service state cannot be verified for offline recovery".into())};}` |
| `controller/src/main.rs:8` | 1 | `if let Err(error)=result {eprintln!("{error}");std::process::exit(1);}` |
| `controller/src/main.rs:12` | 1 | `if args.len()==1 {println!("J.E.Q.Q.I. Work Protection controller. Explicit mock or SCM service invocation is required. Installation, provisioning and activation are separate owner operations. See docs/cold-turkey-backen` |
| `controller/src/main.rs:15` | 1 | `if args.len()==3&&args[1]=="--validate-enrollment" {` |
| `controller/src/main.rs:22` | 1 | `if args.len()==3&&args[1]=="--service" {return jeqqi_work_protection::service::launch(PathBuf::from(&args[2]));}` |
| `controller/src/main.rs:23` | 1 | `if ![4,5,6].contains(&args.len()) /  / args[1]!="--mock-pipe" {return Err("Expected --mock-pipe <new disposable directory> <allowed Dev executable> [protected block name] [synthetic access policy JSON]".into());}` |
| `controller/src/main.rs:25` | 1 | `if !root.is_absolute() /  / !root.to_string_lossy().contains("jeqqi-synthetic-controller") {return Err("A disposable jeqqi-synthetic-controller directory is required".into());}` |
| `controller/src/main.rs:29` | 1 | `if !root.exists(){std::fs::create_dir_all(&root).map_err( / _ / "Disposable controller directory creation failed")?;}` |
| `controller/src/main.rs:31` | 1 | `if root.read_dir().map_err( / _ / "Disposable controller directory unavailable")?.next().is_some()&&!marker.is_file(){return Err("Existing directory is not a synthetic controller profile".into());}` |
| `controller/src/main.rs:46` | 1 | `match message{Message::Status{}=>{},Message::Plan{plan}=>group.approve(plan,client,&mut controller,now())?,Message::Access{frame}=>{if !client{return Err("Access observation caller denied".into());}group.observe(frame,&m` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:2` | 1 | `fn main(){if let Err(error)=run(){eprintln!("{error}");std::process::exit(1);}}` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:5` | 1 | `if args.len()==1 {println!("Work Protection recovery requires an explicit mock, enrolled service or independent offline operation. Online completion has a 15-minute delay. Live operations require the separate recovery ad` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:8` | 1 | `if args.len()==3&&args[1]=="--fingerprint" {` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:10` | 1 | `if !elevated(std::process::id())? /  / identity(std::process::id())?!=config.recovery.sid{return Err("Separate elevated recovery identity required".into());}` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:13` | 1 | `if args.len()==3&&args[1]=="--assert-disabled" {` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:15` | 1 | `if !elevated(std::process::id())? /  / identity(std::process::id())?!=config.recovery.sid{return Err("Separate elevated recovery identity required".into());}` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:18` | 1 | `if args.len()==4&&["--offline-stop","--offline-probe-stop"].contains(&args[1].as_str()) {return jeqqi_work_protection::service::offline_recovery(std::path::Path::new(&args[2]),&args[3],args[1]=="--offline-probe-stop",Non` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:19` | 1 | `if args.len()==5&&["--offline-kit-stop","--offline-kit-probe-stop"].contains(&args[1].as_str()){return jeqqi_work_protection::service::offline_recovery(std::path::Path::new(&args[2]),&args[3],args[1]=="--offline-kit-prob` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:20` | 1 | `if args.len()>=4&&args[1]=="--service" {` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:22` | 1 | `if !elevated(std::process::id())? /  / identity(std::process::id())?!=config.recovery.sid {return Err("Separate elevated recovery identity required".into());}` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:33` | 1 | `if args.len()!=3 /  / !["--request","--complete"].contains(&args[1].as_str()){return Err("Expected --request or --complete and one incident ID".into());}` |
| `controller/src/bin/jeqqi-work-protection-recovery.rs:34` | 1 | `if !elevated(std::process::id())? {return Err("Separate administrator recovery authorization required".into());}` |
| `controller/tests/access_pipe.rs:8` | 1 | `if args.get(1).map(String::as_str)==Some("--synthetic-access-client"){` |
| `controller/tests/access_pipe.rs:11` | 1 | `if args[4]=="denied"{assert_eq!(response.error.as_deref(),Some("Unauthorized controller caller"));return;}` |
| `src-tauri/src/work_protection.rs:24` | 1 | `if let Some(intent)=current.filter( / intent / renderer_live(intent.seen.elapsed(),intent.wall.elapsed().ok())) {let _receipt=exchange(Some(intent.observation),intent.block,intent.access);}` |
| `src-tauri/src/work_protection.rs:37` | 1 | `if app.config().identifier!="com.jeqqi.desktop.dev" {return Ok(Reply{access:None,available:false,mock:true,state:None,error:Some("Owner activation is not available in this build".into())});}` |
| `src-tauri/src/work_protection.rs:63` | 1 | `if response.state.as_ref().is_some_and( / state / state.block_name!=block_name){return Err("Controller protected block does not match Settings".into());}` |
| `src-tauri/src/work_protection.rs:72` | 1 | `if report.revision.as_deref()!=Some(&access.plan.revision){` |
| `src-tauri/src/work_protection.rs:73` | 1 | `if request.observation.salah /  / matches!(request.observation.mode,jeqqi_work_protection::Mode::Working / jeqqi_work_protection::Mode::Paused) /  / request.observation.mode==jeqqi_work_protection::Mode::TrackingPaused&&access.act` |
| `src-tauri/src/work_protection.rs:75` | 1 | `if let Some(error)=restricted.error{return Err(error);}` |
| `src-tauri/src/work_protection.rs:78` | 1 | `let accepted=exchange(endpoint,&pin,&Message::Plan{plan:access.plan.clone()})?;if let Some(error)=accepted.error{return Err(error);}` |
| `src/frontend/hooks/useWorkProtection.ts:18` | 1 | `if(busy)return;` |
| `src/frontend/hooks/useWorkProtection.ts:23` | 1 | `if(disposed /  / current.current.loading /  / !settings.enabled /  / !control.dev)return;` |
| `src/frontend/hooks/useWorkProtection.ts:25` | 1 | `if(disposed)return;` |
| `src/frontend/hooks/useWorkProtection.ts:28` | 1 | `if(result.state!==null&&result.state.blockName!==settings.blockName)throw new Error("Controller protected block does not match Settings.");` |
| `src/frontend/components/ColdTurkeySection.tsx:18` | 1 | `if(busy)return;busy=true;` |
| `scripts/qual-work-protection-rendered.mts:26` | 1 | `if(!(command in replies))throw new Error('Unexpected isolated qualification IPC ${command}');return replies[command];` |
| `scripts/qual-work-protection-rendered.mts:35` | 1 | `if(!mock){await panel.getByText("Selective access diagnostics",{exact:true}).click();await panel.getByText("Recent sanitized controller log",{exact:true}).waitFor();assert((await panel.textContent())?.includes("Synthetic` |
| `scripts/qual-work-protection-rendered.mts:47` | 1 | `if(!connected){` |
| `src/frontend/components/AdaptiveSchedule.tsx:76` | 1 | `if(validation)return null;` |
| `src/frontend/components/AdaptiveSchedule.tsx:78` | 1 | `if(comparison!=='configured'){preview.fasting.enabled=true;for(let i=0;i<Math.max(14,span);i++)preview.fasting.overrides[shiftCivil(date,i)]=comparison==='fasting'?'fasting':'not-fasting';}` |
| `src/frontend/components/AdaptiveSchedule.tsx:83` | 2 | `const save=async()=>{const invalid=document.querySelector<HTMLInputElement>('.adaptive-screen input:invalid');if(invalid){invalid.reportValidity();throw Error('Review the highlighted duration fields.');}validateAdaptiveP` |
| `src/frontend/components/AdaptiveSchedule.tsx:84` | 1 | `const immediate=async(change:(s:AdaptiveStore)=>AdaptiveStore)=>{if(dirty){setError('Save or discard your preference draft before recording an activity or fasting report.');return;}try{const next=await updateAdaptive(cha` |
| `src/frontend/components/AdaptiveSchedule.tsx:88` | 1 | `const ramadanPreview=()=>{const day=Array.from({length:400},(_,i)=>shiftCivil(today,i)).find(d=>hijriDate(d,calendar).month===9);if(day){setDate(day);setComparison('fasting');}};` |

## PowerShell assertion and configuration branches

| File and line | Source excerpt |
| --- | --- |
| `controller/scripts/New-ProtectionPackage.ps1:19` | `if ((Test-Path -LiteralPath $OutputDirectory) -or $ServiceSid -notlike 'S-1-5-80-*' -or $ClientSid -eq $RecoverySid) { throw 'Use a new package directory and separately enrolled Windows identities.' }` |
| `controller/scripts/New-ProtectionPackage.ps1:20` | `if ((Get-Item -LiteralPath $DevExecutable).VersionInfo.ProductName -ne 'J.E.Q.Q.I. Dev') { throw 'Only an isolated Dev client may be packaged in this development phase.' }` |
| `controller/scripts/New-ProtectionPackage.ps1:21` | `if ([IO.Path]::GetFileName($ColdTurkeyExecutable) -ne 'Cold Turkey Blocker.exe' -or $BlockName.Length -lt 1 -or $BlockName.Length -gt 120 -or $BlockName -match '(^- / ["\\\x00-\x1f])' -or $BlockName.Trim() -ne $BlockName) ` |
| `controller/scripts/New-ProtectionPackage.ps1:23` | `if ($publicBytes.Length -lt 400 -or $RecoveryThumbprint -notmatch '^[a-fA-F0-9]{40}$') { throw 'Provide the public RSA recovery key and certificate thumbprint only.' }` |
| `controller/scripts/New-ProtectionPackage.ps1:28` | `if ($AccessPolicyPath) { Assert-LocalPath $AccessPolicyPath; $config.accessPolicy=Get-Content -LiteralPath $AccessPolicyPath -Raw -Encoding UTF8  /  ConvertFrom-Json }` |
| `controller/scripts/New-ProtectionPackage.ps1:36` | `if($LASTEXITCODE -ne 0 -or $fingerprint -notmatch '^[0-9a-f]{64}$'){throw 'The typed native enrollment and recovery-key validation failed. The candidate is not installable.'}` |
| `scripts/build-work-protection-dev.ps1:6` | `if ($devConfig.identifier -ne 'com.jeqqi.desktop.dev' -or $devConfig.bundle.createUpdaterArtifacts -ne $false) { throw 'Isolated Dev identity or unsigned-build boundary failed.' }` |
| `scripts/build-work-protection-dev.ps1:7` | `if (-not (Test-Path -LiteralPath (Join-Path $nodeDirectory 'node.exe'))) { throw 'The established local Node 24 runtime is unavailable.' }` |
| `scripts/build-work-protection-dev.ps1:34` | `if ($LASTEXITCODE -ne 0) { throw 'Isolated Dev build failed.' }` |
| `scripts/build-work-protection-dev.ps1:36` | `if ($LASTEXITCODE -ne 0) { throw 'Protected controller artifact build failed.' }` |
| `scripts/build-work-protection-dev.ps1:48` | `if ($sourceHash -ne $copyHash) { throw 'Isolated artifact copy verification failed.' }` |
| `scripts/build-work-protection-dev.ps1:58` | `if (($sources  /  ConvertTo-Json -Depth 4 -Compress) -cne ($after  /  ConvertTo-Json -Depth 4 -Compress)) { throw 'Source changed during the build; the artifacts are not qualified.' }` |
| `controller/scripts/Uninstall-ProtectionService.ps1:7` | `if (-not $Apply) { [ordered]@{Plan=$plan;PlanSha256=(Get-ObjectHash $plan);Executed=$false}  /  ConvertTo-Json -Depth 10; return }` |
| `controller/scripts/Uninstall-ProtectionService.ps1:9` | `if ($config.serviceName -ne 'JEQQIWorkProtection' -or (Get-ObjectHash $plan) -ne $ApprovedPlanSha256) { throw 'Rollback plan mismatch.' }` |
| `controller/scripts/Uninstall-ProtectionService.ps1:10` | `if ((Test-Path -LiteralPath (Join-Path $config.dataRoot 'vault.recovery.json')) -and -not $ConfirmedDesignatedBlockReleased) { throw 'Complete independent recovery and verify every designated managed block is released be` |
| `controller/scripts/Uninstall-ProtectionService.ps1:13` | `if ($service.Status -ne 'Stopped') { Invoke-ServiceCommand $plan.Operations[1];$service.WaitForStatus('Stopped',[TimeSpan]::FromSeconds(30)) }` |
