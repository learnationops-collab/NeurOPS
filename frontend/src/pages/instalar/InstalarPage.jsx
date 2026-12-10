// /instalar (ADR-W493): el link para instalar Work en el teléfono, como el /instalar de la Academia. Pública: se
// manda por WhatsApp a quien todavía no entró. Instalada, Work abre a pantalla completa en el espacio de cada uno.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Download, MoreVertical, Share, PlusSquare } from 'lucide-react';
import { Button } from '../../components/standard';
import useInstalarApp from './useInstalarApp';
import './instalar.css';

const LINK = `${window.location.origin}/instalar`;

const Paso = ({ n, children }) => (
    <li className="ins-paso"><span className="ins-n" aria-hidden="true">{n}</span><span>{children}</span></li>
);

function Pasos({ plataforma }) {
    if (plataforma === 'ios') {
        return (
            <ol className="ins-pasos" aria-label="Cómo instalarla en iPhone">
                <Paso n={1}>Tocá <b>Compartir</b> <Share size={16} aria-label="(el cuadrado con la flecha)" /> en la barra de Safari.</Paso>
                <Paso n={2}>Elegí <b>Agregar a inicio</b> <PlusSquare size={16} aria-hidden="true" /> y tocá <b>Agregar</b>.</Paso>
            </ol>
        );
    }
    return (
        <ol className="ins-pasos" aria-label="Cómo instalarla en Android">
            <Paso n={1}>Abrí el menú del navegador <MoreVertical size={16} aria-label="(los tres puntos)" />.</Paso>
            <Paso n={2}>Elegí <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.</Paso>
        </ol>
    );
}

function EnLaPc() {
    const [copiado, setCopiado] = useState(false);
    const copiar = () => navigator.clipboard?.writeText(LINK).then(() => setCopiado(true)).catch(() => setCopiado(false));
    return (
        <div className="ins-pc">
            <p>Abrí este link en tu teléfono:</p>
            <div className="ins-link">
                <code>{LINK}</code>
                <Button icon={copiado ? <Check size={15} /> : <Copy size={15} />} onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</Button>
            </div>
        </div>
    );
}

export default function InstalarPage() {
    const { plataforma, instalada, puedeInstalar, instalar } = useInstalarApp();
    return (
        <main className="ins">
            <div className="ins-aura" aria-hidden="true"><i /><i /></div>
            <section className="ins-caja">
                <img className="ins-logo" src="/icon-192.png" alt="" width="88" height="88" />
                <h1>Instalá Work en tu teléfono</h1>
                <p className="ins-sub">Se abre directo en tu espacio, a pantalla completa, sin buscar la pestaña.</p>
                {instalada ? (
                    <div className="ins-lista">
                        <p className="ins-ok"><Check size={18} aria-hidden="true" />Ya está instalada.</p>
                        <Link className="ins-entrar" to="/">Entrar</Link>
                    </div>
                ) : puedeInstalar ? (
                    <Button variant="primary" size="md" icon={<Download size={18} />} onClick={instalar} className="ins-btn">Instalar</Button>
                ) : plataforma === 'pc' ? <EnLaPc /> : <Pasos plataforma={plataforma} />}
            </section>
        </main>
    );
}
