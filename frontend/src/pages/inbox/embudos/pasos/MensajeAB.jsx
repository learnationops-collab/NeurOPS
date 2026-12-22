// Un mensaje del bot con sus variantes A/B (ADR-W628, mockup flujos v4): pestañas A · B · C con el porcentaje de
// gente que recibe cada una, el texto de la elegida y cómo le va (a cuántos les llegó y cuántos contestaron en 24 h).
// Solo cambia el texto: los botones y el camino son los mismos para todas.
import { useState } from 'react';
import { Lock, Plus } from 'lucide-react';
import { Card, Chip, LinkButton, Segmented, Select, TextArea } from '../../../../components/standard';
import { LARGO } from '../../flujos/EditorMensajes';

const IDS = ['b', 'c'];
const PESOS = [10, 20, 25, 30, 33, 40, 50, 60, 67, 70, 75, 80, 90];
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '—');

export default function MensajeAB({ paso, valor, editado, medidas, onCambiar, onRestaurar }) {
    const [ver, setVer] = useState('a');
    const { textos, variantes } = valor;
    const pesoA = 100 - variantes.reduce((s, v) => s + (v.peso || 0), 0);
    const actual = ver === 'a' ? null : variantes.find((v) => v.id === ver);
    const mostrados = actual ? actual.textos : textos;
    const poner = (lista) => onCambiar(actual
        ? { textos, variantes: variantes.map((v) => (v.id === ver ? { ...v, textos: lista } : v)) }
        : { textos: lista, variantes });
    const sumar = () => {
        const id = IDS.find((x) => !variantes.some((v) => v.id === x));
        const peso = Math.floor(100 / (variantes.length + 2));
        onCambiar({ textos, variantes: [...variantes.map((v) => ({ ...v, peso })), { id, textos: [...textos], peso }] });
        setVer(id);
    };
    const quitar = () => { onCambiar({ textos, variantes: variantes.filter((v) => v.id !== ver) }); setVer('a'); };
    const fila = (id) => medidas?.[id];
    const opciones = [{ value: 'a', label: `A · ${pesoA} %` }, ...variantes.map((v) => ({ value: v.id, label: `${v.id.toUpperCase()} · ${v.peso} %` }))];
    const m = fila(ver);
    return (
        <Card as="section" className={`em-paso${editado ? ' em-paso--editado' : ''}`}>
            <div className="em-paso-cab">
                <span className="t-rotulo">Mensaje · Paso {paso.numero}</span>
                {paso.nombre && <b>{paso.nombre}</b>}
                {editado && <Chip subtle color="var(--warning)">Editado</Chip>}
            </div>
            <div className="ps-ab">
                {variantes.length > 0 && <Segmented size="sm" value={ver} onChange={setVer} label="Variante" options={opciones} />}
                {variantes.length < IDS.length && <LinkButton icon={<Plus size={13} />} onClick={sumar}>Variante</LinkButton>}
            </div>
            {mostrados.map((t, i) => (
                <div key={`${ver}:${i}`} className="em-texto">
                    <TextArea value={t} aria-label={`Texto ${i + 1} de la variante ${ver.toUpperCase()}`} invalid={t.length > LARGO || !t.trim()}
                        onChange={(e) => poner(mostrados.map((x, j) => (j === i ? e.target.value : x)))} />
                    <span className={`em-largo${t.length > LARGO ? ' em-largo--pasado' : ''}`}>{t.length} / {LARGO}</span>
                </div>
            ))}
            {variantes.length > 0 && (
                <div className="ps-ab-pie">
                    {actual && (
                        <Select size="sm" label="A cuántos les llega" value={String(actual.peso)}
                            options={[...new Set([...PESOS, actual.peso])].sort((a, b) => a - b).filter((x) => x <= actual.peso + pesoA - 1)
                                .map((x) => ({ value: String(x), label: `Le llega al ${x} %` }))}
                            onChange={(x) => onCambiar({ textos, variantes: variantes.map((v) => (v.id === ver ? { ...v, peso: Number(x) } : v)) })} />
                    )}
                    <span className="t-cap mut40">{m ? `Le llegó a ${m.enviados} · contestó el ${pct(m.contestaron, m.enviados)} en 24 h` : 'Todavía sin envíos medidos'}</span>
                    {actual && <LinkButton onClick={quitar}>Quitar la variante {ver.toUpperCase()}</LinkButton>}
                </div>
            )}
            {paso.botones.length > 0 && (
                <div className="em-botones">
                    <span className="t-cap mut40">Botones</span>
                    {paso.botones.map((b) => <Chip key={b} subtle icon={<Lock />} data-tip="Los botones son los mismos en todas las variantes">{b}</Chip>)}
                </div>
            )}
            {editado && <LinkButton onClick={onRestaurar}>Volver al publicado</LinkButton>}
        </Card>
    );
}
