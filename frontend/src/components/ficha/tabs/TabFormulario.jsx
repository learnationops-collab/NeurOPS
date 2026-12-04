import React from 'react';
import { motion } from 'framer-motion';
import { Inbox } from 'lucide-react';
import { Chip } from '../../standard';
import { COLOR_SEGMENTO } from '../../../pages/admin/marketing/todos/segmentos';
import useMovimiento from '../piezas/useMovimiento';
import './formulario.css';

/**
 * Formulario de origen del lead, solo lectura: el contexto con el que el closer entra a la llamada.
 *
 * Entra en una pantalla sin deslizar (Mario, 04/12/2026): los datos cortos (examen, etapa, presupuesto,
 * decisor…) en una grilla de tres, y lo que el lead escribió con sus palabras (motivación, principal
 * problema) en dos columnas debajo, en texto de lectura. Cada pregunta va con un rótulo corto y la pregunta
 * entera en el tooltip. El segmento que dio la suma va arriba, junto al formulario de origen.
 */
const ROTULOS = [
    // El orden importa: la de presupuesto también dice «4 meses», como la del problema.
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

// Lo que se lee como texto y no como dato: estas dos, y cualquier respuesta larga.
const DE_LECTURA = new Set(['Motivación', 'Principal problema']);
const esLarga = (r) => DE_LECTURA.has(r.rotulo) || String(r.respuesta ?? '').length > 70;

const REGLA_SEGMENTO = 'Suma de las respuestas que cuentan: A desde +4 · B +1 a +3 · C −1 a 0 · D −2 o menos';
const letraDe = (pts) => (pts >= 4 ? 'A' : pts >= 1 ? 'B' : pts >= -1 ? 'C' : 'D');
const conSigno = (n) => (n > 0 ? '+' : '') + n;
const tonoDe = (n) => (n > 0 ? 'mas' : n < 0 ? 'menos' : 'cero');

const Puntos = ({ n }) => (n == null ? null : (
    <span className={`fo-pts fo-pts--${tonoDe(n)}`} title="Puntos de esta respuesta para el segmento">{conSigno(n)}</span>
));

const Dato = ({ r, orden, mov }) => (
    <motion.div className="fo-dato" {...mov.campo(orden)}>
        <span className="fo-rotulo" title={r.pregunta}>{r.rotulo}<Puntos n={r.puntos} /></span>
        <span className="fo-valor">{r.respuesta || '—'}</span>
    </motion.div>
);

const Lectura = ({ r, orden, mov }) => (
    <motion.div className="fo-lectura" {...mov.campo(orden)}>
        <span className="fo-rotulo" title={r.pregunta}>{r.rotulo}<Puntos n={r.puntos} /></span>
        <p>{r.respuesta || '—'}</p>
    </motion.div>
);

const Segmento = ({ total }) => {
    const letra = letraDe(total);
    return (
        <span className="fo-seg" title={REGLA_SEGMENTO}>
            <span className="fi-segl-c fi-segl-c--chico" style={{ background: COLOR_SEGMENTO[letra] }} aria-hidden="true">
                {letra}
            </span>
            Segmento {letra}
            <span className={`fo-pts fo-pts--${tonoDe(total)}`}>{conSigno(total)} pts</span>
        </span>
    );
};

const Bloque = ({ filas, mov, desde = 0 }) => {
    const cortas = filas.filter(r => !esLarga(r));
    const largas = filas.filter(esLarga);
    return (
        <>
            {cortas.length > 0 && (
                <div className="fo-datos">
                    {cortas.map((r, i) => <Dato key={r.clave ?? i} r={r} orden={desde + i} mov={mov} />)}
                </div>
            )}
            {largas.length > 0 && (
                <div className="fo-lecturas">
                    {largas.map((r, i) => <Lectura key={r.clave ?? i} r={r} orden={desde + cortas.length + i} mov={mov} />)}
                </div>
            )}
        </>
    );
};

const TabFormulario = ({ ficha }) => {
    const mov = useMovimiento();
    const form = ficha?.formulario || {};
    const respuestas = (form.respuestas || []).map(r => ({ ...r, rotulo: rotuloDe(r.pregunta) }));
    const encuesta = (form.encuesta || []).map((r, i) => ({ ...r, clave: `enc-${i}`, rotulo: r.pregunta }));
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
        <div className="fo">
            {respuestas.length > 0 && (
                <section className="fo-seccion" aria-label="Formulario de origen">
                    <header className="fo-cab">
                        <small className="t-rotulo">Formulario de origen</small>
                        {form.fuente_form && <Chip color="var(--info)">{form.fuente_form}</Chip>}
                        {conPuntos.length > 0 && <Segmento total={total} />}
                    </header>
                    <Bloque filas={respuestas} mov={mov} />
                </section>
            )}
            {encuesta.length > 0 && (
                <section className="fo-seccion" aria-label="Encuesta posterior">
                    <header className="fo-cab"><small className="t-rotulo">Encuesta posterior</small></header>
                    <Bloque filas={encuesta} mov={mov} desde={respuestas.length} />
                </section>
            )}
        </div>
    );
};

export default TabFormulario;
