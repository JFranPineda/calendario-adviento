import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, mensaje, mini, ok, sb, subirFoto, tabla, urlsFotos, type Ajustes, type Cupon, type DiaAdmin, type Oferta, type Perfil, type Permiso, type Pregunta } from './api';
import { idYoutube, partirCancion, unirCancion } from './cancion';
import { laJugadora, useAviso } from './comun';
import { DIAS_CON_CUPON, nombrarDias } from './fechas';
import { JUEGOS, juego } from './juegos';
import type { Campo } from './juegos/base';

type Seccion = 'dias' | 'fotos' | 'preguntas' | 'cupones' | 'progreso' | 'cuentas' | 'ajustes';
const SECCIONES: [Seccion, string][] = [['dias', 'Días y juegos'], ['fotos', 'Fotos'], ['preguntas', 'Preguntas'], ['cupones', 'Cupones'], ['progreso', 'Progreso'], ['cuentas', 'Cuentas'], ['ajustes', 'Textos']];

/** Ejecuta un guardado y avisa cómo salió. */
function useGuardar() {
  const aviso = useAviso();
  const [ocupado, setOcupado] = useState(false);
  const guardar = useCallback(async (f: () => Promise<unknown>, bien = 'Guardado') => {
    setOcupado(true);
    try { await f(); aviso(bien); return true; } catch (e) { aviso(mensaje(e), 'mal'); return false; } finally { setOcupado(false); }
  }, [aviso]);
  return { guardar, ocupado };
}
function useTabla<T>(nombre: string, orden: string) {
  const [filas, setFilas] = useState<T[] | null>(null);
  const aviso = useAviso();
  const recargar = useCallback(async () => { try { setFilas(await tabla<T>(nombre, orden)); } catch (e) { aviso(mensaje(e), 'mal'); setFilas((f) => f ?? []); } }, [nombre, orden, aviso]);
  useEffect(() => { void recargar(); }, [recargar]);
  return [filas, recargar] as const;
}
const Campo_ = ({ l, ayuda, children }: { l: string; ayuda?: string; children: ReactNode }) => <label className="campo"><span>{l}</span>{children}{ayuda && <small>{ayuda}</small>}</label>;
const limaHoy = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
const Cargando = () => <p className="tenue">Cargando…</p>;

function CampoJuego({ c, v, cambio }: { c: Campo; v: unknown; cambio: (v: unknown) => void }) {
  if (c.t === 'numero') return <Campo_ l={c.l} ayuda={`Entre ${c.min} y ${c.max}. Original: ${c.def}.`}><input type="number" min={c.min} max={c.max} value={String(v ?? c.def)} onChange={(e) => cambio(e.target.value === '' ? '' : Number(e.target.value))} /></Campo_>;
  if (c.t === 'texto') return <Campo_ l={c.l} ayuda={c.ayuda}><input value={String(v ?? c.def)} onChange={(e) => cambio(e.target.value)} /></Campo_>;
  const l = (Array.isArray(v) ? v : (c.def as string[])) as string[];
  return <Campo_ l={c.l} ayuda={c.t === 'pares' ? 'Una por línea, así: PALABRA | pista' : 'Una por línea.'}><textarea rows={Math.max(3, l.length + 1)} value={l.join('\n')} onChange={(e) => cambio(e.target.value.split('\n'))} /></Campo_>;
}

