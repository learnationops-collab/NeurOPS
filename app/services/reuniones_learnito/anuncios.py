"""Learnito anuncia las reuniones grupales del equipo en el canal de su equipo, 20 minutos antes.

Grupal = dos o más invitados (el mismo criterio que las notas, ADR-W521). El canal de cada serie sale de `CANALES`,
armado a mano el 16/12/2026 con las series vigentes; una serie que no está ahí no se anuncia (las nuevas esperan
el sistema para elegirlo). Lo ya anunciado queda en `reuniones_learnito.anunciadas` ({id de la fecha: ISO}).
Corre cada 5 minutos (reminder_scheduler); REUNIONES_LEARNITO_APAGADO=1 lo apaga junto con lo demás.
"""
import logging
from datetime import datetime, timedelta, timezone

from app.services.reuniones_learnito import chat, config

logger = logging.getLogger(__name__)

ANTES_MIN = 20
MINUTOS = 5
GUARDAR_DIAS = 2

# id de la serie en «🎥 Team Meetings» → slug del canal del equipo en la Academia.
CANALES = {
    'o0hkn5s0fetmu03en4uq38btao': 'fulfillment',  # Grupales
    'pe2ekujctsd9culjcsicj20ib4': 'fulfillment',  # Edu: Estrategia
    'h75io588apkkl88r40kla7l6tk': 'fulfillment',  # Edu: Sesiones 1 a 1
    'cttfaecr69f1p8rb2pkvsuk65c': 'fulfillment',  # Contactos
    'uoj0ink7ntfk321qnnec1ka6vc': 'fulfillment',  # Resultados
    'rekiio7190u1cdg7e07mafqeqq': 'ventas',  # Sales Team
    'hog9feims9s10eoqu5n16c5ti5': 'ventas',  # Marlon & Mario | Coaching
    'dfg1c1ghkmdqq3ni1u2r0ej4n8': 'ventas',  # Marlon & Mario | Sales Plan
    '5t6446rcs5fu8k5443jjfg7684': 'marketing',  # Marketing | M&M
    # Las de Mario y Santiago solos: Desarrollo, que solo ven ellos dos.
    '8gjd08ogl70va3jpb4i4dtbgqc': 'desarrollo',  # Estrategia
    'cm2fj5ioork2kuqo6fld92gml0': 'desarrollo',  # Setting & Thalamus
    '7v6uf04nomc5atiast2es46h8c': 'desarrollo',  # Marketing
    'o3j710mlh40b64mcf61pi4l5sk': 'desarrollo',  # Ventas
    'aldrtp5bliki208nahkug55228': 'desarrollo',  # Resultados: Ops
}

# Además de los invitados: Dari va a todo lo de Fulfillment aunque la serie no lo invite.
ETIQUETA_SIEMPRE = {'fulfillment': ['asistentevirtualdariangonzalez@gmail.com']}


def _texto(f, minutos):
    texto = f'En {minutos} minutos: **{f["titulo"]}**.'
    return texto + (f'\nMeet: {f["meet"]}' if f.get('meet') else '')


def vuelta():
    """Anuncia las que empiezan en los próximos ANTES_MIN minutos. → cuántas anunció."""
    from app.agendas_v2 import reuniones_fechas

    if config.apagado() or not chat.disponible():
        return 0
    ahora = datetime.now(timezone.utc)
    lista = reuniones_fechas.fechas(ahora, ahora + timedelta(minutes=ANTES_MIN))
    if not lista:
        return 0
    hechas = dict(config.datos().get('anunciadas') or {})
    ahora_ms = int(ahora.timestamp() * 1000)
    n = 0
    for f in lista:
        canal = CANALES.get(f['serie'])
        if not canal or len(f['invitados']) < 2 or f['id'] in hechas or f['inicio'] <= ahora_ms:
            continue
        minutos = max(1, round((f['inicio'] - ahora_ms) / 60000))
        if chat.publicar_texto(canal, _texto(f, minutos), menciones=list(dict.fromkeys([*f['invitados'], *ETIQUETA_SIEMPRE.get(canal, [])]))):
            hechas[f['id']] = ahora.isoformat()
            n += 1
    if n:
        corte = (ahora - timedelta(days=GUARDAR_DIAS)).isoformat()
        config._guardar({'anunciadas': {k: v for k, v in hechas.items() if v >= corte}})
    return n
