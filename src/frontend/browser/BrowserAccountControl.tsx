import {useState} from 'react';
import type {StudioKareUser} from '../../shared/auth-types.ts';
import {AccountDialog} from './BrowserAccountCloud.tsx';
import {workspaceUser} from './firebase.ts';
export function AccountControl(_props:{authUser?:StudioKareUser|null}) {
  const [open,setOpen]=useState(false);
  return <><button className="header-action" onClick={()=>setOpen(true)}>{workspaceUser?.displayName??'Log in'}</button>{open&&<AccountDialog onClose={()=>setOpen(false)}/>}</>;
}