function Dias({ probar, cambio }: { probar: (n: number) => void; cambio: () => void }) {
  const [dias, recargar] = useTabla<DiaAdmin>('dias', 'dia');
  const [n, setN] = useState(1);
  const [b, setB] = useState<DiaAdmin | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const { guardar, ocupado } = useGuardar();
  const original = dias?.find((d) => d.dia === n);
  useEffect(() => { if (original) setB(original); }, [original]);
  useEffect(() => { const f = (dias ?? []).flatMap((d) => (d.foto ? [mini(d.foto)] : [])); if (f.length) urlsFotos(f).then(setUrls, () => {}); }, [dias]);
  if (!dias || !b) return <Cargando />;
  const cancion = partirCancion(b.cancion_titulo);
  const apertura = b.estado === 'auto' && b.abre_el ? 'fecha' : b.estado;
  const abrirCon = (v: string) => setB({ ...b, estado: v === 'fecha' ? 'auto' : (v as DiaAdmin['estado']), ...(v === 'fecha' ? { abre_el: limaHoy() } : b.abre_el ? { abre_el: null } : {}) });
  const j = juego(b.juego), sucio = JSON.stringify(b) !== JSON.stringify(original);
  const repetido = dias.filter((d) => d.juego === b.juego && d.dia !== b.dia).map((d) => d.dia);
  const salvar = () => guardar(async () => { const { dia, ...r } = b; await ok(sb.from('dias').update(r).eq('dia', dia)); await recargar(); cambio(); }, `Día ${b.dia} guardado`);
  const url = b.foto ? urls[mini(b.foto)] : undefined;
  return (
    <div className="p-dias">
      <div className="tira" role="group" aria-label="Elegir día">{dias.map((d) => <button key={d.dia} aria-pressed={d.dia === n} title={juego(d.juego).nombre} className={d.foto ? '' : 'falta'} onClick={() => { if (!sucio || confirm('Hay cambios sin guardar en este día. ¿Descartarlos?')) { setN(d.dia); setB(d); } }}>{d.dia}</button>)}</div>
      <p className="tenue">Los días con borde punteado todavía no tienen foto.</p>
      <div className="tarjeta">
        <h3>Día {b.dia}</h3>
        <div className="dos-col">
          <div>
            <Campo_ l="Juego" ayuda={repetido.length ? `Este juego también está en el día ${repetido.join(', ')}.` : undefined}><select value={b.juego} onChange={(e) => setB({ ...b, juego: e.target.value, config: {} })}>{JUEGOS.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo_>
            {j.campos.map((c) => <CampoJuego key={j.id + c.k} c={c} v={b.config[c.k]} cambio={(v) => setB({ ...b, config: { ...b.config, [c.k]: v } })} />)}
            <Campo_ l="Apertura"><select value={apertura} onChange={(e) => abrirCon(e.target.value)}><option value="auto">Automática, según la fecha</option><option value="fecha">En la fecha que yo elija</option><option value="abierto">Abierto desde ya</option><option value="cerrado">Cerrado hasta que yo lo cambie</option></select></Campo_>
            {apertura === 'fecha' && <Campo_ l="Se abre el" ayuda="A medianoche, hora de Lima. Valia ve la cuenta regresiva."><input type="date" required value={b.abre_el ?? ''} onChange={(e) => e.target.value && setB({ ...b, abre_el: e.target.value })} /></Campo_>}
            {apertura === 'cerrado' && <p className="tenue">No se abrirá solo, aunque llegue su fecha.</p>}
          </div>
          <div>
            {url ? <div className="encuadre"><img className="previa" src={url} alt="" /><div><span className="recorte"><img src={url} alt="" style={{ objectPosition: `50% ${b.foco}%` }} /></span><Campo_ l="Encuadre en el cajón" ayuda="Mueve hasta que se vean bien las caras."><input type="range" min={0} max={100} value={b.foco} onChange={(e) => setB({ ...b, foco: Number(e.target.value) })} /></Campo_></div></div> : <p className="tenue">Sin foto. Asígnala en la pestaña Fotos.</p>}
            <Campo_ l="Título de la foto"><input value={b.foto_titulo} onChange={(e) => setB({ ...b, foto_titulo: e.target.value })} /></Campo_>
            <Campo_ l="Mensaje para Valia"><textarea rows={3} value={b.foto_mensaje} onChange={(e) => setB({ ...b, foto_mensaje: e.target.value })} /></Campo_>
            <Campo_ l="Canción del día (opcional)"><input placeholder="Nombre del tema" value={cancion.tema} onChange={(e) => setB({ ...b, cancion_titulo: unirCancion(e.target.value, cancion.artista) })} /></Campo_>
            <Campo_ l="Artista"><input placeholder="Quién la canta" value={cancion.artista} onChange={(e) => setB({ ...b, cancion_titulo: unirCancion(cancion.tema, e.target.value) })} /></Campo_>
            <Campo_ l="Enlace de YouTube Music" ayuda={!b.cancion_url.trim() ? undefined : idYoutube(b.cancion_url) ? 'Valia la escucha sin salir del calendario.' : 'No es una canción de YouTube: Valia verá un botón que abre el enlace en otra página.'}><input type="url" placeholder="https://music.youtube.com/watch?v=…" value={b.cancion_url} onChange={(e) => setB({ ...b, cancion_url: e.target.value })} /></Campo_>
          </div>
        </div>
        <div className="fila-btn"><button className="btn" disabled={!sucio || ocupado} onClick={() => void salvar()}>Guardar día {b.dia}</button><button className="btn suave" disabled={sucio} onClick={() => probar(b.dia)}>Probar este juego</button></div>
      </div>
    </div>
  );
}

function Fotos({ cambio }: { cambio: () => void }) {
  const [dias, recargar] = useTabla<DiaAdmin>('dias', 'dia');
  const [rutas, setRutas] = useState<string[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [avance, setAvance] = useState('');
  const { guardar, ocupado } = useGuardar();
  const listar = useCallback(async () => {
    const l = await ok(sb.storage.from('fotos').list('', { limit: 1000, sortBy: { column: 'created_at', order: 'asc' } }));
    const r = (l ?? []).map((x) => x.name).filter((x) => x.endsWith('.jpg') && !x.endsWith('_mini.jpg'));
    setRutas(r);
    if (r.length) setUrls(await urlsFotos(r.map(mini)));
    return r;
  }, []);
  useEffect(() => { void guardar(listar, 'Fotos al día'); }, []);
  if (!dias || !rutas) return <Cargando />;
  const de = (r: string) => dias.find((d) => d.foto === r)?.dia;
  const asignar = (r: string, n: number) => guardar(async () => {
    if (de(r)) await ok(sb.from('dias').update({ foto: null }).eq('foto', r));
    if (n) await ok(sb.from('dias').update({ foto: r }).eq('dia', n));
    await recargar(); cambio();
  }, n ? `Foto puesta en el día ${n}` : 'Foto sin día');
  const subir = (l: File[]) => guardar(async () => {
    try { for (let i = 0; i < l.length; i++) { setAvance(`Subiendo ${i + 1} de ${l.length}…`); await subirFoto(l[i]); } } finally { setAvance(''); await listar(); }
  }, `${l.length} ${l.length === 1 ? 'foto subida' : 'fotos subidas'}`);
  const libres = rutas.filter((r) => !de(r)), vacios = dias.filter((d) => !d.foto);
  return (
    <div>
      <div className="fila-btn izq">
        <label className="btn">{avance || 'Subir fotos'}<input type="file" accept="image/*" multiple hidden disabled={ocupado} onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; if (l.length) void subir(l); }} /></label>
        <button className="btn suave" disabled={ocupado || !libres.length || !vacios.length} onClick={() => void guardar(async () => { for (let i = 0; i < Math.min(libres.length, vacios.length); i++) await ok(sb.from('dias').update({ foto: libres[i] }).eq('dia', vacios[i].dia)); await recargar(); cambio(); }, 'Fotos repartidas')}>Repartir en días vacíos</button>
      </div>
      <p className="tenue">{rutas.length} fotos, {libres.length} sin día. {vacios.length ? `Días sin foto: ${vacios.map((d) => d.dia).join(', ')}.` : 'Todos los días tienen foto.'} Cada foto la ve solo quien gana su día.</p>
      <div className="p-fotos">{rutas.map((r) => (
        <figure key={r}>
          <img src={urls[mini(r)]} alt="" loading="lazy" />
          <select aria-label="Día de esta foto" value={de(r) ?? 0} disabled={ocupado} onChange={(e) => void asignar(r, Number(e.target.value))}><option value={0}>Sin día</option>{dias.map((d) => <option key={d.dia} value={d.dia}>Día {d.dia}{d.foto && d.foto !== r ? ' (reemplaza)' : ''}</option>)}</select>
          <button className="enlace" disabled={ocupado} onClick={() => confirm('¿Borrar esta foto para siempre?') && void guardar(async () => { await ok(sb.from('dias').update({ foto: null }).eq('foto', r)); await ok(sb.storage.from('fotos').remove([r, mini(r)])); await recargar(); await listar(); cambio(); }, 'Foto borrada')}>Borrar</button>
        </figure>))}</div>
    </div>
  );
}

