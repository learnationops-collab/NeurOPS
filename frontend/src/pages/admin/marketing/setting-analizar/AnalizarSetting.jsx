import { useCallback, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ModalHeader, Skeleton, SkeletonKpi, SkeletonPanel, useVerRegistros } from '../../../../components/standard';
import { useComportamientoModal } from '../../../../components/ui/Modal';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import ContenidoRegistros from '../anuncios/ContenidoRegistros';
import { mensajeDeError } from '../anuncios/marketingApi';
import { ErrorDeCarga } from '../esqueletos';
import { Embudo, TileConversaciones, Tiles, Verificacion } from './PanelesArriba';
import TablaClaves from './TablaClaves';
import { Paises, PorQue, Segmentos } from './PanelesLectura';
import AudienciaMeta from './AudienciaMeta';
import Cierre from './Cierre';
import DemoraAgenda from './DemoraAgenda';
import { CUADRES, Claves } from './Cuadres';
import { Ficha } from './FichaClave';
import { enMeta, metaDeClave, rotuloFunnel, num, pedirAnalizar, pedirLista } from './cuentas';
import '../../../comercial/components/tableroCloser.css';
import './analizarSetting.css';

/** La ventana de un cuadre o de una ficha, con el velo del tablero: la lista que se abre desde adentro queda encima. */
const Ventana = ({ rotulo, titulo, cifra, onCerrar, children }) => {
    const panel = useRef(null);
    const id = useId();
    const { atraparTab, propsFondo } = useComportamientoModal({ onCerrar, cerrable: true, panel });
    return createPortal(
        <div className="dc-shell scrim sa-velo" {...propsFondo}>
            <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} className="modal sa-modal" onKeyDown={atraparTab}>
                <ModalHeader title={titulo} titleId={`${id}-t`} subtitle={rotulo} onClose={onCerrar}
                    icon={cifra != null ? <span className="sa-modal-n">{cifra}</span> : null} />
                <div className="sa-modal-cuerpo">{children}</div>
            </div>
        </div>,
        document.body,
    );
};

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const rotuloDeFicha = (c) => {
    const m = enMeta(c);
    const funnel = (c.funnels || []).map(rotuloFunnel).join(' + ');
    const pre = funnel ? `${funnel} · ` : '';
    return m.activos ? `${pre}${plural(m.campanas.length, 'campaña', 'campañas')} · ${plural(m.conjuntos.length, 'conjunto', 'conjuntos')} · ${m.activos} de ${m.anuncios} anuncios activos` : `${pre}Pausada`;
};

const Esqueleto = ({ parte }) => (parte === 'tabla' ? (
    <Skeleton label="Cargando las palabras clave…">
        <div className="tc"><SkeletonPanel className="panel sa-esq-tabla" rows={7} rowHeight={52} step={0} /></div>
    </Skeleton>
) : (
    <Skeleton label="Cargando Setting…">
        <div className="tc">
            <div className="tc-kpis">{[0, 1, 2, 3].map((i) => <SkeletonKpi key={i} className="kpi" step={i} detail />)}</div>
            <SkeletonPanel className="panel tc-c7" rows={5} rowHeight={44} step={1} />
            <SkeletonPanel className="panel tc-c5" rows={6} rowHeight={40} step={2} />
            <SkeletonPanel className="panel" rows={6} rowHeight={40} step={3} />
        </div>
    </Skeleton>
));

/**
 * Marketing › Setting (ADR-W486, W498), con el diseño del tablero de Closing. `parte`: 'tabla' es la vista Analysis, solo
 * las palabras clave; 'paneles' va dentro de Dashboard: los tiles con su sello contra Meta o los setters, el embudo,
 * «¿Coincide con Meta?», del lead a la agenda, por qué no califican, países, público y segmentos. Toda cifra abre su lista (`ver`); todo sello
 * o renglón de verificación, su cuadre (`cuadre`); el nombre de una palabra, su ficha.
 */
