import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { LinkButton } from '../../standard';
import ModalConfirmacion from '../../ui/ModalConfirmacion';

/**
 * «Reenviar aviso» de un pago (ADR-W711): vuelve a publicar su tarjeta en Wins, sin tocar el pago.
 * Se confirma porque sale como un mensaje nuevo para todo el equipo. `children` dice qué pago es.
 */
const ReenviarAviso = ({ onReenviar, children }) => {
    const [abierto, setAbierto] = useState(false);
    return (
        <>
            <LinkButton icon={<Send />} aria-haspopup="dialog" onClick={() => setAbierto(true)}>Reenviar aviso</LinkButton>
            {abierto && (
                <ModalConfirmacion titulo="¿Reenviar el aviso a Ágora?" confirmar="Reenviar" confirmando="Reenviando…"
                    onConfirmar={() => onReenviar?.()} onCerrar={() => setAbierto(false)}>
                    <span>{children}</span>
                    <span>Sale como un mensaje nuevo en Wins. El pago no se duplica.</span>
                </ModalConfirmacion>
            )}
        </>
    );
};

export default ReenviarAviso;
