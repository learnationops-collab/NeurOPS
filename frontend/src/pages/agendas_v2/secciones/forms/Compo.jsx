// Caja grande para crear lo primero con solo un nombre: va en el centro, con la lista vacía. Después se crea
// desde la fila del título (ui/CrearEnBarra).
// onCrear(nombre) devuelve un texto de error, o nada si creó. sug: contenido extra abajo (sugerencias).

import { useState } from 'react';
import { Humo, HUMO_MARCA, Icono } from '../../ui/base';
import { Button, FieldError, InputGroup } from '../../../../components/standard';

export default function Compo({ tit, soloTit, ph, onCrear, sug, id = 'nuevo-nombre', maxLength = 80 }) {
    const [valor, setValor] = useState('');
    const [err, setErr] = useState('');
    const enviar = (e) => {
        e.preventDefault();
        const r = onCrear(valor.replace(/\s+/g, ' ').trim());
        if (r) { setErr(r); return; }
        setErr('');
        setValor('');
        const i = e.currentTarget.querySelector('input');
        if (i && document.body.contains(i)) i.focus();
    };
    return (
        <section className="compo caja compo--solo">
            <Humo clase="humo--hero" cols={HUMO_MARCA} />
            <div className="compo-txt">
                <span className="compo-icono"><Icono n="plus" s={19} /></span>
                <div style={{ display: 'grid', gap: 4 }}><h2 className="t-h3">{soloTit}</h2></div>
            </div>
            <div className="compo-accion">
                <InputGroup as="form" noValidate onSubmit={enviar}>
                    <label className="sr" htmlFor={id}>{tit}</label>
                    <input id={id} type="text" maxLength={maxLength} autoComplete="off" placeholder={ph} value={valor}
                        aria-invalid={err ? true : undefined} aria-describedby={err ? id + '-err' : undefined}
                        onChange={e => { setValor(e.target.value); if (err) setErr(''); }} />
                    <Button variant="primary" icon={<Icono n="plus" />} type="submit">Crear</Button>
                </InputGroup>
                {err && <FieldError id={id + '-err'}><span>{err}</span></FieldError>}
                {sug}
            </div>
        </section>
    );
}
