// Días de diciembre que traen cupón. La base usa la misma lista (privado.trae_cupon en supabase/setup.sql).
// Viernes, el 14, el 16 y el 31; desde la semana del 21, también lunes y martes.
export const DIAS_CON_CUPON = [4, 11, 14, 16, 18, 21, 22, 25, 28, 29, 31];

export const nombrarDias = (l: number[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);
