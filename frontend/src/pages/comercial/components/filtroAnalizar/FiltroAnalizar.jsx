import React from 'react';
import { Copy, RotateCcw, X } from 'lucide-react';
import toast from 'react-hot-toast';
import FiltrosGuardados from '../FiltrosGuardados';
import { fmt } from '../Shared';
import { criteriosDe, modoCumple, rotuloDe } from '../filtroFacetas';
import { DEF_AGENDAS } from './useFiltroAnalizar';
import './filtroAnalizar.css';
import { armarPrompt, motivosDe } from './motivosPrompt';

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

/**
 * Lo que queda a la vista del filtro de Analizar (ADR-W190, compacto desde ADR-W470): las condiciones puestas,
 * para sacarlas de a una, y —con `extras`, la dirección— los filtros guardados, los motivos para IA y el salto
 * a Revisar. El filtro se abre desde su píldora en la barra (`PildoraFiltro`). Sin nada que mostrar, no ocupa lugar.
 */
const FiltroAnalizar = ({ filas, filtradas, filtro, onCambiar, irA, alcance, listo, deTriage = 0, extras = false }) => {
    const facetas = filtro.facetas || {};
    const modo = modoCumple(filtro.modo);
    const criterios = criteriosDe(DEF_AGENDAS, facetas);

    const poner = (nuevas) => onCambiar({ facetas: nuevas, modo });
    const quitar = (c) => poner({ ...facetas, [c.clave]: (facetas[c.clave] || []).filter(x => x !== c.valor) });

    const copiar = async () => {
        const motivos = motivosDe(filtradas);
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

    if (!extras && criterios.length === 0) return null;

    return (
        <section className="filtro-analizar filtro-analizar--fino">
            {criterios.map(c => (
                <button key={`${c.clave}-${c.valor}`} type="button" className="chip filtro-tag"
                    style={{ '--c': 'var(--brand-secondary)', textTransform: 'none', letterSpacing: 0, fontWeight: 700 }}
                    aria-label={`Quitar ${c.faceta}: ${c.valor}`} onClick={() => quitar(c)}>
                    {rotuloDe(c)}
                    <X size={12} />
                </button>
            ))}
            {criterios.length > 0 && (
                <button type="button" className="btn btn--linea btn--sm" onClick={() => poner({})}>
                    <RotateCcw size={13} />
                    Limpiar
                </button>
            )}
            {extras && (
                <span className="barra-cuenta">
                    <FiltrosGuardados tabla="agendas" def={DEF_AGENDAS} facetas={facetas} modo={modo} onAplicar={onCambiar} />
                    <button type="button" className="ibtn ibtn--sm" onClick={copiar} disabled={!listo}
                        aria-label="Copiar motivos para IA"
                        title="Copiar los motivos de las agendas filtradas con un prompt para pegar en cualquier IA">
                        <Copy />
                    </button>
                    <span className="t-cap mut40 num">
                        {listo ? `${fmt.num(filtradas.length)} de ${fmt.plural(filas.length, 'agenda', 'agendas')}` : 'cargando agendas…'}
                        {listo && deTriage > 0 ? ` · Revisar suma ${fmt.plural(deTriage, 'de triage', 'de triage')}` : ''}
                    </span>
                    {irA && (
                        <button type="button" className="btn btn--linea btn--sm"
                            onClick={() => irA('agendas', { __chip: 'todas_las' })}>
                            Ver en Revisar
                        </button>
                    )}
                </span>
            )}
        </section>
    );
};

export default FiltroAnalizar;
