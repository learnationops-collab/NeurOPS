"""Decide solo → Marlon (ADR-W370): el lead que decide solo («depende 100% de mí») ve primero los horarios de
Marlon; los de Mario, solo si toca «Ningún horario me sirve».

Crea la estrategia «Decide solo» (Marlon, y Mario en «Si ningún horario le sirve») justo antes del Segmento
Alfa, así el desborde sigue el mismo camino. Las reglas de los Segmentos Alfa, A y B que piden «depende 100% de
mí» pasan a ella; las que no preguntan quién decide suman una copia para el que decide solo, delante de la
original. El segmento A/B/C/D no cambia (no sale de la estrategia). Idempotente.

Uso (en el servidor):
  python scripts/decide_solo_marlon.py           # dry-run: prueba los casos y muestra cómo queda
  python scripts/decide_solo_marlon.py --apply   # lo guarda
"""
import copy
import os
import sys

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
os.environ['DISABLE_REMINDER_SCHEDULER'] = 'true'
os.environ['FOLLOWUP_REMINDERS_ENABLED'] = 'false'

from app import create_app  # noqa: E402

FORM_ID = 'dg6gukz9emx'
DECIDE, SOLO = 'qgnajtuxkuz', 'ognajtws1ke'
MARLON, MARIO = 'dgp5y8yrfl0', 'dv99k7tbaqs'
GRUPO = 'ws-decide-solo'
DE_CLOSERS = ('ws-seg-alfa', 'ws-seg-a', 'ws-seg-b')
ANTES_DE = 'ws-seg-alfa'
SUFIJO = '-solo'


def decide_en(regla):
    return next((c for c in regla.get('cond') or [] if c.get('q') == DECIDE), None)


def con_reglas(reglas):
    """Las reglas nuevas: las de closers con «decide solo» van a GRUPO; las que no preguntan, con su copia."""
    salida = []
    for r in reglas:
        if r.get('id', '').endswith(SUFIJO):
            continue  # las copias de una corrida anterior: se rehacen
        r = copy.deepcopy(r)
        if r.get('grupo') in DE_CLOSERS or r.get('grupo') == GRUPO:
            c = decide_en(r)
            if c is None:
                copia = copy.deepcopy(r)
                copia.update(id=r['id'] + SUFIJO, grupo=GRUPO)
                copia['cond'] = copia.get('cond', []) + [{'q': DECIDE, 'ops': [SOLO]}]
                salida.append(copia)
            elif c.get('ops') == [SOLO]:
                r['grupo'] = GRUPO
        salida.append(r)
    return salida


def main(apply=False):
    app = create_app()
    with app.app_context():
        from app.agendas_v2.modelos import SchedFormulario, SchedGrupo
        from app.agendas_v2.nucleo.formulario import grupo_por_reglas
        from app.agendas_v2.servicio import guardar_doc
        form = SchedFormulario.query.filter_by(id=FORM_ID).first()
        if not form:
            sys.exit(f'No existe el formulario {FORM_ID}')
        antes = dict(form.datos or {})
        despues = {**antes, 'reglas': con_reglas(antes.get('reglas') or [])}
        grupos = sorted(SchedGrupo.query.all(), key=lambda g: (g.orden or 0, g.id))
        print('Grupos hoy:', [(g.id, g.orden) for g in grupos])

        # Casos: cada regla de closers, con «decide solo» y con «necesito apoyo».
        mal = 0
        for r in antes.get('reglas') or []:
            if r.get('grupo') not in DE_CLOSERS:
                continue
            resp = {c['q']: c['ops'][0] for c in r.get('cond') or []}
            for decide in (SOLO, 'ognajtnj7rg'):
                c = decide_en(r)
                if c and decide not in c['ops']:
                    continue
                prueba = {**resp, DECIDE: decide}
                viejo = grupo_por_reglas(antes, prueba)['grupo']
                nuevo = grupo_por_reglas(despues, prueba)['grupo']
                esperado = GRUPO if decide == SOLO and viejo in DE_CLOSERS else viejo
                ok = nuevo == esperado
                mal += not ok
                print(f'{"OK " if ok else "MAL"} {r["id"]:<8} decide={"solo " if decide == SOLO else "apoyo"} '
                      f'antes={viejo:<14} después={nuevo:<14}')
        if mal:
            sys.exit(f'{mal} casos no dan lo esperado: no se guarda')
        print('Reglas:', [f'{r["id"]}→{r["grupo"]}' for r in despues['reglas'] if r.get('grupo') in DE_CLOSERS + (GRUPO,)])
        if not apply:
            print('Dry-run: no se guardó (usar --apply)')
            return

        # El grupo nuevo, en el lugar del Segmento Alfa; los de atrás corren uno.
        ya = next((g for g in grupos if g.id == GRUPO), None)
        orden_alfa = ya.orden if ya else (next((g.orden for g in grupos if g.id == ANTES_DE), 1) or 1)
        for g in grupos if not ya else []:
            if (g.orden or 0) >= orden_alfa:
                guardar_doc('grupos', g.id, {'orden': (g.orden or 0) + 1}, parcial=True)
        guardar_doc('grupos', GRUPO, {'nombre': 'Decide solo', 'estrategia': 'repartir', 'miembros': [MARLON],
                                      'respaldo': {'ps': [MARIO]}, 'orden': orden_alfa})
        guardar_doc('formularios', FORM_ID, {'reglas': despues['reglas']}, parcial=True)
        print('Guardado. Grupos:', [(g.id, g.orden) for g in sorted(SchedGrupo.query.all(), key=lambda g: (g.orden or 0, g.id))])


if __name__ == '__main__':
    main(apply='--apply' in sys.argv)