const AnalizarSetting = ({ rango, version, recargar, parte = 'tabla', slot = null }) => {
    const { datos: d, error, cargando } = useDatosCacheados(`mk:analizar-setting:${rango.desde}:${rango.hasta}`,
        (signal) => pedirAnalizar(rango.desde, rango.hasta, { signal }), { version });
    const { abrir: abrirRegistros, panel: panelRegistros } = useVerRegistros();
    const [abierto, setAbierto] = useState(null);

    const ver = useCallback((que, { clave, valor, titulo } = {}) => abrirRegistros({
        titulo: titulo || que, subtitulo: `Setting · ${rango.desde} a ${rango.hasta}`,
        contenido: <ContenidoRegistros fuente="setting" metrica={`analizar_${que}`} desde={rango.desde} hasta={rango.hasta} moneda={d?.moneda}
            cargar={({ signal }) => pedirLista(rango.desde, rango.hasta, { que, clave, valor }, { signal })} />,
    }), [abrirRegistros, rango.desde, rango.hasta, d?.moneda]);
    const cuadre = useCallback((id) => setAbierto({ tipo: 'cuadre', id }), []);
    const ficha = useCallback((clave) => setAbierto({ tipo: 'ficha', id: clave }), []);

    if (error && !d) return <ErrorDeCarga titulo={mensajeDeError(error, parte === 'tabla' ? 'No se pudieron cargar las palabras clave.' : 'No se pudo cargar Setting.')} onReintentar={recargar} />;
    if (!d) return <Esqueleto parte={parte} />;

    let ventana = null;
    if (abierto?.tipo === 'ficha') {
        const c = d.claves.find((x) => x.clave === abierto.id);
        ventana = c && (
            <Ventana rotulo={rotuloDeFicha(c)} titulo={c.nombre} onCerrar={() => setAbierto(null)}>
                <Ficha d={d} clave={abierto.id} ver={ver} cuadre={cuadre} />
            </Ventana>
        );
    } else if (abierto?.id?.startsWith('clave:')) {
        const k = abierto.id.slice(6);
        const c = d.claves.find((x) => x.clave === k);
        ventana = (
            <Ventana rotulo="¿Coincide con Meta?" titulo={`Conversaciones · ${c?.nombre || k}`} cifra={c && num(metaDeClave(c))} onCerrar={() => setAbierto(null)}>
                <Claves d={d} ver={ver} clave={k} />
            </Ventana>
        );
    } else if (abierto) {
        const [rotulo, titulo, Contenido] = CUADRES[abierto.id];
        ventana = (
            <Ventana rotulo={rotulo} titulo={titulo} onCerrar={() => setAbierto(null)}>
                <Contenido d={d} ver={ver} recargar={recargar} />
            </Ventana>
        );
    }

    return (
        <div className={`vista sa${cargando ? ' mk-recargando' : ''}`}>
            <div className="tc">
                {parte === 'tabla' ? <TablaClaves d={d} ver={ver} cuadre={cuadre} ficha={ficha} slot={slot} /> : (
                    <>
                        <Tiles d={d} ver={ver} />
                        <Cierre rango={rango} version={version} ver={ver} parte="tiles"
                            antes={<TileConversaciones d={d} ver={ver} cuadre={cuadre} />} />
                        <Embudo d={d} ver={ver} />
                        <Verificacion d={d} ver={ver} cuadre={cuadre} />
                        <DemoraAgenda rango={rango} version={version} ver={ver} />
                        <Cierre rango={rango} version={version} ver={ver} parte="claves" />
                        <PorQue d={d} ver={ver} />
                        <Paises d={d} ver={ver} />
                        <AudienciaMeta d={d} rango={rango} />
                        <Segmentos d={d} ver={ver} />
                    </>
                )}
            </div>
            {ventana}
            {panelRegistros}
        </div>
    );
};

export default AnalizarSetting;
