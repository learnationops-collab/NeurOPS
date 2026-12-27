// Lo que dice el aviso cuando alguien agenda: quién, con quién y cuándo es la sesión.

import { Avatar } from './base';

export default function AvisoAgenda({ nombre, persona, cuando }) {
    return (
        <span className="av-nueva">
            {persona && <Avatar p={persona} clase="avatar--sm" />}
            <span><b>{nombre || 'Nueva agenda'}</b>{nombre ? ' agendó' : ''}{persona ? ' con ' + persona.nombre : ''}{cuando && <em>{cuando}</em>}</span>
        </span>
    );
}
