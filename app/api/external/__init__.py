from flask import Blueprint

bp = Blueprint('external_academy_api', __name__)

from . import academy, academy_chat, agenda, agent, correo, discord, learnito, notas_meet
