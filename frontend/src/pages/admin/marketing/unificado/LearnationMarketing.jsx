import { useState } from 'react';
import PanelMarketing from '../../../operations/marketing/PanelMarketing';

// Learnation Marketing dentro de Marketing (ADR-W612): el mismo iframe que vivía en Operaciones (ADR-W278). Se monta
// la primera vez que se abre la sección y queda montado (escondido) al irse: volver no recarga el artifact.
const LearnationMarketing = ({ visible }) => {
    const [abierto, setAbierto] = useState(visible);
    if (visible && !abierto) setAbierto(true);
    if (!abierto) return null;
    return <div hidden={!visible}><PanelMarketing /></div>;
};

export default LearnationMarketing;
