"""Pronóstico con tendencia del Planificador (06/11/2026, ADR-W111; 11/12/2026, ADR-W547).

Multiplicar el ritmo por día hábil de una ventana por los días que faltan no ve si una cifra viene
subiendo o bajando ni que los días de la semana rinden distinto. Acá se proyecta el resto del mes de una
serie diaria con modelos ENTRENADOS y se elige el que menos se equivocó en una prueba hacia atrás:

  · «Ritmo 30 días» y «Ritmo 60 días»: el ritmo por día hábil de esa ventana;
  · «Día de la semana»: regresión de Poisson con el día de la semana (últimos 90 días);
  · «Tendencia + día»: la misma con una tendencia, amortiguada para no estirar una recta un mes;
  · «Combinado»: el promedio de «Ritmo 30 días» y «Tendencia + día».

Las regresiones se ajustan minimizando el error de Poisson con Newton (IRLS) y una penalización
ridge. La red neuronal se probó y se descartó: con ~14 ventas por mes aprende el ruido y se equivoca
más (prueba del 06/11/2026).

La prueba hacia atrás: desde cada lunes con al menos 60 días de historia, cada modelo proyecta los
28 días siguientes con lo anterior y se compara con lo que pasó (error = suma de |proyectado − real|
sobre la suma de lo real). Ese error es también el rango que se muestra. Las series las arma
`planificador_series`.
"""
from datetime import timedelta

import numpy as np

H_PRUEBA = 28
MINIMO_HISTORIA = 60
VENTANA_GLM = 90
RITMO = 'Ritmo 30 días'


# --- Modelos ------------------------------------------------------------------------------------

def _ritmo(y, hab, o, h, ventana):
    a = max(0, o - ventana)
    dias = hab[a:o].sum()
    return y[a:o].sum() / dias * hab[o:o + h].sum() if dias else None


def _poisson(X, y, l2=1.0, pasos=25):
    """Pesos que minimizan el error de Poisson (Newton/IRLS) con ridge, sin penalizar el intercepto."""
    w = np.zeros(X.shape[1])
    w[0] = np.log(y.mean() + 1e-3)
    pen = np.full(X.shape[1], l2)
    pen[0] = 0.0
    for _ in range(pasos):
        lam = np.exp(np.clip(X @ w, -20, 20))
        grad = X.T @ (lam - y) + pen * w
        hess = (X * lam[:, None]).T @ X + np.diag(pen) + 1e-6 * np.eye(len(w))
        paso = np.linalg.solve(hess, grad)
        w -= paso
        if np.abs(paso).max() < 1e-6:
            break
    return w


def _X(dow, idx, a, tendencia):
    cols = [np.ones(len(idx))]
    if tendencia:
        cols.append((idx - a) / 90.0)
    cols += [(dow[idx] == k).astype(float) for k in range(6)]
    return np.column_stack(cols)


def _glm(y, dow, o, h, inicio, tendencia):
    a = max(inicio, o - VENTANA_GLM)
    idx, fut = np.arange(a, o), np.arange(o, o + h)
    if y[idx].sum() == 0:
        return 0.0
    w = _poisson(_X(dow, idx, a, tendencia), y[idx])
    Xf = _X(dow, fut, a, tendencia)
    if tendencia:
        # Amortiguada: la tendencia sigue a lo sumo dos semanas más allá del último dato.
        Xf[:, 1] = np.minimum(Xf[:, 1], (o - a + 14) / 90.0)
    return float(np.exp(np.clip(Xf @ w, -20, 20)).sum())


def _modelos(y, dow, hab, o, h, inicio):
    r30 = _ritmo(y, hab, o, h, 30)
    tend = _glm(y, dow, o, h, inicio, True)
    return {
        'Ritmo 30 días': r30,
        'Ritmo 60 días': _ritmo(y, hab, o, h, 60),
        'Día de la semana': _glm(y, dow, o, h, inicio, False),
        'Tendencia + día': tend,
        'Combinado': None if r30 is None else (r30 + tend) / 2,
    }


def _prueba(y, dow, hab, inicio, fin):
    """{modelo: error %} proyectando 28 días desde cada lunes con historia suficiente."""
    err, real_tot = {}, 0.0
    for o in range(inicio + MINIMO_HISTORIA, fin - H_PRUEBA + 1):
        if dow[o] != 0:
            continue
        real = y[o:o + H_PRUEBA].sum()
        real_tot += real
        for nombre, v in _modelos(y, dow, hab, o, H_PRUEBA, inicio).items():
            if v is not None:
                err[nombre] = err.get(nombre, 0.0) + abs(v - real)
    if not real_tot:
        return {}
    return {k: round(v / real_tot * 100, 1) for k, v in err.items()}


# --- Pronóstico de una serie ---------------------------------------------------------------------

def pronostico(valores, desde, h):
    """El resto (`h` días) de una serie diaria que empieza en `desde` y termina ayer:
    `{resto, error, modelo, ritmo: {resto, error}, errores}` con el modelo que menos se equivocó; `ritmo` es
    el cálculo simple, para comparar. None si la serie no tiene historia suficiente."""
    n_hist = len(valores)
    if h < 1 or n_hist < MINIMO_HISTORIA:
        return None
    y = np.r_[np.asarray(valores, dtype=float), np.zeros(h)]
    dow = np.array([(desde + timedelta(days=i)).weekday() for i in range(n_hist + h)])
    hab = (dow < 5).astype(float)
    nz = np.flatnonzero(y[:n_hist])
    inicio = int(nz[0]) if len(nz) else n_hist
    if n_hist - inicio < MINIMO_HISTORIA:
        return None
    errores = _prueba(y, dow, hab, inicio, n_hist)
    modelos = _modelos(y, dow, hab, n_hist, h, inicio)
    candidatos = [m for m in errores if modelos.get(m) is not None]
    if not candidatos:
        return None
    mejor = min(candidatos, key=lambda m: errores[m])
    ritmo = None
    if modelos.get(RITMO) is not None and RITMO in errores:
        ritmo = {'resto': round(float(modelos[RITMO]), 2), 'error': errores[RITMO]}
    return {'resto': round(float(modelos[mejor]), 2), 'error': errores[mejor], 'modelo': mejor,
            'ritmo': ritmo, 'errores': errores}