function EditorPregunta({ p, listo, cancelar }: { p: Partial<Pregunta>; listo: () => void; cancelar?: () => void }) {
  const vacia = { tema: 'Carolina Herrera', texto: '', opciones: ['', '', '', ''], correcta: 0, explicacion: '', activa: true };
  const [b, setB] = useState({ ...vacia, ...p });
  const { guardar, ocupado } = useGuardar();
  const salvar = async () => {
    const correcta = b.opciones[b.correcta]?.trim(), opciones = b.opciones.map((o) => o.trim()).filter(Boolean);
    if (await guardar(async () => {
      if (!b.texto.trim()) throw new Error('Escribe la pregunta');
      if (opciones.length < 2) throw new Error('Pon al menos dos opciones');
      if (!correcta) throw new Error('Marca cuál es la respuesta correcta');
      const fila = { tema: b.tema.trim() || 'General', texto: b.texto.trim(), opciones, correcta: opciones.indexOf(correcta), explicacion: b.explicacion, activa: b.activa };
      await ok(p.id ? sb.from('preguntas').update(fila).eq('id', p.id) : sb.from('preguntas').insert(fila));
    }, 'Pregunta guardada')) listo();
  };
  return (
    <div className="tarjeta">
      <Campo_ l="Pregunta"><textarea rows={2} value={b.texto} onChange={(e) => setB({ ...b, texto: e.target.value })} /></Campo_>
      <fieldset><legend>Opciones. Marca la correcta.</legend>
        {b.opciones.map((o, i) => <div key={i} className="opcion"><input type="radio" name={`c${p.id ?? 'n'}`} aria-label={`La opción ${i + 1} es correcta`} checked={b.correcta === i} onChange={() => setB({ ...b, correcta: i })} /><input aria-label={`Opción ${i + 1}`} value={o} onChange={(e) => setB({ ...b, opciones: b.opciones.map((x, k) => (k === i ? e.target.value : x)) })} /></div>)}
        {b.opciones.length < 6 && <button type="button" className="enlace" onClick={() => setB({ ...b, opciones: [...b.opciones, ''] })}>Agregar opción</button>}
      </fieldset>
      <Campo_ l="Dato que aparece al responder"><input value={b.explicacion} onChange={(e) => setB({ ...b, explicacion: e.target.value })} /></Campo_>
      <Campo_ l="Tema" ayuda="Sirve para armar un juego solo con un tema, por ejemplo Nosotros."><input value={b.tema} onChange={(e) => setB({ ...b, tema: e.target.value })} /></Campo_>
      <label className="check"><input type="checkbox" checked={b.activa} onChange={(e) => setB({ ...b, activa: e.target.checked })} /> Activa</label>
      <div className="fila-btn"><button className="btn" disabled={ocupado} onClick={() => void salvar()}>Guardar pregunta</button>{cancelar && <button className="btn suave" onClick={cancelar}>Cancelar</button>}</div>
    </div>
  );
}
function Preguntas() {
  const [l, recargar] = useTabla<Pregunta>('preguntas', 'id');
  const [ed, setEd] = useState<number | 'nueva' | null>(null);
  const { guardar } = useGuardar();
  if (!l) return <Cargando />;
  const listo = () => { setEd(null); void recargar(); };
  return (
    <div>
      <div className="fila-btn izq"><button className="btn" onClick={() => setEd('nueva')}>Nueva pregunta</button></div>
      <p className="tenue">{l.filter((p) => p.activa).length} activas. Aparecen en los días con el juego "¿Cuánto sabes?".</p>
      {ed === 'nueva' && <EditorPregunta p={{}} listo={listo} cancelar={() => setEd(null)} />}
      <ul className="p-lista">{l.map((p) => ed === p.id ? <li key={p.id}><EditorPregunta p={p} listo={listo} cancelar={() => setEd(null)} /></li> : (
        <li key={p.id} className={'fila ' + (p.activa ? '' : 'apagada')}>
          <div><strong>{p.texto}</strong><small>{p.tema} · Respuesta: {p.opciones[p.correcta]}{p.activa ? '' : ' · inactiva'}</small></div>
          <button className="enlace" onClick={() => setEd(p.id)}>Editar</button>
          <button className="enlace" onClick={() => confirm('¿Borrar esta pregunta?') && void guardar(async () => { await ok(sb.from('preguntas').delete().eq('id', p.id)); await recargar(); }, 'Pregunta borrada')}>Borrar</button>
        </li>))}</ul>
    </div>
  );
}

