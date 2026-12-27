// Crear algo con solo un nombre, en la fila del título. onCrear(nombre) devuelve un texto de error, o nada si
// creó. Sin nada creado todavía va la caja grande de cada sección, en el centro.

import { useState } from 'react';
import { Button, FieldError, InputGroup } from '../../../components/standard';
import { Icono } from './base';
import './crearEnBarra.css';

export default function CrearEnBarra({ label, ph, onCrear, hidden, id = 'nuevo-nombre' }) {
    const [valor, setValor] = useState('');
    const [err, setErr] = useState('');
    const enviar = (e) => {
        e.preventDefault();
        const r = onCrear(valor.replace(/\s+/g, ' ').trim()) || '';
        setErr(r);
        if (r) e.currentTarget.querySelector('input').focus();
        else setValor('');
    };
    return (
        <InputGroup as="form" className="crear-barra" invalid={!!err} prefix={<Icono n="plus" />} hidden={hidden} noValidate onSubmit={enviar}>
            <label className="sr" htmlFor={id}>{label}</label>
            <input id={id} type="text" maxLength={80} autoComplete="off" placeholder={ph} value={valor}
                aria-invalid={!!err || undefined} aria-describedby={err ? id + '-err' : undefined}
                onChange={e => { setValor(e.target.value); if (err) setErr(''); }} />
            <Button variant="primary" type="submit">Crear</Button>
            {err && <FieldError id={id + '-err'}><span>{err}</span></FieldError>}
        </InputGroup>
    );
}
