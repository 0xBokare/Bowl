import {createRoot} from 'react-dom/client';
import {Toolbar} from './browser/Toolbar';
import {App} from './layouts/App';
import '@xterm/xterm/css/xterm.css';
import './styles/theme.css';
const root=document.getElementById('root');
if(!root)throw new Error('Missing renderer root');
createRoot(root).render(new URLSearchParams(location.search).has('toolbar')?<Toolbar/>:<App/>);
import './styles/browser.css';
