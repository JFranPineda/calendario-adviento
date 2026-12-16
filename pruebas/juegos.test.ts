import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANCHA, ANGOSTA, EXTRA_ANCHA, EXTRA_ANGOSTA } from '../src/Caja';
import { falta } from '../src/comun';
import { SPRITE } from '../src/iconos';
import { configDe, JUEGOS, juego } from '../src/juegos';
import { limpiar, pares, soloLetras } from '../src/juegos/base';
import { crearDiferencias, crearIntruso, crearLuces, ventanaApagada } from '../src/juegos/logica';
import { armarSopa, letrasReveladas } from '../src/juegos/palabras';

const veces = (n: number, f: () => void) => { for (let i = 0; i < n; i++) f(); };
const SQL = readFileSync('supabase/setup.sql', 'utf8');

describe('la caja', () => {
  it.each([['ancha', ANCHA, 1, 25], ['celular', ANGOSTA, 1, 25], ['extra ancha', EXTRA_ANCHA, 26, 31], ['extra celular', EXTRA_ANGOSTA, 26, 31]] as const)('%s: cajones sin huecos ni choques', (_, p, a, z) => {
    expect(p.cajones.map((c) => c[0]).sort((x, y) => x - y)).toEqual(Array.from({ length: z - a + 1 }, (_, i) => a + i));
    const usado = new Map<string, number>(); // medias unidades: hay cajones de 2.5
    for (const [d, x, y, w, h] of p.cajones) for (let i = x * 2; i < (x + w) * 2; i++) for (let j = y * 2; j < (y + h) * 2; j++) {
      expect(usado.has(`${i},${j}`), `día ${d} choca con ${usado.get(`${i},${j}`)}`).toBe(false);
      usado.set(`${i},${j}`, d);
    }
    expect(usado.size).toBe(p.W * 2 * p.H * 2);
  });
});

describe('catálogo de juegos', () => {
  const semilla = [...SQL.matchAll(/\((\d+),'(\w+)'\)/g)].map((m) => [Number(m[1]), m[2]] as const);
  it('31 días, 31 juegos distintos, todos existen', () => {
    expect(semilla.map((s) => s[0])).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    expect(new Set(semilla.map((s) => s[1])).size).toBe(31);
    expect(new Set(JUEGOS.map((j) => j.id))).toEqual(new Set(semilla.map((s) => s[1])));
  });
  it('cada ícono existe en el sprite', () => { for (const j of JUEGOS) expect(SPRITE).toContain(`id="i-${j.icono}"`); });
});

describe('lo que Jesus escribe en el panel nunca rompe un juego', () => {
  const cfg = (id: string, c: Record<string, unknown>) => configDe(juego(id), c) as Record<string, any>;
  it('vacío vuelve al original', () => { for (const j of JUEGOS) expect(configDe(j, Object.fromEntries(j.campos.map((c) => [c.k, Array.isArray(c.def) ? ['', ' '] : ''])))).toEqual(configDe(j, {})); });
  it('números fuera de rango se ajustan', () => { expect(cfg('memoria', { parejas: 99 }).parejas).toBe(10); expect(cfg('memoria', { parejas: -1 }).parejas).toBe(3); expect(cfg('memoria', { parejas: 'x' }).parejas).toBe(6); });
  it('textos sin ninguna letra vuelven al original', () => {
    expect(cfg('sopa', { palabras: ['123', '!!'] }).palabras).toEqual(cfg('sopa', {}).palabras);
    expect(cfg('anagrama', { palabras: ['| solo pista', '99 | x'] }).palabras).toEqual(cfg('anagrama', {}).palabras);
    expect(cfg('acrostico', { filas: ['?? | x'] }).filas).toEqual(cfg('acrostico', {}).filas);
    expect(cfg('ahorcado', { palabra: '2024' }).palabra).toBe('STILETTO');
    expect(cfg('mensaje', { mensaje: '<3 <3' }).mensaje).toBe(cfg('mensaje', {}).mensaje);
    expect(cfg('palabra', { palabra: '---' }).palabra).toBe('NARDO');
    expect(cfg('caja', { codigo: 'amor' }).codigo).toBe('2512');
  });
  it('descarta solo las líneas malas y conserva las buenas', () => expect(cfg('sopa', { palabras: ['AMOR', '', '12'] }).palabras).toEqual(['AMOR']));
  it('una nota repetida en dos niveles queda en uno solo', () => {
    const c = cfg('notas', { salida: ['Vainilla', 'Limón'], corazon: ['vainilla ', 'Rosa'], fondo: ['Rosa', 'Cacao'] });
    expect([...c.salida, ...c.corazon, ...c.fondo]).toEqual(['Vainilla', 'Limón', 'Rosa', 'Cacao']);
  });
  it('tildes, eñes y espacios', () => { expect(soloLetras('  Ñandú, café! ')).toBe('ÑANDUCAFE'); expect(limpiar('Año')).toBe('AÑO'); expect(pares(['Amor | mi | pista'])).toEqual([{ palabra: 'AMOR', pista: 'mi | pista' }]); });
});

