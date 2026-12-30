// Configuración de un evento, a lo ancho: la revisión en una línea, General, Reserva (hasta cuándo, zona y página
// de gracias), el Equipo con los cupos libres de cada uno y, al final, eliminar. Las aclaraciones van al pasar el
// mouse. En un funnel de setting el link muestra los de cada setter; en los otros, los links por procedencia.

import { useState } from 'react';
import { TZ_DEF, ZONAS } from '../../core/catalogos';
import { buscar, closers, colorVar, nombreOrigen, ord } from '../../core/datos';
import { linkEvento, revision, slugLibre } from '../../core/eventos';
import { fechaOk, urlOk } from '../../core/normalizar';
import { claveDia, gmtTxt } from '../../core/tiempo';
import { clonar, entero, slugify } from '../../core/util';
import { almacen, useDatos, usePermisos } from '../../data/hooks';
import { Avatar, HUMO_MARCA, Icono, Seg, Sx } from '../../ui/base';
import { ui } from '../../ui/estadoUi';
import { copiarTexto, toast } from '../../ui/toast';
import { CampoMinutos } from '../team/Sesiones';
import { abrirGracias } from '../forms/ListaGracias';
import Equipo from './Equipo';
import './evento.css';
import { InputVivo, LinksSetters, slugOrigen, urlPublica, useBorrador } from './comun';
import { Button, ConfirmDelete, IconButton, Input, InputGroup, LinkButton, Panel } from '../../../../components/standard';

const DIA = 86400000;

// Edita una parte de un campo compuesto (reservas, antel, paso, zona) partiendo del valor más reciente.
function setEv(id, campo, k, v, ya) {
    const e = buscar(almacen.getState().d, 'eventos', id);
    if (!e) return;
    almacen.editar('eventos', id, { [campo]: { ...clonar(e[campo]), [k]: v } }, ya);
}

// Un campo: `w`, cuántas de las 12 columnas ocupa (en Reserva se reparten solos); `tip`, la aclaración.
function Campo({ l, w = 3, tip, children }) {
    return (
        <div className={'evc-c evc-c--' + w}>
            <span className={tip ? 'evc-l evc-l--tip' : 'evc-l'} data-tip={tip}>{l}{tip && <Icono n="alerta" s={12} />}</span>
            <div>{children}</div>
        </div>
    );
}
function Bloque({ tit, icono, i, children }) {
    const cols = i % 2 ? ['var(--brand-primary)', 'var(--brand-navy)', 'var(--brand-secondary)', 'var(--brand-navy)'] : HUMO_MARCA;
    return (
        <Panel as="section" className="evc-b" aura={cols} soft>
            <h2 className="ev-bloque-tit"><Icono n={icono} s={15} />{tit}</h2>
            {children}
        </Panel>
    );
}
function Num({ id, valor, min, max, label, onGuardar }) {
    return (
        <InputVivo variant="number" className="num" type="number" inputMode="numeric" id={id} min={min} max={max} aria-label={label}
            valor={String(valor)} guardar={t => { const v = t.trim(); if (v === '') return false; onGuardar(entero(v, min, max, min)); }} />
    );
}

