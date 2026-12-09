import { render } from 'preact';
import './ui/stylePx';
import { registerSW } from 'virtual:pwa-register';
import './styles/base.css';
import './styles/screens.css';
import './styles/ambientes.css';
import { App } from './app';
import { initSession } from './state/store';

initSession();
render(<App />, document.getElementById('app')!);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  registerSW({ immediate: true });
}
