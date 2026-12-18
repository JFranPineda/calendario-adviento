import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { elegirDias, INTACTOS } from '../scripts/dias.mjs';
import { DIAS_CON_CUPON, nombrarDias } from '../src/fechas';

const lee = (f: string) => readFileSync(f, 'utf8');
it('ningún texto dice que los cupones son de los viernes: el 31 cae jueves', () => { for (const f of ['src/App.tsx', 'src/Dia.tsx', 'src/Panel.tsx', 'src/Caja.tsx', 'README.md']) expect(lee(f), f).not.toMatch(/viernes/i); });
it('lo que ve Valia no menciona que hay cupón el 31', () => { for (const f of ['src/App.tsx', 'src/Dia.tsx', 'src/Caja.tsx']) expect(lee(f), f).not.toMatch(/25 y 31|día 31/i); });

// Cupones: los viernes, el 31, el 14 y el 16 y, desde la semana del 21, también lunes y martes.
const semana = (d: number) => new Date(Date.UTC(2026, 11, d)).getUTCDay(); // 1 lunes, 2 martes, 5 viernes
it('todos los viernes traen cupón', () => { for (let d = 1; d <= 31; d++) if (semana(d) === 5) expect(DIAS_CON_CUPON, `día ${d}`).toContain(d); });
it('lunes y martes traen cupón desde el 21; antes, solo el lunes 14', () => { for (let d = 1; d <= 31; d++) if ([1, 2].includes(semana(d))) expect(DIAS_CON_CUPON.includes(d), `día ${d}`).toBe(d >= 21 || d === 14); });
it('el miércoles 16 también trae, y ningún otro día de semana suelto', () => { for (let d = 1; d <= 31; d++) if ([0, 3, 4, 6].includes(semana(d))) expect(DIAS_CON_CUPON.includes(d), `día ${d}`).toBe(d === 16 || d === 31); });
it('el 31 sigue trayendo cupón y nada más se agrega', () => expect(DIAS_CON_CUPON).toEqual([4, 11, 14, 16, 18, 21, 22, 25, 28, 29, 31]));
it('la base usa exactamente las mismas fechas', () => expect(lee('supabase/setup.sql').match(/select p_dia in \(([^)]*)\)/)?.[1]).toBe(DIAS_CON_CUPON.join(', ')));
it('el panel las nombra bien', () => { expect(nombrarDias(DIAS_CON_CUPON)).toBe('4, 11, 14, 16, 18, 21, 22, 25, 28, 29 y 31'); expect(lee('src/Panel.tsx')).not.toMatch(/Los días 4, 11/); });

// Fotos que Jesus pidió no tocar.
const plan = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [String(i + 1), [`f${i + 1}.jpeg`, 'x']]));
const todos = Object.keys(plan).map(Number);
it('las fotos intocables son exactamente las de la lista', () => expect(INTACTOS).toEqual([1, 3, 5, 10, 22, 24, 25, 31]));
it('reemplazar días sueltos toca solo esos', () => expect(elegirDias({ plan, conFoto: todos, args: ['--dias', '2,7,30'] })).toEqual([2, 7, 30]));
it('pedir un día intocable se niega completo, sin hacer el resto', () => { for (const d of INTACTOS) expect(() => elegirDias({ plan, conFoto: todos, args: ['--dias', `2,${d}`] })).toThrow(new RegExp(`${d}`)); });
it('--forzar reemplaza todo menos las intocables', () => { const r = elegirDias({ plan, conFoto: todos, args: ['--forzar'] }); expect(r).toHaveLength(23); expect(r.filter((d: number) => INTACTOS.includes(d))).toEqual([]); });
it('un día intocable sin foto sí se puede llenar', () => expect(elegirDias({ plan, conFoto: todos.filter((d) => d !== 5), args: [] })).toEqual([5]));
it('sin argumentos solo llena los vacíos', () => { expect(elegirDias({ plan, conFoto: todos, args: [] })).toEqual([]); expect(elegirDias({ plan, conFoto: [1, 2], args: [] })).toHaveLength(29); });
it('días mal escritos se rechazan', () => { for (const a of ['', '0', '32', 'dos', '2,,3']) expect(() => elegirDias({ plan, conFoto: todos, args: ['--dias', a] }), a).toThrow(); expect(() => elegirDias({ plan, conFoto: todos, args: ['--dia', '2'] })).toThrow(); });