function General({ d, e, f, cm }) {
    const fs = ord(d, 'funnels'), fos = ord(d, 'formularios');
    const cambiarFunnel = (v) => {
        // El link cambia de funnel: el slug tiene que seguir siendo único en el nuevo.
        almacen.editar('eventos', e.id, { funnel: v, slug: slugLibre(d, { ...e, funnel: v }, e.slug) }, true);
    };
    const asignar = (v) => {
        if (v === 'persona' && !e.persona) {
            const c0 = closers(d)[0];
            if (!c0) { toast('Primero sumá un closer en Equipo.', 'error'); return; }
            almacen.editar('eventos', e.id, { persona: c0.id }, true);
        }
        if (v === 'form' && e.persona) almacen.editar('eventos', e.id, { persona: '' }, true);
    };
    const origenes = f && f.setting ? <LinksSetters d={d} e={e} compacto /> : f && f.origenes.length ? (
        <div className="ev-origenes">
            {f.origenes.map(o => {
                const u = linkEvento(d, e) + '?o=' + slugOrigen(d, o), p = o.setter && buscar(d, 'personas', o.setter);
                return (
                    <button key={o.id} type="button" className="ev-o" data-nav="" title={'Copiar ' + u} onClick={() => copiarTexto(urlPublica(d, e, o))}>
                        {p ? <Avatar p={p} clase="avatar--xs" /> : <Icono n="link" s={13} />}
                        <b>{nombreOrigen(d, o)}</b><Icono n="copiar" s={13} />
                    </button>
                );
            })}
        </div>
    ) : (
        <LinkButton icon={<Icono n="plus" />} onClick={() => ui.set({ funnel: { id: e.funnel } })}>Links por procedencia</LinkButton>
    );
    const w = cm ? 4 : 3;
    return (
        <div className="evc-g">
            <Campo l="Nombre" w={w}>
                <InputVivo id="ev-nombre" maxLength={80} aria-label="Nombre" valor={e.nombre}
                    guardar={t => { almacen.editar('eventos', e.id, { nombre: t.trim() || 'Sin nombre' }); }} />
            </Campo>
            <Campo l="Funnel" w={w}>
                <Sx id="ev-funnel" label="Funnel" valor={e.funnel} onChange={cambiarFunnel}
                    opciones={[{ v: '', n: 'Elegí funnel', icono: 'funnel', color: 'var(--idle)' }]
                        .concat(fs.map(x => ({ v: x.id, n: x.nombre + (x.activo ? '' : ' (pausado)'), icono: 'funnel', color: colorVar(x.color) })))} />
            </Campo>
            <Campo l="Formulario" w={w}>
                <Sx id="ev-form" label="Formulario" valor={e.formulario} onChange={v => almacen.editar('eventos', e.id, { formulario: v }, true)}
                    opciones={[{ v: '', n: 'Elegí formulario', icono: 'form', color: 'var(--idle)' }]
                        .concat(fos.map(x => ({ v: x.id, n: x.nombre, icono: 'form', color: 'var(--info)' })))} />
            </Campo>
            {!cm && (
                <Campo l="Asignación" w={3} tip="Asignación|Según la segmentación del formulario, o siempre a la misma persona.">
                    <Seg label="Asignación" valor={e.persona ? 'persona' : 'form'} onChange={asignar}
                        opciones={[{ v: 'form', n: 'Formulario', icono: 'form' }, { v: 'persona', n: 'Persona', icono: 'user' }]} />
                </Campo>
            )}
            <Campo l="Link" w={e.persona && !cm ? 5 : 6}>
                <InputGroup prefix={<><Icono n="link" />/agenda/{f ? f.slug + '/' : ''}</>} style={{ flex: 1, minWidth: 0 }}>
                    <InputVivo bare id="ev-slug" maxLength={60} spellCheck={false} aria-label="Link" valor={e.slug}
                        guardar={t => {
                            const sl = slugify(t); if (!sl) return false;
                            const libre = slugLibre(d, e, sl);
                            almacen.editar('eventos', e.id, { slug: libre });
                            if (libre !== sl) toast('Ese link ya existe: quedó /' + libre);
                        }} />
                </InputGroup>
            </Campo>
            {e.persona && !cm && (
                <Campo l="Persona" w={3}>
                    <Sx id="ev-persona" label="Persona" valor={e.persona} onChange={v => almacen.editar('eventos', e.id, { persona: v }, true)}
                        opciones={closers(d).map(x => ({ v: x.id, n: x.nombre }))} />
                </Campo>
            )}
            <Campo l="Sesión" w={e.persona && !cm ? 2 : 3} tip={e.persona ? undefined : 'Sesión|Es la propuesta: en Equipo se ajusta para cada uno.'}>
                <CampoMinutos id="ev-dur" label="Duración" valor={e.duracion} onCambio={v => almacen.editar('eventos', e.id, { duracion: v }, true)} />
            </Campo>
            <Campo l="Margen" w={e.persona && !cm ? 2 : 3} tip="Margen|Queda libre después de cada sesión. El lead no lo ve.">
                <CampoMinutos margen id="ev-margen" label="Margen" valor={e.margen} onCambio={v => almacen.editar('eventos', e.id, { margen: v }, true)} />
            </Campo>
            <div className="evc-c evc-c--12 evc-links">{origenes}</div>
        </div>
    );
}

