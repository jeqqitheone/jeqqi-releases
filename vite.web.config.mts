import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
const path=(name:string)=>fileURLToPath(new URL(name,import.meta.url));
const component=(name:string,file:string)=>({find:new RegExp(`(?:^|.*[/\\\\])${name}\\.tsx$`),replacement:path(`./src/frontend/browser/${file}.tsx`)});
export default defineConfig({
  root:path('./src/frontend/'),envDir:path('./'),base:'/',clearScreen:false,
  define:{__JEQQI_DEV_WALLET__:'false',__JEQQI_BROWSER__:'true'},
  resolve:{alias:[
    ...['@tauri-apps/api/core','@tauri-apps/api/event','@tauri-apps/plugin-notification','@tauri-apps/plugin-updater'].map(find=>({find,replacement:path('./src/frontend/browser/desktop-boundary.ts')})),
    component('AccountControl','BrowserAccountControl'),component('AccountCloud','BrowserAccountCloud'),component('PrayerNotificationTest','BrowserNotificationTest'),
    ...['ColdTurkeySection','ConnectionsSettings','SystemIdleSettings','UpdatesSection','SalahPreview','SchoolYoutubeSettings'].map(name=>component(name,'DesktopOnly')),
    {find:/^(?:.*\/)?cold-turkey-adapter\.ts$/,replacement:path('./src/frontend/browser/cold-turkey.ts')},
  ]},
  plugins:[{name:'jeqqi-browser-entry',transformIndexHtml:{order:'pre',handler(html,context){
    const entry=context.filename.endsWith('settings.html')?'settings':context.filename.endsWith('adaptive.html')?'adaptive':'main';
    return html.replace(/src="\.\/(?:index|settings|adaptive)\.tsx"/,`src="/browser/${entry}.ts"`).replace('content="index, follow"','content="noindex, nofollow"');
  }}}],
  server:{host:'127.0.0.1',port:1421,strictPort:true},preview:{host:'127.0.0.1',port:1422,strictPort:true},
  build:{outDir:path('./web-dist/'),emptyOutDir:true,sourcemap:false,rolldownOptions:{input:{main:path('./src/frontend/index.html'),settings:path('./src/frontend/settings.html'),adaptive:path('./src/frontend/adaptive.html'),qualification:path('./src/frontend/qualification.html')}}},
  // Resolve only public VITE_ configuration; no desktop credentials enter the web bundle.
  envPrefix:'VITE_',
});
