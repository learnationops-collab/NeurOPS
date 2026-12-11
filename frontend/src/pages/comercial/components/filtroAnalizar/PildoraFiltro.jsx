// El filtro de Analizar, en una sola píldora de la barra (ADR-W470). Desde ADR-W516 abre la misma ventana «Filtros»
// que Mi cartera (`FiltroCompleto`): las facetas agrupadas, cumple / no cumple, lo puesto con su X y los filtros
// guardados al costado. Ya no hay una segunda fila con los guardados, la cuenta y «Ver en Revisar».
import React, { useState } from 'react';
import { ChevronDown, Copy, SlidersHorizontal } from 'lucide-react';
import toast from 'react-hot-toast';
import FiltroCompleto from '../FiltroCompleto';
import { fmt } from '../Shared';
import { MODOS_CUMPLE, criteriosDe, modoCumple } from '../filtroFacetas';
import { DEF_AGENDAS } from './useFiltroAnalizar';
import { armarPrompt, motivosDe } from './motivosPrompt';
import './filtroAnalizar.css';

/**
 * Copia texto al portapapeles. Si el navegador niega la API moderna (un navegador embebido, una página sin
 * permiso), usa un área de texto oculta con `execCommand('copy')`, que sigue andando dentro de un clic.
 */
const copiarTexto = async (texto) => {
    try {
        await navigator.clipboard.writeText(texto);
        return true;
    } catch (e) {
        console.error(`Copiar motivos (portapapeles): ${e}`);
    }
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch (e) {
        console.error(`Copiar motivos (execCommand): ${e}`);
    }
    document.body.removeChild(area);
    return ok;
};

const PildoraFiltro = ({ filas, filtradas, filtro, onCambiar, alcance = '', listo = true }) => {
    const [abierto, setAbierto] = useState(false);
    const facetas = filtro.facetas || {};
    const modo = modoCumple(filtro.modo);
    const criterios = criteriosDe(DEF_AGENDAS, facetas);
    const cuantos = criterios.length;

    const poner = (nuevas) => onCambiar({ facetas: nuevas, modo });

    const copiar = async () => {
        const motivos = motivosDe(filtradas || []);
        if (!motivos.length) {
            toast('No hay motivos escritos en estas agendas');
            return;
        }
        if (await copiarTexto(armarPrompt(motivos, { alcance, criterios }))) {
            toast.success(`${fmt.plural(motivos.length, 'motivo copiado', 'motivos copiados')} con el prompt`);
        } else {
            toast.error('No se pudo copiar al portapapeles');
        }
    };

    return (
        <>
            <button type="button" className={`pastilla${cuantos || abierto ? ' pastilla--on' : ''}`}
                aria-expanded={abierto} aria-haspopup="dialog" onClick={() => setAbierto(a => !a)}>
                <SlidersHorizontal size={15} aria-hidden="true" />
                Filtros
                {cuantos > 0 && <span className="cuenta-burbuja">{cuantos}</span>}
                <ChevronDown size={14} aria-hidden="true" />
            </button>
            {abierto && (
                <FiltroCompleto def={DEF_AGENDAS} filas={filas} facetas={facetas} setFacetas={poner}
                    modo={modo} setModo={(m) => onCambiar({ facetas, modo: m })} modos={MODOS_CUMPLE} tabla="agendas"
                    resultado={listo ? fmt.num((filtradas || filas).length) : '…'}
                    unidad={(filtradas || filas).length === 1 ? 'agenda' : 'agendas'}
                    onLimpiar={() => poner({})} onCerrar={() => setAbierto(false)}
                    onAplicarGuardado={(g) => onCambiar({ facetas: g.facetas || {}, modo: modoCumple(g.modo) })}
                    accionesPie={filtradas ? (
                        <button type="button" className="fc-ia" onClick={copiar} disabled={!listo}
                            title="Copiar los motivos de las agendas filtradas con un prompt para pegar en cualquier IA">
                            <Copy size={13} aria-hidden="true" />
                            Copiar motivos para IA
                        </button>
                    ) : null} />
            )}
        </>
    );
};

export default PildoraFiltro;