// Hasta cuándo se reserva, con cuánta antelación, en qué zona y a qué página va el lead al confirmar.
function Reserva({ d, e }) {
    const redir = useBorrador(e.redir);
    const r = e.reservas;
    const rangoMal = !!(r.desde && r.hasta && r.hasta < r.desde);
    const modo = (v) => {
        const rr = { ...clonar(r), modo: v };
        if (v === 'rango' && !rr.desde) { rr.desde = claveDia(Date.now(), TZ_DEF); rr.hasta = claveDia(Date.now() + 30 * DIA, TZ_DEF); }
        almacen.editar('eventos', e.id, { reservas: rr }, true);
    };
    const redirMal = redir.escribiendo && !!redir.value.trim() && !urlOk(redir.value.trim());
    const gs = ord(d, 'gracias'), gracias = buscar(d, 'gracias', e.gracias);
    return (
        <div className="evc-g evc-g--libre">
            <Campo l="Reservas">
                <Seg label="Hasta cuándo" valor={r.modo} onChange={modo}
                    opciones={[{ v: 'dias', n: 'Próximos días' }, { v: 'rango', n: 'Entre fechas' }, { v: 'siempre', n: 'Sin límite' }]} />
                {r.modo === 'dias' && (
                    <div className="combo">
                        <Num id="ev-rn" valor={r.n} min={1} max={365} label="Días" onGuardar={v => setEv(e.id, 'reservas', 'n', v)} />
                        <Sx sm id="ev-rtipo" label="Tipo de días" valor={r.tipo} onChange={v => setEv(e.id, 'reservas', 'tipo', v, true)}
                            opciones={[{ v: 'corridos', n: 'días corridos' }, { v: 'habiles', n: 'días hábiles' }]} />
                    </div>
                )}
                {r.modo === 'rango' && (
                    <div className="combo">
                        <Input variant="date" invalid={rangoMal} type="date" id="ev-rdesde" value={r.desde} aria-label="Desde"
                            onChange={ev => setEv(e.id, 'reservas', 'desde', fechaOk(ev.target.value), true)} />
                        <span className="combo-t">a</span>
                        <Input variant="date" invalid={rangoMal} type="date" id="ev-rhasta" value={r.hasta} aria-label="Hasta"
                            onChange={ev => setEv(e.id, 'reservas', 'hasta', fechaOk(ev.target.value), true)} />
                    </div>
                )}
            </Campo>
            <Campo l="Antelación" tip="Antelación|Lo mínimo entre que agenda y la sesión.">
                <div className="combo">
                    <Num id="ev-an" valor={e.antel.n} min={0} max={999} label="Antelación mínima" onGuardar={v => setEv(e.id, 'antel', 'n', v)} />
                    <Sx sm id="ev-au" label="Unidad" valor={e.antel.u} onChange={v => setEv(e.id, 'antel', 'u', v, true)}
                        opciones={[{ v: 'min', n: 'minutos' }, { v: 'h', n: 'horas' }, { v: 'd', n: 'días' }]} />
                    <span className="combo-t">antes</span>
                </div>
            </Campo>
            <Campo l="Zona horaria">
                <Seg label="Zona horaria" valor={e.zona.modo} onChange={v => setEv(e.id, 'zona', 'modo', v, true)}
                    opciones={[{ v: 'auto', n: 'La del lead', icono: 'globo' }, { v: 'fija', n: 'Fija', icono: 'candado' }]} />
                {e.zona.modo === 'fija' && (
                    <Sx sm id="ev-ztz" label="Zona fija" valor={e.zona.tz} style={{ flex: '1 1 150px', minWidth: 0 }} onChange={v => setEv(e.id, 'zona', 'tz', v, true)}
                        opciones={ZONAS.map(z => ({ v: z.tz, n: z.n + ' · ' + gmtTxt(z.tz) }))} />
                )}
            </Campo>
            {/* La página de gracias va en vivo: elegirla no pide volver a publicar. Si hay una, manda sobre «Redirigir a». */}
            <Campo l="Thank you page" w="crece">
                <Sx id="ev-gracias" label="Página de gracias" valor={gracias ? e.gracias : ''}
                    style={{ flex: '1 1 160px', minWidth: 0 }}
                    onChange={v => { almacen.editar('eventos', e.id, { gracias: v }); almacen.flush(); }}
                    opciones={[{ v: '', n: 'Ninguna' }, ...gs.map(g => ({ v: g.id, n: g.nombre, icono: 'video' }))]} />
                {gracias
                    ? <IconButton label="Editar la página" data-tip="Editar" icon={<Icono n="edit" />} onClick={() => abrirGracias(gracias.id)} />
                    : !gs.length && <Button icon={<Icono n="plus" />} onClick={() => ui.set({ seccion: 'preguntas', recurso: 'gracias', ev: null })}>Crear una</Button>}
            </Campo>
            {!gracias && (
                <Campo l="Redirigir a" w="crece">
                    <InputGroup invalid={redirMal} prefix={<Icono n="link" />} style={{ flex: 1, minWidth: 0 }}>
                        <input id="ev-redir" type="url" inputMode="url" maxLength={500} spellCheck={false} placeholder="https://… (opcional)"
                            aria-label="Link después de agendar" aria-invalid={redirMal} value={redir.value}
                            onChange={ev => {
                                const t = ev.target.value, u = t.trim();
                                redir.set(t);
                                if (!u || urlOk(u)) almacen.editar('eventos', e.id, { redir: urlOk(u) });
                            }}
                            onBlur={() => { redir.soltar(); almacen.flush(); }} />
                    </InputGroup>
                </Campo>
            )}
        </div>
    );
}

