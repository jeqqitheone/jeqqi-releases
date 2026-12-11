import React from 'react';
import {act,create} from 'react-test-renderer';
import {expect,test} from 'vitest';
import {SettingsCategories,SettingsCategory} from '../src/frontend/components/SettingsCategories.tsx';
import {updateFocusOptions} from '../src/frontend/utils/focus-options.ts';
import {loadFocusYaml} from '../src/frontend/utils/focus-yaml.ts';
import {sameSettings} from '../src/frontend/utils/semantic-equality.ts';
import {WalletResetSettings} from '../src/frontend/components/WalletResetSettings.tsx';
import {UnsavedNavigation} from '../src/frontend/components/UnsavedNavigation.tsx';
import {configureWalletReset,makeResetSchedule,carryoverPolicy} from '../src/frontend/utils/wallet-reset.ts';
import {loadProductivity,saveProductivity} from '../src/frontend/utils/productivity.ts';
import {productivity,T0} from './fixtures.ts';

test('reordered saved carryover properties neither warn nor reschedule a legitimate reset',async()=>{
 const store=configureWalletReset(productivity(),makeResetSchedule('weekly',T0),T0,carryoverPolicy('balanced'));
 store.walletReset!.carryover=Object.fromEntries(Object.entries(store.walletReset!.carryover!).reverse()) as NonNullable<typeof store.walletReset>['carryover'];
 saveProductivity(store);const before=loadProductivity();let r!:ReturnType<typeof create>;
 await act(async()=>{r=create(<WalletResetSettings/>);});
 expect(r.root.findByType(UnsavedNavigation).props.dirty).toBe(false);
 expect(r.root.findAllByProps({role:'status'}).map(n=>n.children.join('')).join('')).not.toContain('Unsaved changes');
 act(()=>r.root.findByType('form').props.onSubmit({preventDefault(){}}));
 expect(loadProductivity()).toEqual(before);act(()=>r.unmount());
});

test('category switching displays one panel and preserves mounted edits without persistence writes',()=>{
 const before={...localStorage};let mounts=0;
 function Editor(){const [value,setValue]=React.useState('');React.useEffect(()=>{mounts++;},[]);return <input aria-label="Draft" value={value} onChange={e=>setValue(e.target.value)}/>;}
 let r!:ReturnType<typeof create>;
 act(()=>{r=create(<SettingsCategories header={<h1>Settings</h1>}><SettingsCategory id="one" label="General"><Editor/></SettingsCategory><SettingsCategory id="two" label="Break Wallet">Wallet</SettingsCategory></SettingsCategories>);});
 act(()=>r.root.findByProps({'aria-label':'Draft'}).props.onChange({target:{value:'Unfinished'}}));
 act(()=>r.root.findAllByProps({role:'tab'})[1].props.onClick());
 expect(r.root.findAllByProps({role:'tabpanel'}).map(p=>p.props.hidden)).toEqual([true,false]);
 act(()=>r.root.findAllByProps({role:'tab'})[0].props.onClick());
 expect(r.root.findByProps({'aria-label':'Draft'}).props.value).toBe('Unfinished');expect(mounts).toBe(1);expect({...localStorage}).toEqual(before);
 act(()=>r.unmount());
});
test('visual Focus options retain all unknown configuration values and explicit legacy choices',()=>{
 const raw='sections: { header: true, stats: true, custom: false }\nmetadata: { number: 123, values: [a, b] }\n';
 const next=loadFocusYaml(updateFocusOptions(raw,{task:false,wallet:true})) as any;
 expect(next).toEqual({sections:{header:true,stats:true,custom:false,task:false,wallet:true},metadata:{number:123,values:['a','b']}});
 expect(sameSettings(next,loadFocusYaml(updateFocusOptions(updateFocusOptions(raw,{task:false,wallet:true}),{task:false,wallet:true})))).toBe(true);
});
test('unsupported visual Focus configuration fails without replacing the advanced text',()=>{
 for(const raw of ['sections: [true, false]','sections: false','not: valid','sections: ['])expect(()=>updateFocusOptions(raw,{task:false})).toThrow();
});
