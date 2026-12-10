"""Quién cobra. Desde el 10/12/2026 cobra Marlon: toda la deuda en cuotas, también la que era de Jean Carlo (se
fue el 05/12), salvo la de los closers de `COBRAN_LO_SUYO`, que cobran la de sus agendas (Andrés). Antes
(27/10) cobraba todo Jean Carlo. Manda en el dashboard del closer, la cola de cobro («Llamadas cerradas» y
los seguimientos de cobro) y el closer que Work le avisa a Deudores de la Academia.
Para volver a repartir por dueño de la agenda, `COBRADOR_EMAIL = None`."""
from sqlalchemy import func

COBRADOR_EMAIL = 'marlongarcia27948@gmail.com'
COBRAN_LO_SUYO = {'andres.r.aguilar.9@gmail.com'}


def cobrador():
    """El usuario que cobra la deuda, o None (cada lugar usa su criterio de siempre)."""
    if not COBRADOR_EMAIL:
        return None
    from app.models import User
    usuario = User.query.filter(func.lower(User.email) == COBRADOR_EMAIL).first()
    return usuario if usuario and usuario.is_active else None


def ids_que_cobran_lo_suyo():
    """Los ids de los closers activos que cobran la deuda de sus propias agendas."""
    from app.models import User
    return {u.id for u in User.query.filter(func.lower(User.email).in_(COBRAN_LO_SUYO), User.is_active.is_(True))}


def cobra_lo_suyo(email):
    return (email or '').strip().lower() in COBRAN_LO_SUYO
