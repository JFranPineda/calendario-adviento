// Días de diciembre que traen cupón. La base usa la misma lista (privado.trae_cupon en supabase/setup.sql).
// Todos los viernes, el 31 y, desde el 14, también lunes y miércoles.
export const DIAS_CON_CUPON = [4, 11, 14, 16, 18, 21, 23, 25, 28, 30, 31];

export const nombrarDias = (l: number[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);
