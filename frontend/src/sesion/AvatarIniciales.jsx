// El avatar de una cuenta: sus iniciales en un círculo (09/12/2026, ADR-W453; reemplaza a los personajes).
import { initials } from '../components/standard/Controls';

export default function AvatarIniciales({ nombre, size = 40 }) {
    return (
        <span className="av-iniciales" aria-hidden="true"
            style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>
            {initials(nombre)}
        </span>
    );
}
