import { expect, it } from 'vitest';
import { folio, laJugadora, proximos, seAbren } from '../src/comun';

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

const H = 3600_000, d = (dia: number, abre: string | null, abierto = false) => ({ dia, abre, abierto });
const AHORA = Date.parse('2026-12-17T04:00:00Z'), M17 = '2026-12-17T05:00:00+00:00', M18 = '2026-12-18T05:00:00+00:00', M19 = '2026-12-19T05:00:00+00:00';
it('la cuenta regresiva junta los cajones que se abren a la vez', () => {
  expect(proximos([d(6, '2026-12-06T05:00:00Z', true), d(7, M17), d(8, M17), d(13, M17), d(14, M18), d(19, M19)], AHORA)).toEqual({ dias: [7, 8, 13], abre: AHORA + H });
});
it('elige lo más cercano aunque esté en un cajón posterior', () => expect(proximos([d(7, M19), d(9, M18)], AHORA)?.dias).toEqual([9]));
it('un cajón cerrado a mano no se anuncia', () => { expect(proximos([d(17, null), d(19, M19)], AHORA)?.dias).toEqual([19]); expect(proximos([d(17, null)], AHORA)).toBeNull(); });
it('un cajón con fecha pasada que sigue cerrado no se anuncia', () => expect(proximos([d(7, '2026-12-07T05:00:00Z')], AHORA)).toBeNull());
it('lo dice en singular, en rango o en lista', () => {
  expect(seAbren([17])).toBe('El cajón 17 se abre');
  expect(seAbren([7, 8, 9, 10, 11, 12, 13])).toBe('Los cajones 7 al 13 se abren');
  expect(seAbren([7, 8])).toBe('Los cajones 7 y 8 se abren');
  expect(seAbren([7, 9, 12])).toBe('Los cajones 7, 9 y 12 se abren');
});
