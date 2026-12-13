import { useState } from 'react';
import { Kpi } from '../../../standard';
import { diaLegible, instanteLegible } from '../../piezas';
import { horas } from '../../fulfillment';
import { ultimaVez } from './lectura';

function tiempo(pomodoro, desempeno) {
  if (!pomodoro) return horas(desempeno?.total_study_hours);
  const minutos = Math.floor(Number(pomodoro.segundos || 0) / 60);
  if (!minutos && pomodoro.segundos > 0) return '< 1 min';
  return minutos >= 60 ? `${Math.floor(minutos / 60)} h ${minutos % 60} min` : `${minutos} min`;
}

export default function ActividadAlumno({ datos, desempeno }) {
  const [abierto, abrir] = useState(null);
  const { uso, recorrido, individuales, grupales, modulos, entregas_recientes, pomodoro } = datos;
  const sesiones = recorrido?.sesiones?.filter(s => s.hecha) || [];
  const bloques = pomodoro?.bloques ?? desempeno?.pomodoro_sessions;
  const metricas = [
    { titulo: 'Individuales', valor: individuales?.length ?? desempeno?.individual_sessions_attended ?? recorrido?.hechas,
      filas: individuales ?? sesiones.map(s => ({ nombre: s.nombre, fecha: s.hecha_el })) },
    { titulo: 'Grupales', valor: grupales?.length ?? desempeno?.group_sessions_attended, filas: grupales },
    { titulo: 'Módulos vistos', valor: modulos?.length, filas: modulos },
    { titulo: 'Ejecuciones', valor: desempeno?.submitted_executions ?? uso?.entregas, filas: entregas_recientes },
    { titulo: 'Pomodoro', valor: tiempo(pomodoro, desempeno), nota: bloques == null ? null : `${bloques} ${Number(bloques) === 1 ? 'bloque' : 'bloques'}` },
  ];
  const detalle = metricas.find(m => m.titulo === abierto);
  return (
    <section className="ful-actividad" aria-label="Actividad del estudiante">
      <div className="ful-ultima">
        <span className="ln-t-caption ln-muted">Última actividad</span>
        <strong>{uso?.ultima_actividad ? instanteLegible(uso.ultima_actividad) : uso ? ultimaVez(uso) : 'Sin datos'}</strong>
        {uso?.dias_sin_actividad != null && <span className="t-sm mut">
          {uso.dias_sin_actividad === 0 ? 'Hoy' : uso.dias_sin_actividad === 1 ? 'Ayer' : `Hace ${uso.dias_sin_actividad} días`}
        </span>}
      </div>
      <div className="ful-indicadores">
        {metricas.map(m => (
          <Kpi key={m.titulo} label={m.titulo} value={m.valor ?? '—'}
            className={abierto === m.titulo ? 'ful-elegido' : ''}
            selectLabel={abierto === m.titulo ? 'Cerrar' : 'Ver detalle'}
            onSelect={m.filas?.length ? () => abrir(abierto === m.titulo ? null : m.titulo) : undefined}>
            {m.nota && <small>{m.nota}</small>}
          </Kpi>
        ))}
      </div>
      {detalle?.filas?.length > 0 && (
        <div className="ful-listado" aria-live="polite">
          <b>{detalle.titulo}{detalle.valor > detalle.filas.length && ` · ${detalle.filas.length} registros disponibles`}</b>
          <ul>
            {detalle.filas.map((fila, i) => {
              const con = abierto === 'Individuales' && sesiones.find(s => s.nombre === fila.nombre)?.con;
              return (
                <li key={i}>
                  <span>{fila.nombre}{con && <small> · {con}</small>}
                    {fila.lecciones != null && <small> · {fila.lecciones} {fila.lecciones === 1 ? 'lección' : 'lecciones'}</small>}
                  </span>
                  <time>{fila.fecha ? diaLegible(fila.fecha) : 'Sin fecha'}</time>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
