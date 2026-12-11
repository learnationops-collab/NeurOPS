// Las preguntas de Learnito de una reunión: a quién, su estado y la respuesta (con dónde se respondió). Las de quien
// mira se responden acá igual que en la tarjeta del chat.
import { useState } from 'react';
import { Button, Chip, Input } from '../../../components/standard';
import { ESTADO_PREGUNTA, TIPO_PREGUNTA } from './filtros';

function Responder({ q, accion, haciendo }) {
    const [texto, setTexto] = useState('');
    const [abierto, setAbierto] = useState(false);
    const mandar = (cuerpo) => accion({ accion: 'responder', pregunta: q.id, ...cuerpo }, 'Respondida');
    if (q.opciones?.length) {
        return (
            <span className="rl-acc">
                {q.opciones.map(o => <Button key={o.valor} disabled={haciendo} onClick={() => mandar({ valor: o.valor })}>{o.texto}</Button>)}
                <Button variant="ghost" disabled={haciendo} onClick={() => accion({ accion: 'proxima', pregunta: q.id }, 'Va a la próxima reunión')}>A la próxima reunión</Button>
            </span>
        );
    }
    if (!abierto) {
        return (
            <span className="rl-acc">
                <Button variant="primary" onClick={() => setAbierto(true)}>Responder</Button>
                <Button variant="ghost" disabled={haciendo} onClick={() => accion({ accion: 'proxima', pregunta: q.id }, 'Va a la próxima reunión')}>A la próxima reunión</Button>
            </span>
        );
    }
    return (
        <form className="rl-responder" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) mandar({ texto }); }}>
            <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Tu respuesta…" autoFocus aria-label="Respuesta" />
            <Button type="submit" variant="primary" disabled={haciendo || !texto.trim()}>Enviar</Button>
        </form>
    );
}

export default function Preguntas({ d, accion, haciendo }) {
    const personas = d.tarjeta?.personas || [];
    const filas = personas.flatMap(p => p.preguntas.map(q => ({ ...q, quien: p })));
    if (!filas.length) return null;
    return (
        <section>
            <p className="rl-rotulo">Preguntas de Learnito</p>
            <div className="rl-tabla">
                {filas.map(q => {
                    const e = ESTADO_PREGUNTA[q.estado] || ESTADO_PREGUNTA.abierta;
                    return (
                        <div key={q.id} className="rl-fila rl-fila--pregunta">
                            <span className="rl-fila-t"><span className="rl-tipo">{TIPO_PREGUNTA[q.tipo] || q.tipo}</span>{q.texto}
                                {q.minuto && <span className="rl-marca">{q.minuto}</span>}</span>
                            <span className="rl-quien">{q.quien.yo ? 'Vos' : q.quien.nombre}</span>
                            <Chip subtle color={e.c}>{e.t}</Chip>
                            {(q.respuesta?.texto || q.donde) && (
                                <span className="rl-cita">{q.respuesta?.texto && `«${q.respuesta.texto}»`}{q.respuesta?.quien && ` · ${q.respuesta.quien}`}{q.donde && ` · ${q.donde}`}</span>
                            )}
                            {q.quien.yo && q.estado === 'abierta' && <Responder q={q} accion={accion} haciendo={haciendo} />}
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
