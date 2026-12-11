import {startBrowser,browserFailure} from './bootstrap.ts';
void startBrowser(()=>import('../index.tsx')).catch(browserFailure);
