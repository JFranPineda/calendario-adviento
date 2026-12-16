import { expect, it } from 'vitest';
import { folio, laJugadora } from '../src/comun';

const p = (usuario: string, rol: string) => ({ usuario, rol });
it('el panel muestra a Valia aunque haya una cuenta demo', () => {
  expect(laJugadora([p('demo', 'jugadora'), p('jesus', 'admin'), p('valia', 'jugadora')])?.usuario).toBe('valia');
  expect(laJugadora([p('jesus', 'admin'), p('otra', 'jugadora')])?.usuario).toBe('otra');
  expect(laJugadora([p('jesus', 'admin')])).toBeUndefined();
});
it('el número del cupón depende del día: las pruebas de demo no gastan números de Valia', () => {
  expect(folio({ dia: 4 }, { anio: 2026 })).toBe('N° 2026-1204');
  expect(folio({ dia: 25 }, { anio: 2026 })).toBe('N° 2026-1225');
});
