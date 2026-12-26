"""La prueba de una tanda grande de la campaña (ADR-W655): salen unos PRUEBA, espera ESPERA y recién ahí sigue el resto.

Si la prueba salió mal no sigue: deja el motivo en `WaCampanaTanda.freno`, avisa, y sigue solo si alguien lo pide
(«Mandar el resto»). Lo que no salga hasta que cierre el día vence, como siempre.
"""
from datetime import timedelta

from app import db
from app.models.tag import TARGET_IG_CONTACT, Tag
from app.models.whatsapp import WaEnvio
from app.models.whatsapp_campana import WaCampana, WaCampanaTanda
from app.whatsapp import audiencia

PRUEBA, ESPERA = 100, timedelta(minutes=60)
DESDE = 250  # una tanda más chica sale de corrido
SIGUE = 'ok'  # en `freno`: ya se revisó y el resto puede salir
MAX_ERRORES = 0.10  # errores que no son de la persona (plantilla, pago, parámetros)
MAX_SIN_ENTREGA = 0.60  # los que WhatsApp no entrega; el 23/12 fueron 57 % y no había nada roto
MAX_BAJAS = 0.05


def problema(filas):
    """Por qué el resto no tiene que salir, o None. `filas`: las de la prueba."""
    n = len(filas)
    codigos = [(e.error or '').split(':')[0] for e in filas if e.estado == WaEnvio.FALLO]
    sin_entrega = sum(c in audiencia.NO_ENTREGA for c in codigos)
    if len(codigos) - sin_entrega > n * MAX_ERRORES:
        return f'{len(codigos) - sin_entrega} de {n} fallaron con error'
    if sin_entrega > n * MAX_SIN_ENTREGA:
        return f'WhatsApp no entregó {sin_entrega} de {n}'
    desde = min(e.creado_en for e in filas)
    bajas = Tag.query.filter(Tag.target_type == TARGET_IG_CONTACT, Tag.name == audiencia.ETIQUETA_BAJA,
                             Tag.target_id.in_([str(e.contacto_id) for e in filas]), Tag.created_at >= desde).count()
    return f'{bajas} de {n} pidieron la baja' if bajas > n * MAX_BAJAS else None


def lotes_en_espera(ahora):
    """Los lotes de la campaña cuyo resto no puede salir ahora. Al cumplirse la espera revisa la prueba (una vez).
    Apagar la campaña también frena lo que falta de una tanda grande; al prenderla, sigue."""
    tandas = (WaCampanaTanda.query.filter(WaCampanaTanda.cantidad > DESDE,
                                          WaCampanaTanda.creado_en >= ahora - timedelta(days=1)).all())
    if not tandas:
        return set()
    c = WaCampana.query.first()
    if c is not None and not c.activa:
        return {t.lote for t in tandas}
    esperan = set()
    for t in tandas:
        if t.freno == SIGUE:
            continue
        if t.freno:
            esperan.add(t.lote)
            continue
        filas = WaEnvio.query.filter(WaEnvio.lote == t.lote, WaEnvio.enviado_en.isnot(None)).all()
        if len(filas) < PRUEBA:
            continue
        if ahora < max(e.enviado_en for e in filas) + ESPERA:
            esperan.add(t.lote)
            continue
        t.freno = problema(filas) or SIGUE
        if t.freno != SIGUE:
            esperan.add(t.lote)
            _avisar(t)
    return esperan


def _avisar(tanda):
    from app.services import avisos_service
    avisos_service.avisar('taller_alerta', 'rol', 'operator', 'La invitación al taller se frenó',
                          f'{tanda.freno}. El resto no sale hasta que toques «Mandar el resto» en Broadcast de WhatsApp.')


def frenada(event_id):
    """El motivo por el que está frenada la tanda de ese taller, si todavía le quedan pendientes, o None."""
    for t in WaCampanaTanda.query.filter(WaCampanaTanda.event_id == event_id, WaCampanaTanda.freno.isnot(None),
                                         WaCampanaTanda.freno != SIGUE):
        if WaEnvio.query.filter_by(lote=t.lote, estado=WaEnvio.PENDIENTE).first():
            return t.freno
    return None


def seguir():
    """«Mandar el resto»: suelta lo que esté frenado."""
    WaCampanaTanda.query.filter(WaCampanaTanda.freno.isnot(None), WaCampanaTanda.freno != SIGUE).update(
        {'freno': SIGUE}, synchronize_session=False)
    db.session.commit()
