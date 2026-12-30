// Mandar una foto por el chat (ADR-W712): el botón de la caja o pegarla con Ctrl+V abre esta vista previa. En WhatsApp
// puede llevar un texto debajo; Instagram manda la foto sola. Lo que no es JPG o PNG, o pesa mucho, se convierte acá.
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Send } from 'lucide-react';
import { Button, IconButton, Modal, ModalHeader, TextArea, toast } from '../../../components/standard';
import { inboxApi } from '../api';

const DIRECTAS = ['image/jpeg', 'image/png'];
const TOPE = 5 * 1024 * 1024; // el de Meta para una imagen
const LADO = 2048;

export const imagenDe = (archivos) => [...(archivos || [])].find((f) => f.type.startsWith('image/')) || null;

async function lista(archivo) {
    if (DIRECTAS.includes(archivo.type) && archivo.size <= TOPE) return archivo;
    const mapa = await createImageBitmap(archivo);
    const escala = Math.min(1, LADO / Math.max(mapa.width, mapa.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(mapa.width * escala);
    lienzo.height = Math.round(mapa.height * escala);
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff'; // el JPG no tiene transparencia
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise((ok) => { lienzo.toBlob(ok, 'image/jpeg', 0.88); });
    if (!blob) throw new Error('sin imagen');
    return new File([blob], `${(archivo.name || 'imagen').replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
}

export function BotonImagen({ disabled, onElegir }) {
    const entrada = useRef(null);
    return (
        <>
            <IconButton size="sm" label="Mandar una imagen" data-tip="Imagen|También podés pegarla en la caja" icon={<ImagePlus size={15} />} disabled={disabled}
                onClick={() => entrada.current?.click()} />
            <input ref={entrada} type="file" accept="image/*" hidden onChange={(e) => {
                const f = imagenDe(e.target.files);
                e.target.value = '';
                if (f) onElegir(f); else toast('Elegí una imagen', 'error');
            }} />
        </>
    );
}

// `onMandar({ imagen_id, texto? }, rotulo)`: ya subida, sale como cualquier mensaje del chat.
export function MandarImagen({ archivo, conTexto, textoInicial, onCerrar, onMandar }) {
    const [url, setUrl] = useState(null);
    const [texto, setTexto] = useState(conTexto ? textoInicial : '');
    const [subiendo, setSubiendo] = useState(false);
    useEffect(() => {
        const u = URL.createObjectURL(archivo);
        setUrl(u);
        return () => URL.revokeObjectURL(u);
    }, [archivo]);
    const mandar = async () => {
        setSubiendo(true);
        let foto;
        try {
            foto = await lista(archivo);
        } catch {
            toast('Ese formato no se puede abrir acá: probá con una JPG o PNG', 'error');
            setSubiendo(false);
            return;
        }
        try {
            const form = new FormData();
            form.append('file', foto);
            const { id } = await inboxApi.subirImagen(form);
            const leyenda = texto.trim();
            onMandar({ imagen_id: id, ...(leyenda ? { texto: leyenda } : {}) }, leyenda || 'Imagen');
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo subir la imagen', 'error');
            setSubiendo(false);
        }
    };
    return (
        <Modal onClose={onCerrar} className="cv-audios" labelledBy="cv-imagen-t">
            <ModalHeader icon={<ImagePlus size={18} />} title="Mandar imagen" titleId="cv-imagen-t" onClose={onCerrar} />
            <div className="cv-seg-form">
                {url && <img className="cv-imagen-vista" src={url} alt="La imagen que vas a mandar" />}
                {conTexto && <TextArea value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Texto de la imagen" placeholder="Agregar un texto (opcional)" maxLength={1000} />}
            </div>
            <div className="cv-modal-pie">
                <Button onClick={onCerrar}>Cancelar</Button>
                <Button variant="primary" icon={<Send />} disabled={subiendo} onClick={mandar}>{subiendo ? 'Subiendo…' : 'Mandar'}</Button>
            </div>
        </Modal>
    );
}
