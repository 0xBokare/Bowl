import {createRoot} from 'react-dom/client';
import {App} from './layouts/App';
import '@xterm/xterm/css/xterm.css';
import './styles/theme.css';
const root=document.getElementById('root');
if(!root)throw new Error('Missing renderer root');
createRoot(root).render(<App/>);
import './styles/browser.css';
