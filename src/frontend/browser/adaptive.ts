import {startBrowser,browserFailure} from './bootstrap.ts';
void startBrowser(()=>import('../adaptive.tsx')).catch(browserFailure);
