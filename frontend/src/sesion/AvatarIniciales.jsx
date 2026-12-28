// El avatar de una cuenta: su foto si la cargó (ADR-W477) y, si no, sus iniciales en un círculo (ADR-W453).
import { useState } from 'react';
import { initials } from '../components/standard/Controls';
import { useFoto } from './fotos';
import './avatarIniciales.css';

export default function AvatarIniciales({ nombre, size = 40, userId = null }) {
    const foto = useFoto(userId);
    const [rota, setRota] = useState('');
    const estilo = { width: size, height: size, fontSize: Math.round(size * 0.36) };
    if (foto && rota !== foto) {
        return (
            <span className="av-iniciales av-foto" aria-hidden="true" style={estilo}>
                <img src={foto} alt="" draggable={false} onError={() => setRota(foto)} />
            </span>
        );
    }
    return (
        <span className="av-iniciales" aria-hidden="true" style={estilo}>
            {initials(nombre)}
        </span>
    );
}
