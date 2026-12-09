// El campo de plata de la ficha: «$» adelante, la cifra grande y con miles, USD atrás (ADR-W467).
//
// Era un `<input type="number">` pelado: «1000» chiquito en un campo de todo el ancho, con las
// flechitas del navegador. Mario (09/12/2026): «es muy difícil poner los precios». Ahora se toca
// en cualquier parte del campo, al entrar se selecciona todo (se pisa tipeando) y al salir se lee
// «1,000», igual que `moneda()` en el resto de la ficha.

import { useRef, useState } from 'react';
import '../tabs/venta.css';

/**
 * Lo tipeado → el número que se guarda ('1000.5'), o '' si no hay nada.
 * La coma y el punto valen los dos: un solo separador seguido de exactamente tres cifras es de
 * miles («1.000», «1,000»); cualquier otro es el decimal («1,5», «1.000,50», «1,000.50»).
 */
export function leerMonto(texto) {
  const limpio = String(texto ?? '').replace(/[^\d.,]/g, '');
  const cifras = limpio.replace(/\D/g, '');
  if (!cifras) return '';
  const ultimo = Math.max(limpio.lastIndexOf('.'), limpio.lastIndexOf(','));
  const entero = (t) => t.replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0';
  if (ultimo < 0) return entero(limpio);
  const signos = limpio.replace(/\d/g, '');
  const cola = limpio.slice(ultimo + 1);
  const deMiles = cola.length === 3 && new Set(signos).size === 1 && ultimo > 0;
  if (deMiles) return entero(limpio);
  const decimales = cola.slice(0, 2);
  return `${entero(limpio.slice(0, ultimo))}${decimales ? `.${decimales}` : ''}`;
}

const enMiles = (valor) => {
  if (valor === '' || valor === null || valor === undefined) return '';
  const n = Number(valor);
  return Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '';
};

export default function CampoMonto({
  valor, onCambio, etiqueta, idRotulo, grande = false, invalido = false, requerido = false,
  autoFocus = false, onKeyDown, unidad = 'USD', id, disabled = false, estilo,
}) {
  // Lo que se está tipeando; `null` cuando el campo está quieto y muestra la cifra con miles.
  const [texto, setTexto] = useState(null);
  const input = useRef(null);
  const clases = ['ln-field', 'fi-monto', grande && 'fi-monto--grande', invalido && 'ln-field--invalid']
    .filter(Boolean).join(' ');

  return (
    // El clic en el «$» o en «USD» también entra al campo: todo el recuadro es el campo.
    <span className={clases} style={estilo} onMouseDown={(e) => {
      if (e.target === input.current || disabled) return;
      e.preventDefault();
      input.current?.focus();
    }}>
      <span className="fi-monto-signo" aria-hidden="true">$</span>
      <input
        ref={input}
        id={id}
        disabled={disabled}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        placeholder="0"
        value={texto ?? enMiles(valor)}
        aria-label={idRotulo || id ? undefined : etiqueta}
        aria-labelledby={idRotulo}
        aria-required={requerido ? 'true' : undefined}
        aria-invalid={invalido ? 'true' : undefined}
        autoFocus={autoFocus}
        onKeyDown={onKeyDown}
        onFocus={(e) => {
          const el = e.target;
          setTexto(valor === null || valor === undefined ? '' : String(valor));
          requestAnimationFrame(() => el.select());
        }}
        onBlur={() => setTexto(null)}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,]/g, '');
          setTexto(t);
          onCambio(leerMonto(t));
        }}
      />
      {unidad && <span className="ln-unit">{unidad}</span>}
    </span>
  );
}
