// Abre la app en Chrome o en WebKit (motor de Safari) con perfil de iPhone, contra el Supabase LOCAL.
//   MOTOR=chrome | iphone13 | plus | mini      WEBKIT_EXE=ruta (opcional)
import { chromium, devices, webkit } from 'playwright-core';

const { MOTOR = 'chrome', WEBKIT_EXE, CLAVE_JESUS = 'solo-local-123', CLAVE_VALIA = 'solo-local-123', URL_APP = 'http://localhost:5199/' } = process.env;
const EQUIPOS = { iphone13: 'iPhone 13', plus: 'iPhone 14 Plus', mini: 'iPhone 13 Mini' };

export async function abrir({ usuario = 'valia', motor = MOTOR } = {}) {
  const movil = EQUIPOS[motor];
  const b = movil ? await webkit.launch({ executablePath: WEBKIT_EXE }) : await chromium.launch({ channel: 'chrome' });
  const p = await (await b.newContext(movil ? { ...devices[movil], locale: 'es-PE' } : { viewport: { width: 1280, height: 900 } })).newPage();
  p.errores = [];
  p.on('pageerror', (e) => p.errores.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/youtube\.com|doubleclick|googlevideo/.test(m.text() + m.location().url) && p.errores.push(m.text())); // ruido propio de YouTube
  await p.addInitScript(() => sessionStorage.setItem('caja', 'abierta'));
  await p.goto(URL_APP);
  await p.fill('[name=username]', usuario);
  await p.fill('[name=password]', usuario === 'jesus' ? CLAVE_JESUS : CLAVE_VALIA);
  await p.click('form .btn');
  await p.waitForSelector('.titular');
  return { b, p };
}
