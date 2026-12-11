import './local-styles.ts';
import './components/dialog-theme.css';
import './components/interactive-theme.css';
import {createRoot} from 'react-dom/client';
import {AppErrorBoundary} from './components/AppErrorBoundary.tsx';
import {SalahGate} from './components/SalahGate.tsx';
import {AdaptiveSchedulePage} from './components/AdaptiveSchedule.tsx';
import {VisualSchedulePage} from './components/VisualSchedule.tsx';
createRoot(document.getElementById('root')!).render(<AppErrorBoundary><SalahGate>{new URLSearchParams(location.search).has('advanced')?<AdaptiveSchedulePage/>:<VisualSchedulePage/>}</SalahGate></AppErrorBoundary>);
