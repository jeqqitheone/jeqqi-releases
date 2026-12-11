import {startBrowser,browserFailure} from './bootstrap.ts';
void startBrowser(()=>import('../settings.tsx')).catch(browserFailure);
