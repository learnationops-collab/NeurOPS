from flask import Blueprint

bp = Blueprint('external_academy_api', __name__)

from . import academy, academy_chat, academy_whatsapp, agenda, agenda_reuniones, agenda_sesiones, agent, correo, discord, learnito, notas_meet, puente, reuniones_chat
