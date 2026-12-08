import React from 'react';
import { Filter } from 'lucide-react';
import { Tip } from './Shared';
import Cifra from './Cifra';

const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Totales de lo filtrado: una tira de verificación, no un panel de tarjetas.
 *
 * Cada número lleva un rótulo corto y, como mucho, una bajada que sirve para comprobarlo ("18 de
 * 22", "9 con saldo"). Lo que antes iba escrito al lado para que no se lo malinterprete ("deuda ·
 * de esta cartera", "cobrado · desde siempre") pasó al "i" del rótulo: el usuario pidió menos texto
 * (30/09/2026) y esas aclaraciones se leen una vez, no cada vez que se mira la tira.
 *
 * El dibujo sigue a la tarjeta de Cierre del dashboard: el número grande y en negrita, y debajo su
 * rótulo y su bajada, chicos y apagados. Arriba, de quién es la lista (`alcance`, corto: la
 * búsqueda ya se lee en su campo).
 *
 * `filtrada` (hay filtro rápido, etiquetas o búsqueda) se dice sin palabras: el borde y un embudo
 * junto al alcance toman el rosa de las pastillas de filtro encendidas, que es la misma señal que
 * el usuario ya lee arriba. No se repite "11 de 40" en cada número: el "mostrando X de Y" de la
 * barra ya lo cuenta, y en una tasa ("63%") ese "de" no significa nada.
 *
 * La grilla (CSS, `.tot-grid`) nunca deja un número solo en la última fila: `data-n` es cuántos
 * hay, y con eso cada ancho elige una fila, una grilla pareja o una columna.
 *
 * Cada número cuenta hasta su valor (`Cifra`, la del dashboard): desde 0 al llegar la tabla y
 * desde el que se veía cuando cambia el filtro. Con movimiento reducido, quieto. Sin
 * `AnimatePresence` a propósito: Revisar vive también dentro del mazo del closer.
 */
const TotalesTira = ({ items, alcance, filtrada }) => (
    <div className={`tot-tira${filtrada ? ' tot-tira--filtrada' : ''}`} data-n={items.length}
        style={{ '--n': items.length }} role="group"
        aria-label={filtrada ? 'Totales de lo filtrado' : 'Totales de la lista'}>
        {alcance && (
            <small className="tot-alcance" title={filtrada ? 'Totales de lo filtrado' : undefined}>
                {filtrada && <Filter size={11} strokeWidth={2.6} className="tot-embudo" aria-hidden="true" />}
                <small className="trunc">{alcance}</small>
            </small>
        )}
        <div className="tot-grid">
            {items.map(t => (
                <div key={t.key} className="tot-celda" data-total={t.key}>
                    {/* `<b>` y `<small>`, no `<span>`: fuera de `.dc-shell` el CSS global fuerza el
                        peso de los span con !important, y estas dos conservan el suyo. La cifra
                        cuenta desde la que se estaba viendo: al cambiar el filtro se ve moverse. */}
                    <Cifra tag="b" className="tot-n" style={{ color: t.color }} valor={t.valor}
                        desdeAnterior duracion={600} />
                    <span className="tot-pie">
                        <small className="tot-rot">
                            {t.label}
                            {t.ayuda && <Tip titulo={mayuscula(t.label)} texto={t.ayuda} />}
                        </small>
                        {t.hint && <small className="tot-hint">{t.hint}</small>}
                    </span>
                </div>
            ))}
        </div>
    </div>
);

export default TotalesTira;
