"""Cuántos reales vale un dólar (Finanzas › Personal). Dos fuentes públicas, sin clave; no se les manda nada."""
import time

import requests

ESPERA = 4            # segundos por fuente
VIGENCIA = 30 * 60    # no se vuelve a pedir antes de media hora
FUENTES = (
    ('https://economia.awesomeapi.com.br/json/last/USD-BRL', lambda d: d['USDBRL']['bid']),
    ('https://open.er-api.com/v6/latest/USD', lambda d: d['rates']['BRL']),
)
_ultima = {'valor': None, 'hasta': 0.0}


def tasa_brl():
    """La cotización de ahora, o None si no respondió ninguna fuente."""
    if _ultima['valor'] and time.time() < _ultima['hasta']:
        return _ultima['valor']
    for url, leer in FUENTES:
        try:
            r = requests.get(url, timeout=ESPERA)
            r.raise_for_status()
            valor = round(float(leer(r.json())), 4)
        except (requests.RequestException, KeyError, TypeError, ValueError):
            continue
        if 1 < valor < 50:   # un valor absurdo de la fuente no entra a la cuenta
            _ultima.update(valor=valor, hasta=time.time() + VIGENCIA)
            return valor
    return None