describe('todo juego generado se puede ganar', () => {
  it('sopa: todas las palabras quedan dentro', () => {
    for (const l of [['JAZMIN', 'TONKA', 'CACAO', 'NARDO', 'ROSA', 'CEDRO'], ['ARREPENTIMIENTO', 'SI'], ['AMOR', 'ROMA', 'MORA', 'RAMO', 'OMAR']]) veces(20, () => {
      const { n, g } = armarSopa(l);
      for (const w of l) expect(g.some((_, i) => [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dx, dy]) => [...w].every((c, k) => { const x = (i % n) + dx * k, y = Math.floor(i / n) + dy * k; return x >= 0 && x < n && y >= 0 && y < n && g[y * n + x] === c; }))), w).toBe(true);
    });
  });
  it('luces: nunca empieza ya resuelto', () => { for (let pasos = 2; pasos <= 8; pasos++) veces(3000, () => { const s = crearLuces(pasos); expect(Array.from({ length: 16 }, (_, i) => ventanaApagada(s, i)).some(Boolean)).toBe(true); }); });
  it('mensaje: siempre queda al menos una letra por descubrir', () => { for (const m of ['AAA', 'SI', 'TE AMO', 'CONTIGO CUALQUIER LUGAR ES MI FAVORITO']) veces(50, () => { const l = [...new Set(soloLetras(m))]; expect(letrasReveladas(l).length).toBeLessThan(l.length); }); });
  // Girar 180° una estrella o teñir una flor blanca no se nota: el juego sería injusto.
  const SIMETRICOS = ['estrella', 'capsula', 'patineta'], SIN_COLOR = ['flor', 'copa', 'estrella', 'patineta'];
  it('diferencias: las cinco se notan a simple vista', () => veces(400, () => {
    const { base, malas } = crearDiferencias();
    expect(malas.size).toBe(5);
    for (const [i, m] of malas) {
      const ic = base.get(i)!.ic;
      if (m.tipo === 'giro') expect(SIMETRICOS).not.toContain(ic);
      if (m.tipo === 'color') expect(SIN_COLOR).not.toContain(ic);
      if (m.tipo === 'otro') expect(m.ic).not.toBe(ic);
    }
    expect(new Set([...malas.values()].map((m) => m.tipo)).size).toBe(5);
  }));
  it('intruso: el distinto se nota', () => { for (let r = 0; r < 12; r++) veces(100, () => { const t = crearIntruso(r); expect(t.i).toBeLessThan(t.lado ** 2); expect(t.otro).not.toBe(t.base); if (t.tipo === 'color') expect(SIN_COLOR).not.toContain(t.base); if (t.tipo === 'giro') expect(SIMETRICOS).not.toContain(t.base); }); });
});

describe('textos', () => {
  it('cuenta regresiva', () => { expect(falta(30_000)).toBe('1m'); expect(falta(3 * 3600_000 + 5 * 60_000)).toBe('3h 5m'); expect(falta(49 * 3600_000)).toBe('2d 1h'); });
  it('la sorpresa no se adelanta', () => { for (const f of ['index.html', 'public/manifest.webmanifest', 'src/App.tsx']) expect(readFileSync(f, 'utf8')).not.toMatch(/treinta y un|hasta el 31|31 d[ií]as/i); });
});
