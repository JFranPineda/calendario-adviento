import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bodoni-moda/index.css';
import '@fontsource-variable/bodoni-moda/wght-italic.css';
import '@fontsource-variable/figtree/index.css';
import './estilos.css';
import './juegos.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
