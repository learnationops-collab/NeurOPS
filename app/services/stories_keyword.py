"""Marketing › Stories › «Nueva keyword» (Ops y Ventas 21/12, t7): la palabra de las stories se declara antes de
publicarlas, sin pasar por el Inbox.

Crea la campaña orgánica solo de historias, vigente 24 h desde ahora (lo que dura una story: al otro día la
respuesta ya no cae en ese flujo), con las variantes de siempre de la palabra y el reparto de la última campaña de
historias. El flujo es uno que ya corre (Lead Magnet, Direct Sale…) o, por defecto, una copia del estándar de
historias con el link del recurso. Los textos y la vigencia se cambian después en el Inbox, como cualquier campaña.
"""
from datetime import timedelta

from app import db
from app.automatizaciones import campanas, servicio
from app.automatizaciones.modelos import AutCampana, AutFlujo
from app.automatizaciones.reparto import setters_activos
from app.models.marketing import clave_de_palabra

DURA = timedelta(hours=24)
VARIANTES = ('{p}', 'QUIERO {p}', 'HOLA {p}', '{p} PORFA', '{p} GRACIAS')
# El estándar: los textos del flujo de historia que más se usó (GANAS, 07/12); solo cambia el link.
TEXTOS = ('Como va, {{primer_nombre}}?', 'Aquí te lo paso', None,
          'Che y para cuál examen te estas preparando? Tipo el ENARM, el MIR, los STEPs, el EUNACOM, en las '
          'Universidades de Colombia, o cuál?', 'O no sos médico? jaj')


class KeywordInvalida(ValueError):
    pass


def _grafo_estandar(palabra, link):
    contenido = [{'tipo': 'texto', 'texto': link if t is None else t, 'escribiendo': 3} for t in TEXTOS]
    return {
        'disparadores': [{'id': 'd1', 'canal': 'dm', 'coincidencia': 'exacta', 'palabras': [f'TEST{palabra}']}],
        'inicio': 'recurso', 'posicion_inicio': {'x': -300, 'y': 0},
        'nodos': [{'id': 'recurso', 'tipo': 'mensaje', 'posicion': {'x': 0, 'y': 0}, 'contenido': contenido,
                   'espera': {'guardar_en': 'examen'}},
                  {'id': 'fin', 'tipo': 'fin', 'posicion': {'x': 300, 'y': 0}}],
        'conexiones': [{'id': 'c1', 'desde': 'recurso', 'salida': 'respuesta', 'hacia': 'fin'}],
    }


def flujos():
    """Los flujos que se pueden elegir: los que corren."""
    return [{'id': f.id, 'nombre': f.nombre} for f in AutFlujo.query.order_by(AutFlujo.nombre).all()
            if campanas.corre(f) and f.inactividad_de_id is None]


def _reparto():
    """Setters y pesos de la última campaña de historias, para que la nueva se reparta igual."""
    ultima = (AutCampana.query.filter(AutCampana.tipo == 'organico', AutCampana.solo_historias.is_(True))
              .order_by(AutCampana.id.desc()).first())
    activos = {u.id for u in setters_activos()}
    filas = [s for s in (ultima.setters if ultima else []) if s.user_id in activos]
    if not filas:
        return {}
    return {'setters': [s.user_id for s in filas], 'pesos': {str(s.user_id): s.peso or 1 for s in filas}}


def crear(palabra, link=None, flujo_id=None, por=None):
    """La campaña de historias de `palabra` por 24 h. Valida todo antes de crear el flujo estándar."""
    clave = clave_de_palabra(palabra)
    if not clave:
        raise KeywordInvalida('Escribí la palabra clave')
    momento = servicio.ahora()
    hasta = momento + DURA
    palabras = [v.format(p=clave) for v in VARIANTES]
    choques = campanas.conflictos({clave_de_palabra(p): p for p in palabras}, momento, hasta, solo_historias=True)
    if choques:
        otra = choques[0][1]
        raise KeywordInvalida(f'{clave} ya tiene campaña vigente («{otra.nombre}»): las respuestas ya reciben ese flujo. '
                              'Para cambiarlo, editala en Inbox › Campañas')
    if flujo_id is not None:
        flujo = db.session.get(AutFlujo, flujo_id)
        if not campanas.corre(flujo):
            raise KeywordInvalida('Ese flujo no está corriendo')
    else:
        link = (link or '').strip()
        if not link.startswith(('http://', 'https://')):
            raise KeywordInvalida('Pegá el link del recurso (empieza con https://) o elegí un flujo')
        flujo = AutFlujo(nombre=f'Orgánico · Historia {clave}'[:150], grafo=_grafo_estandar(clave, link))
        db.session.add(flujo)
        db.session.flush()
        errores = servicio.publicar(flujo)
        if errores:
            db.session.rollback()
            raise KeywordInvalida(f'El flujo estándar no se pudo publicar: {errores[0]}')
    campana = AutCampana()
    datos = {'nombre': f'Orgánico · Historia {clave}', 'embudo': 'setting', 'tipo': 'organico', 'solo_historias': True,
             'desde': momento, 'hasta': hasta, 'flujo_id': flujo.id, 'palabras': palabras, **_reparto()}
    try:
        campanas.guardar(campana, datos, por=por, motivo=f'Nueva keyword de stories {clave} (Marketing)')
    except campanas.ErrorDeCampana as e:
        db.session.rollback()
        raise KeywordInvalida(str(e))
    db.session.add(campana)
    db.session.commit()
    return {'clave': clave, 'campana_id': campana.id, 'flujo': flujo.nombre, 'hasta': hasta.isoformat() + 'Z'}
