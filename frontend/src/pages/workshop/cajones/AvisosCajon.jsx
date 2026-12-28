// Los avisos (lo que hay que resolver) y «Cómo funciona».
import { CalendarPlus, Check, Download, Link, MessageCircle, Send, Users } from 'lucide-react';
import Cajon from './Cajon';
import { Boton, Ico, Vacio } from '../piezas';
import { useWk } from '../contexto';
import { bajarExtension } from '../datos/extension';

export function AvisosCajon({ onCerrar }) {
    const { avisos } = useWk();
    return (
        <Cajon titulo="Avisos" onCerrar={onCerrar}>
            {!avisos.length && <Vacio Icono={Check} titulo="Todo en orden" />}
            {avisos.map((a) => (
                <div key={a.id} className="pn av-i">
                    <Ico de={a.Icono} className="wa" /><div><p className="fuerte">{a.titulo}</p><p className="t2 sm">{a.detalle}</p></div>
                    <Boton onClick={() => { onCerrar(); a.hacer(); }}>{a.boton}</Boton>
                </div>
            ))}
        </Cajon>
    );
}

const COMO = [
    [CalendarPlus, 'Siempre hay dos clases por delante: esta y la siguiente.'], [Send, 'Los flujos de Broadcasts salen solos.'],
    [MessageCircle, 'A mano quedan los mensajes del grupo: WhatsApp no deja automatizarlos.'], [Link, 'Vos creás los grupos y pegás sus links.'],
    [Users, 'La extensión de Chrome cuenta miembros, lee números y cuenta el vivo.'],
];
const INSTALAR = ['Descomprimí el archivo', 'Abrí chrome://extensions', 'Prendé «Modo de desarrollador»', 'Tocá «Cargar descomprimida»', 'Abrí Work una vez: se conecta sola'];

export function AyudaCajon({ onCerrar }) {
    const { datos } = useWk();
    return (
        <Cajon titulo="Cómo funciona" onCerrar={onCerrar}>
            <ul className="como">{COMO.map(([Icono, texto]) => <li key={texto}><Ico de={Icono} className="mg" />{texto}</li>)}</ul>
            <Boton Icono={Download} onClick={bajarExtension}>Bajar extensión {datos.extension_ultima || ''}</Boton>
            <details className="pn det-x"><summary>Cómo se instala</summary><ol>{INSTALAR.map((x) => <li key={x}>{x}</li>)}</ol></details>
        </Cajon>
    );
}
