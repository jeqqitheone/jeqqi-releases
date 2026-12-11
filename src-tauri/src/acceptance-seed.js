(seed)=>{
 const marker=seed.profile,existing=localStorage.getItem('jeqqi.acceptance.fixture');
 if(existing===marker)return;
 if(existing!==null||localStorage.length!==0)throw Error('Acceptance profile must be empty before its first seed.');
 for(const [key,value] of Object.entries(seed.entries))localStorage.setItem(key,value);
 localStorage.setItem('jeqqi.acceptance.fixture',marker);
}