function EditorCupon({ c, listo, cancelar }: { c: Partial<Cupon>; listo: () => void; cancelar: () => void }) {
  const [b, setB] = useState({ emoji: '🎁', titulo: '', detalle: '', activo: true, ...c });
  const { guardar, ocupado } = useGuardar();
  const salvar = async () => { if (await guardar(async () => {
    if (!b.titulo.trim()) throw new Error('Ponle un título al cupón');
    const fila = { emoji: b.emoji.trim() || '🎁', titulo: b.titulo.trim(), detalle: b.detalle.trim(), activo: b.activo };
    await ok(c.id ? sb.from('cupones').update(fila).eq('id', c.id) : sb.from('cupones').insert(fila));
  }, 'Cupón guardado')) listo(); };
  return (
    <div className="tarjeta">
      <div className="emoji-titulo"><Campo_ l="Emoji"><input value={b.emoji} onChange={(e) => setB({ ...b, emoji: e.target.value })} /></Campo_><Campo_ l="Título"><input value={b.titulo} onChange={(e) => setB({ ...b, titulo: e.target.value })} /></Campo_></div>
      <Campo_ l="Detalle"><textarea rows={2} value={b.detalle} onChange={(e) => setB({ ...b, detalle: e.target.value })} /></Campo_>
      <label className="check"><input type="checkbox" checked={b.activo} onChange={(e) => setB({ ...b, activo: e.target.checked })} /> Entra al sorteo</label>
      <div className="fila-btn"><button className="btn" disabled={ocupado} onClick={() => void salvar()}>Guardar cupón</button><button className="btn suave" onClick={cancelar}>Cancelar</button></div>
    </div>
  );
}
function Cupones() {
  const [l, recargar] = useTabla<Cupon>('cupones', 'id');
  const [ed, setEd] = useState<number | 'nuevo' | null>(null);
  const { guardar } = useGuardar();
  if (!l) return <Cargando />;
  const listo = () => { setEd(null); void recargar(); }, activos = l.filter((c) => c.activo).length;
  return (
    <div>
      <div className="fila-btn izq"><button className="btn" onClick={() => setEd('nuevo')}>Nuevo cupón</button></div>
      <p className="tenue">Los días {nombrarDias(DIAS_CON_CUPON)} salen 3 al azar de los {activos} activos y Valia se queda con uno. {activos < 3 && 'Activa al menos 3 para que salgan completos. '}Los que ya ganó no cambian si editas o borras aquí.</p>
      {ed === 'nuevo' && <EditorCupon c={{}} listo={listo} cancelar={() => setEd(null)} />}
      <ul className="p-lista">{l.map((c) => ed === c.id ? <li key={c.id}><EditorCupon c={c} listo={listo} cancelar={() => setEd(null)} /></li> : (
        <li key={c.id} className={'fila ' + (c.activo ? '' : 'apagada')}>
          <span className="emoji">{c.emoji}</span><div><strong>{c.titulo}</strong><small>{c.detalle}{c.activo ? '' : ' · fuera del sorteo'}</small></div>
          <button className="enlace" onClick={() => setEd(c.id)}>Editar</button>
          <button className="enlace" onClick={() => confirm('¿Borrar este cupón?') && void guardar(async () => { await ok(sb.from('cupones').delete().eq('id', c.id)); await recargar(); }, 'Cupón borrado')}>Borrar</button>
        </li>))}</ul>
    </div>
  );
}

