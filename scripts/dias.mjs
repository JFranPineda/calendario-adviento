// Qué días cambia subir-fotos.mjs.
/** Fotos que Jesus pidió conservar sí o sí. Solo se suben si el día está vacío. */
export const INTACTOS = [1, 3, 5, 10, 22, 24, 25, 31];

/**
 * Sin argumentos: los días sin foto. --dias 2,7: solo esos, reemplazando. --forzar: todos menos los intactos.
 * @param {{ plan: Record<string, unknown>, conFoto: number[], args: string[] }} o
 * @returns {number[]}
 */
export function elegirDias({ plan, conFoto, args }) {
  const todos = Object.keys(plan).map(Number), vacios = todos.filter((d) => !conFoto.includes(d)), [modo, lista] = args;
  if (!args.length) return vacios;
  if (modo === '--forzar' && args.length === 1) return todos.filter((d) => !INTACTOS.includes(d) || vacios.includes(d));
  if (modo !== '--dias' || args.length !== 2) throw new Error('Opciones: --dias 2,7,8 o --forzar');
  const dias = lista.split(',').map((x) => (/^\d+$/.test(x.trim()) ? Number(x) : NaN));
  if (dias.some((d) => !todos.includes(d))) throw new Error(`Días mal escritos: "${lista}"`);
  const prohibidos = dias.filter((d) => INTACTOS.includes(d) && !vacios.includes(d));
  if (prohibidos.length) throw new Error(`No se tocan las fotos de los días ${prohibidos.join(', ')}. No cambié nada.`);
  return dias;
}
