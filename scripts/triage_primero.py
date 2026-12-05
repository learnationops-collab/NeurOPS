"""Triage primero (ADR-W366): el lead que no decide solo, no trabaja (o frenó hace más de 6 meses) o está en el
rural/social, y no puede invertir ahora, va a triage sin pasar por el mínimo diario de los closers del Segmento C.

Suma dos reglas al principio del formulario «Sesión de Aceleración» (la de trabajo y la de rural: una regla es un Y
de condiciones, así que el O va en dos reglas). Van al grupo Segmento D (solo triage, sin mínimo) con la sesión
diagnóstica. Idempotente: si las reglas ya están, las reemplaza en el mismo lugar.

Uso (en el servidor):
  python scripts/triage_primero.py           # dry-run: prueba los casos y muestra cómo queda
  python scripts/triage_primero.py --apply   # lo guarda
"""
import copy
import os
import sys

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
os.environ['DISABLE_REMINDER_SCHEDULER'] = 'true'
os.environ['FOLLOWUP_REMINDERS_ENABLED'] = 'false'

from app import create_app  # noqa: E402

FORM_ID = 'dg6gukz9emx'
INVERSION, ETAPA, TRABAJO, DECIDE, EXAMEN = 'qglxqqlsgya', 'qg8xclvqc4c', 'qg9xlftimik', 'qgnajtuxkuz', 'qg6raaks2pe'
NO_INVIERTE = ['o8slpjgvje7', 'oglxqqlugub']  # «podría conseguir ayuda» · «no estoy dispuesto»
NECESITA_APOYO = ['ognajtnj7rg']
SIN_TRABAJO = ['ogbouzj2kdi']  # «No inicié mi vida laboral o se pausó hace más de 6 meses»
RURAL = ['og8xclf4go4']
GRUPO = 'ws-triage-d'  # solo triage, sin mínimo de closers
REGLAS = [
    {'id': 'triage-primero-trabajo', 'grupo': GRUPO, 'url': '', 'evento': 'sesion-diagnostica',
     'cond': [{'q': DECIDE, 'ops': NECESITA_APOYO}, {'q': TRABAJO, 'ops': SIN_TRABAJO}, {'q': INVERSION, 'ops': NO_INVIERTE}]},
    {'id': 'triage-primero-rural', 'grupo': GRUPO, 'url': '', 'evento': 'sesion-diagnostica',
     'cond': [{'q': DECIDE, 'ops': NECESITA_APOYO}, {'q': ETAPA, 'ops': RURAL}, {'q': INVERSION, 'ops': NO_INVIERTE}]},
]
IDS = {r['id'] for r in REGLAS}

# (respuestas, grupo esperado después del cambio)
CASOS = [
    ({DECIDE: 'ognajtnj7rg', TRABAJO: 'ogbouzj2kdi', INVERSION: 'o8slpjgvje7', ETAPA: 'og94zlvu9m2', EXAMEN: 'og77bdut6ym'}, GRUPO),
    ({DECIDE: 'ognajtnj7rg', TRABAJO: 'og9xlfkwvkh', INVERSION: 'o8slpjgvje7', ETAPA: 'og8xclf4go4', EXAMEN: 'og6raas2nv9'}, GRUPO),
    ({DECIDE: 'ognajtnj7rg', TRABAJO: 'og9xlfkwvkh', INVERSION: 'oglxqqlugub', ETAPA: 'og8xclf4go4', EXAMEN: 'og77bdut6ym'}, GRUPO),
    # Decide solo: sigue como antes (no es triage primero).
    ({DECIDE: 'ognajtws1ke', TRABAJO: 'ogbouzj2kdi', INVERSION: 'o8slpjgvje7', ETAPA: 'og8xclf4go4', EXAMEN: 'og77bdut6ym'}, None),
    # Trabaja y es médico general: sigue como antes.
    ({DECIDE: 'ognajtnj7rg', TRABAJO: 'og9xlfkwvkh', INVERSION: 'o8slpjgvje7', ETAPA: 'og94zlvu9m2', EXAMEN: 'og77bdut6ym'}, None),
    # Puede invertir: sigue como antes.
    ({DECIDE: 'ognajtnj7rg', TRABAJO: 'ogbouzj2kdi', INVERSION: 'oglxqq0u44o', ETAPA: 'og8xclf4go4', EXAMEN: 'og77bdut6ym'}, None),
]


def con_reglas(datos):
    nuevo = copy.deepcopy(datos)
    resto = [r for r in (nuevo.get('reglas') or []) if r.get('id') not in IDS]
    nuevo['reglas'] = copy.deepcopy(REGLAS) + resto
    return nuevo


def main(apply=False):
    app = create_app()
    with app.app_context():
        from app.agendas_v2.modelos import SchedFormulario
        from app.agendas_v2.nucleo.formulario import grupo_por_reglas
        from app.agendas_v2.servicio import guardar_doc
        fila = SchedFormulario.query.filter_by(id=FORM_ID).first()
        if not fila:
            sys.exit(f'No existe el formulario {FORM_ID}')
        antes = dict(fila.datos or {})
        preguntas = {q['id']: {o['id'] for o in q.get('opciones') or []} for q in antes.get('preguntas') or []}
        for r in REGLAS:
            for c in r['cond']:
                faltan = set(c['ops']) - preguntas.get(c['q'], set())
                if c['q'] not in preguntas or faltan:
                    sys.exit(f'La regla {r["id"]} usa una pregunta u opción que no está: {c["q"]} {faltan}')
        despues = con_reglas(antes)
        mal = 0
        for resp, esperado in CASOS:
            viejo = grupo_por_reglas(antes, resp)['grupo']
            nuevo = grupo_por_reglas(despues, resp)['grupo']
            ok = nuevo == (esperado or viejo)
            mal += not ok
            print(f'{"OK " if ok else "MAL"} antes={viejo:<14} después={nuevo:<14} esperado={esperado or viejo}')
        if mal:
            sys.exit(f'{mal} casos no dan lo esperado: no se guarda')
        print('Reglas:', [r['id'] for r in despues['reglas']][:4], '…', len(despues['reglas']), 'en total')
        if not apply:
            print('Dry-run: no se guardó (usar --apply)')
            return
        guardar_doc('formularios', FORM_ID, {'reglas': despues['reglas']}, parcial=True)
        print('Guardado')


if __name__ == '__main__':
    main(apply='--apply' in sys.argv)
