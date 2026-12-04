import React from 'react';
import { Inbox } from 'lucide-react';
import { Chip } from '../../standard';
import { COLOR_SEGMENTO } from '../../../pages/admin/marketing/todos/segmentos';

const conSigno = (n) => (n > 0 ? '+' : '') + n;
const tonoPuntos = (n) => (n > 0 ? 'var(--success)' : n < 0 ? 'var(--danger)' : 'var(--idle)');

// La pregunta en una o dos palabras (Mario, 04/12/2026): la completa queda en el tooltip. El orden importa:
// la de presupuesto también dice «4 meses», como la del problema.
const ROTULOS = [
    [/apoyo|decisi|decid/i, 'Decisor'],
    [/presupuesto|inversi/i, 'Presupuesto'],
    [/examen/i, 'Examen'],
    [/etapa|formaci/i, 'Etapa'],
    [/trabajando|empleo/i, 'Duración trabajo'],
    [/raz[oó]n principal|especialista/i, 'Motivación'],
    [/problema|cambio que deseas/i, 'Principal problema'],
    [/^(e-?)?mail$|correo/i, 'Correo'],
];
const rotuloDe = (pregunta) => ROTULOS.find(([re]) => re.test(pregunta || ''))?.[1] || pregunta;

const REGLA_SEGMENTO = 'Suma de las respuestas que cuentan: A desde +4 · B +1 a +3 · C −1 a 0 · D −2 o menos';
const letraDe = (pts) => (pts >= 4 ? 'A' : pts >= 1 ? 'B' : pts >= -1 ? 'C' : 'D');

const COLUMNAS = { display: 'grid', gridTemplateColumns: 'minmax(110px, 170px) minmax(0, 1fr) 76px',
    gap: 'var(--s4)', alignItems: 'baseline', padding: 'var(--s3) 0', borderTop: '1px solid var(--border-subtle)' };

// `puntos`: lo que esa respuesta suma o resta al segmento A/B/C/D (solo las preguntas que cuentan).
const Fila = ({ pregunta, respuesta, puntos, corta = true }) => (
    <div style={COLUMNAS}>
        <span className="t-sm mut" title={corta ? pregunta : undefined}>{corta ? rotuloDe(pregunta) : pregunta}</span>
        <span className="t-sm" style={{ fontWeight: 600 }}>{respuesta || '—'}</span>
        <span style={{ justifySelf: 'end' }}>{puntos != null && (
            <Chip subtle color={tonoPuntos(puntos)} title="Puntos de esta respuesta para el segmento">
                {conSigno(puntos)} pts
            </Chip>
        )}</span>
    </div>
);

// El segmento que salió del formulario: su letra en el color del segmento y los puntos. El de la cabecera puede
// haberse cambiado a mano; este es el que dio la suma.
const FilaSegmento = ({ total }) => {
    const letra = letraDe(total);
    return (
        <div style={{ ...COLUMNAS, alignItems: 'center' }} title={REGLA_SEGMENTO}>
            <span className="t-sm mut">Segmento</span>
            <span className="fila" style={{ gap: 'var(--s2)' }}>
                <span className="fi-segl-c fi-segl-c--chico" style={{ background: COLOR_SEGMENTO[letra] }}
                    aria-hidden="true">{letra}</span>
                <span className="t-sm" style={{ fontWeight: 600 }}>Segmento {letra}</span>
            </span>
            <span style={{ justifySelf: 'end' }}>
                <Chip subtle color={tonoPuntos(total)} title={REGLA_SEGMENTO}>{conSigno(total)} pts</Chip>
            </span>
        </div>
    );
};

/**
 * Formulario de origen del lead, solo lectura.
 *
 * Es el contexto con el que el closer entra a la llamada, no un formulario para
 * editar: lo que el lead contestó en el setting o en el workshop no se corrige
 * desde acá. Rótulo corto en gris (la pregunta entera en el tooltip), respuesta en negrita.
 */
const TabFormulario = ({ ficha }) => {
    const form = ficha?.formulario || {};
    const respuestas = form.respuestas || [];
    const encuesta = form.encuesta || [];
    const conPuntos = respuestas.filter(r => r.puntos != null);
    const total = conPuntos.reduce((s, r) => s + r.puntos, 0);

    if (!respuestas.length && !encuesta.length) {
        return (
            <div className="vacio-grande">
                <span className="vacio-icono"><Inbox /></span>
                <p className="t-h3">Sin formulario</p>
                <p className="t-sm mut">
                    Este lead no llegó por un formulario, o el que completó no quedó guardado.
                </p>
            </div>
        );
    }

    return (
        <div style={{ display: 'grid', gap: 'var(--s6)' }}>
            <div>
                {form.fuente_form && (
                    <div className="fila" style={{ gap: 'var(--s2)', marginBottom: 'var(--s3)' }}>
                        <small className="t-rotulo">Formulario de origen</small>
                        <span className="chip" style={{ '--c': 'var(--info)' }}>{form.fuente_form}</span>
                    </div>
                )}
                {respuestas.map((r, i) => (
                    <Fila key={r.clave ?? i} pregunta={r.pregunta} respuesta={r.respuesta} puntos={r.puntos} />
                ))}
                {conPuntos.length > 0 && <FilaSegmento total={total} />}
            </div>

            {encuesta.length > 0 && (
                <div>
                    <small className="t-rotulo" style={{ display: 'block', marginBottom: 'var(--s3)' }}>
                        Encuesta posterior
                    </small>
                    {encuesta.map((r, i) => (
                        <Fila key={i} pregunta={r.pregunta} respuesta={r.respuesta} corta={false} />
                    ))}
                </div>
            )}
        </div>
    );
};

export default TabFormulario;