function Progreso({ cambio }: { cambio: () => void }) {
  const [perfiles] = useTabla<Perfil>('perfiles', 'rol');
  const [prog, recProg] = useTabla<{ usuario: string; dia: number; completado_en: string }>('progreso', 'dia');
  const [ofertas, recOf] = useTabla<Oferta>('ofertas', 'dia');
  const [quien, setQuien] = useState<string | null>(null);
  const { guardar, ocupado } = useGuardar();
  if (!perfiles || !prog || !ofertas) return <Cargando />;
  const id = quien ?? laJugadora(perfiles)?.id ?? perfiles[0]?.id;
  const suyo = new Map(prog.filter((p) => p.usuario === id).map((p) => [p.dia, p])), vales = ofertas.filter((o) => o.usuario === id);
  const nombre = perfiles.find((p) => p.id === id)?.nombre;
  const hacer = (f: () => Promise<unknown>, m: string) => void guardar(async () => { await f(); await Promise.all([recProg(), recOf()]); cambio(); }, m);
  return (
    <div>
      <Campo_ l="Cuenta"><select value={id} onChange={(e) => setQuien(e.target.value)}>{perfiles.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></Campo_>
      <p className="tenue">{nombre} ganó {suyo.size} de 31 días. Toca un día para darlo por ganado o quitarlo.</p>
      <div className="tira">{Array.from({ length: 31 }, (_, i) => i + 1).map((d) => { const p = suyo.get(d); return <button key={d} disabled={ocupado} aria-pressed={!!p} title={p ? `Ganado el ${new Date(p.completado_en).toLocaleString('es-PE')}` : 'Sin ganar'}
        onClick={() => p ? confirm(`¿Quitar el día ${d}? También se borra su cupón, si tiene.`) && hacer(async () => { await ok(sb.from('ofertas').delete().match({ usuario: id, dia: d })); await ok(sb.from('progreso').delete().match({ usuario: id, dia: d })); }, `Día ${d} reiniciado`) : hacer(() => ok(sb.from('progreso').insert({ usuario: id, dia: d })), `Día ${d} ganado`)}>{d}</button>; })}</div>
      <h3>Cupones de {nombre}</h3>
      {!vales.length && <p className="tenue">Todavía no tiene cupones.</p>}
      <ul className="p-lista">{vales.map((o) => { const c = o.elegido === null ? null : o.opciones[o.elegido]; return (
        <li key={o.dia} className="fila"><span className="emoji">{c?.emoji ?? '❔'}</span><div><strong>{c?.titulo ?? `Por elegir: ${o.opciones.map((x) => x.titulo).join(' o ')}`}</strong><small>Día {o.dia}{o.canjeado_en ? ` · canjeado el ${new Date(o.canjeado_en).toLocaleDateString('es-PE')}` : c ? ' · sin canjear' : ''}</small></div>
          {c && <button className="enlace" onClick={() => hacer(() => ok(sb.from('ofertas').update({ canjeado_en: o.canjeado_en ? null : new Date().toISOString() }).match({ usuario: id, dia: o.dia })), 'Cupón actualizado')}>{o.canjeado_en ? 'Marcar sin canjear' : 'Marcar canjeado'}</button>}
          <button className="enlace" onClick={() => confirm('¿Sortear otra vez? El cupón actual se pierde.') && hacer(() => ok(sb.from('ofertas').delete().match({ usuario: id, dia: o.dia })), 'Saldrán dos cupones nuevos')}>Sortear otra vez</button></li>); })}</ul>
      <button className="btn peligro" disabled={!suyo.size || ocupado} onClick={() => confirm(`¿Borrar TODO el progreso y los cupones de ${nombre}? No se puede deshacer.`) && hacer(async () => { await ok(sb.from('ofertas').delete().eq('usuario', id)); await ok(sb.from('progreso').delete().eq('usuario', id)); }, 'Progreso reiniciado')}>Reiniciar todo el progreso</button>
    </div>
  );
}

const PERMISOS: [Permiso, string][] = [['calendario', 'Ver el calendario'], ['jugar', 'Jugar'], ['fotos', 'Ver las fotos que gana'], ['cupones', 'Recibir cupones']];
function Cuenta({ p, listo }: { p: Perfil; listo: () => void }) {
  const [b, setB] = useState(p);
  const [clave, setClave] = useState('');
  const { guardar, ocupado } = useGuardar();
  const admin = p.rol === 'admin';
  return (
    <div className="tarjeta">
      <h3>{p.nombre} <small>usuario: {p.usuario}</small></h3>
      <Campo_ l="Nombre visible"><input value={b.nombre} onChange={(e) => setB({ ...b, nombre: e.target.value })} /></Campo_>
      {admin ? <p className="tenue">Administra todo. Estos permisos no se pueden quitar.</p> : <>
        {PERMISOS.map(([k, l]) => <label key={k} className="check"><input type="checkbox" checked={b.permisos[k]} onChange={(e) => setB({ ...b, permisos: { ...b.permisos, [k]: e.target.checked } })} /> {l}</label>)}
        <label className="check"><input type="checkbox" checked={b.activo} onChange={(e) => setB({ ...b, activo: e.target.checked })} /> Cuenta activa</label></>}
      <button className="btn" disabled={ocupado || JSON.stringify(b) === JSON.stringify(p)} onClick={() => void guardar(async () => { await ok(sb.from('perfiles').update({ nombre: b.nombre.trim() || p.nombre, permisos: b.permisos, activo: b.activo }).eq('id', p.id)); listo(); }, 'Cuenta guardada')}>Guardar cuenta</button>
      <form className="clave" onSubmit={(e) => { e.preventDefault(); void guardar(async () => { await api.cambiarClave(p.id, clave); setClave(''); }, `Contraseña de ${p.nombre} cambiada`); }}>
        <Campo_ l="Contraseña nueva" ayuda="Mínimo 5 caracteres. Una frase larga protege mejor las fotos."><input type="text" autoComplete="off" minLength={5} required value={clave} onChange={(e) => setClave(e.target.value)} /></Campo_>
        <button className="btn suave" disabled={ocupado}>Cambiar contraseña</button>
      </form>
    </div>
  );
}
function Cuentas({ cambio }: { cambio: () => void }) {
  const [l, recargar] = useTabla<Perfil>('perfiles', 'usuario');
  if (!l) return <Cargando />;
  return <div className="dos-col">{l.map((p) => <Cuenta key={p.id + JSON.stringify(p)} p={p} listo={() => { void recargar(); cambio(); }} />)}</div>;
}

function Textos({ cambio }: { cambio: () => void }) {
  const [l, recargar] = useTabla<Ajustes>('ajustes', 'id');
  const [b, setB] = useState<Ajustes | null>(null);
  const { guardar, ocupado } = useGuardar();
  useEffect(() => { if (l?.[0]) setB(l[0]); }, [l]);
  if (!b) return <Cargando />;
  const t = (k: keyof Ajustes, etiqueta: string, ayuda?: string) => <Campo_ l={etiqueta} ayuda={ayuda}><input value={String(b[k])} onChange={(e) => setB({ ...b, [k]: e.target.value })} /></Campo_>;
  return (
    <div className="tarjeta">
      <div className="dos-col"><div>{t('titulo', 'Título')}{t('subtitulo', 'Frase bajo el título')}{t('titulo_extra', 'Título de la sorpresa (26 al 31)')}{t('texto_extra', 'Texto de la sorpresa')}</div>
        <div>{t('para', 'Para')}{t('de', 'De')}{t('whatsapp', 'Tu WhatsApp', 'Con código de país y sin signos. Perú: 51 y tus 9 dígitos. Ahí llegan los canjes.')}
          <Campo_ l="Año" ayuda="De aquí salen las fechas."><input type="number" min={2024} max={2100} value={b.anio} onChange={(e) => setB({ ...b, anio: Number(e.target.value) })} /></Campo_></div></div>
      <button className="btn" disabled={ocupado || JSON.stringify(b) === JSON.stringify(l?.[0])} onClick={() => void guardar(async () => { const { id, ...r } = b; await ok(sb.from('ajustes').update(r).eq('id', id)); await recargar(); cambio(); }, 'Textos guardados')}>Guardar textos</button>
    </div>
  );
}

export default function Panel({ probar, cambio }: { probar: (n: number) => void; cambio: () => void }) {
  const [s, setS] = useState<Seccion>('dias');
  return (
    <div className="panel">
      <nav className="secciones">{SECCIONES.map(([k, l]) => <button key={k} aria-current={s === k ? 'page' : undefined} onClick={() => setS(k)}>{l}</button>)}</nav>
      {s === 'dias' && <Dias probar={probar} cambio={cambio} />}
      {s === 'fotos' && <Fotos cambio={cambio} />}
      {s === 'preguntas' && <Preguntas />}
      {s === 'cupones' && <Cupones />}
      {s === 'progreso' && <Progreso cambio={cambio} />}
      {s === 'cuentas' && <Cuentas cambio={cambio} />}
      {s === 'ajustes' && <Textos cambio={cambio} />}
    </div>
  );
}