export default function ConfigEvento({ e }) {
    const { d } = useDatos();
    const { modoCloser: cm } = usePermisos();
    const [borrar, setBorrar] = useState(false);
    const f = buscar(d, 'funnels', e.funnel);
    // Si es el único agendamiento del funnel, el funnel quedaría sin generar agendas: se ofrece borrarlo
    // también (el closer no maneja funnels).
    const ultimo = !cm && f && !d.eventos.some(o => o.id !== e.id && o.funnel === f.id);
    const eliminar = (conFunnel) => {
        almacen.flush();
        ui.set({ ev: null });
        almacen.borrar('eventos', e.id);
        if (conFunnel) almacen.borrar('funnels', f.id);
        toast(conFunnel ? e.nombre + ' y ' + f.nombre + ' eliminados' : e.nombre + ' eliminado');
    };
    return (
        <div className="ev-conf">
            <ul className="evc-rev" aria-label="Revisión">
                {revision(d, e).filter((c, i) => i > 0 || !c[0]).map((c, i) => (
                    <li key={c[1]} className={c[0] ? undefined : 'evc-falta'} style={{ '--c': c[0] ? 'var(--success)' : 'var(--warning)', '--d': i * 60 + 'ms' }} data-tip={c[1] + '|' + c[2]}>
                        <Icono n={c[0] ? 'check' : 'alerta'} s={14} />{c[1]}
                    </li>
                ))}
            </ul>
            <Bloque tit="General" icono="ajustes" i={0}><General d={d} e={e} f={f} cm={cm} /></Bloque>
            <Bloque tit="Reserva" icono="calendar" i={1}><Reserva d={d} e={e} /></Bloque>
            <Bloque tit="Equipo" icono="users" i={0}><Equipo e={e} editable={!e.persona && !cm} /></Bloque>
            {borrar ? (
                <ConfirmDelete name={e.nombre} detail="El link deja de funcionar." icon={<Icono n="basura" />}
                    onCancel={() => setBorrar(false)} onConfirm={() => eliminar(!!ultimo)} confirmLabel={ultimo ? 'Eliminar evento y funnel' : 'Eliminar'}
                    extraActions={ultimo && <Button onClick={() => eliminar(false)}>Solo el evento</Button>}>
                    {ultimo && <p className="t-sm">Es el único agendamiento de <b>{f.nombre}</b>: sin él, el funnel no genera agendas.</p>}
                </ConfirmDelete>
            ) : (
                <div className="evc-pie"><Button variant="danger" icon={<Icono n="basura" />} onClick={() => setBorrar(true)}>Eliminar evento</Button></div>
            )}
        </div>
    );
}
