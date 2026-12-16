// «¿Cuándo?» de una cuota (ADR-W584): la semana en una fila de 7 días, flechas de semana, el mes
// que abre un calendario chico flotante y los atajos (desde hoy la primera, desde la anterior el resto).
// Ocupa siempre el mismo alto: el calendario del mes flota en la capa superior, no empuja nada.

import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import usePopover from '../piezas/usePopover';
import {
  aFecha, aIso, atajosDe, diasDelMes, fechaLarga, fechaMedia, hoy, lunesDe, masDias, mesLargo, minimaDe,
} from './planVenta';

const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const mesCorto = (d) => d.toLocaleDateString('es-AR', { month: 'short' }).replace('.', '');

export default function SemanaCuota({ k, fechas, onElegir }) {
  const minimo = minimaDe(k, fechas);
  const foco = fechas[k] ? aFecha(fechas[k]) : minimo;
  const [vista, setVista] = useState(null); // lunes de la semana que se ve (null: la de la fecha)
  const lunes = vista ? aFecha(vista) : lunesDe(foco);
  const { abierto, alternar, cerrar, caja, pop } = usePopover();
  const [mes, setMes] = useState(null);
  const cm = mes || { y: lunes.getFullYear(), m: lunes.getMonth() };
  const hoyIso = aIso(hoy());

  const elegir = (iso) => { setVista(aIso(lunesDe(aFecha(iso)))); onElegir(iso); };
  const fin = masDias(lunes, 6);
  const rotuloMes = lunes.getMonth() === fin.getMonth()
    ? `${mesCorto(lunes)} ${lunes.getFullYear()}` : `${mesCorto(lunes)} · ${mesCorto(fin)}`;

  const clase = (iso, fuera) => {
    const otra = fechas.indexOf(iso);
    if (fechas[k] === iso) return ' is-sel';
    if (otra >= 0) return ' is-otra';
    if (fuera) return '';
    return iso === hoyIso ? ' is-hoy' : '';
  };
  const marca = (iso) => { const i = fechas.indexOf(iso); return i >= 0 && i !== k ? `C${i + 1}` : null; };

  return (
    <div className="fi-pc-cuando">
      <div className="fi-pc-mesbar">
        <button type="button" className="fi-pc-flecha" aria-label="Semana anterior"
          disabled={lunes <= lunesDe(minimo)} onClick={() => setVista(aIso(masDias(lunes, -7)))}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <div className="fi-pc-mesancla" ref={caja}>
          <button type="button" className="fi-pc-mesbtn" aria-haspopup="dialog" aria-expanded={abierto}
            onClick={() => { setMes({ y: lunes.getFullYear(), m: lunes.getMonth() }); alternar(); }}>
            {rotuloMes} <CalendarDays aria-hidden="true" />
          </button>
          {abierto && (
            <div ref={pop} className="fi-pc-cal" role="dialog" aria-label="Elegí el día en el mes">
              <div className="fi-pc-cal-cab">
                <button type="button" className="fi-pc-flecha" aria-label="Mes anterior"
                  disabled={cm.y * 12 + cm.m <= minimo.getFullYear() * 12 + minimo.getMonth()}
                  onClick={() => setMes({ y: cm.m ? cm.y : cm.y - 1, m: (cm.m + 11) % 12 })}>
                  <ChevronLeft aria-hidden="true" />
                </button>
                <b>{mesLargo(cm.y, cm.m)}</b>
                <button type="button" className="fi-pc-flecha" aria-label="Mes siguiente"
                  onClick={() => setMes({ y: cm.m === 11 ? cm.y + 1 : cm.y, m: (cm.m + 1) % 12 })}>
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
              <div className="fi-pc-cal-grilla">
                {SEMANA.map((d, i) => <small key={`${d}${i}`}>{d}</small>)}
                {diasDelMes(cm.y, cm.m).map(({ d, iso, enMes }) => {
                  const fuera = d < minimo;
                  return (
                    <button key={iso} type="button" disabled={fuera} aria-label={fechaLarga(d)}
                      aria-pressed={fechas[k] === iso} data-fuera={enMes ? undefined : '1'}
                      className={`fi-pc-cal-dia${clase(iso, fuera)}`}
                      onClick={() => { cerrar(); elegir(iso); }}>
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <button type="button" className="fi-pc-flecha" aria-label="Semana siguiente"
          onClick={() => setVista(aIso(masDias(lunes, 7)))}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>

      <div className="fi-pc-semana" role="group" aria-label="Días de la semana">
        {Array.from({ length: 7 }, (_, i) => {
          const d = masDias(lunes, i);
          const iso = aIso(d);
          const fuera = d < minimo;
          return (
            <button key={iso} type="button" disabled={fuera} aria-label={fechaLarga(d)}
              aria-pressed={fechas[k] === iso} className={`fi-pc-dia${clase(iso, fuera)}`} onClick={() => elegir(iso)}>
              {marca(iso) && <i className="fi-pc-dia-tag">{marca(iso)}</i>}
              <small>{d.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '').slice(0, 3)}</small>
              <b>{d.getDate()}</b>
            </button>
          );
        })}
      </div>

      <div className="fi-pc-atajos" role="group" aria-label="Atajos de fecha">
        {atajosDe(k, fechas).map(([label, d]) => (
          <button key={label} type="button" className="fi-pc-atajo" aria-pressed={fechas[k] === aIso(d)}
            onClick={() => elegir(aIso(d))}>
            {label} <small>{fechaMedia(d)}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
