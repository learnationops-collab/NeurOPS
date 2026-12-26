"""La campaña del taller (ADR-W539): la invitación a la lista de antiguos sale sola, un poco cada día, hasta cubrirla
antes del taller. Se arma una vez (`WaCampana`, una sola fila) y cada taller la vuelve a recorrer entera.

  · `WaCampana`: la configuración. `activa` prende las tandas diarias; `talleres_auto` mantiene siempre dos talleres
    próximos cargados (`sin_taller`: las fechas en que se dijo «No hay taller esa semana»).
  · `WaCampanaTanda`: lo que salió un día para un taller. Sus filas de `WaEnvio` llevan `lote = lote`.
"""
from datetime import datetime

from app import db


class WaCampana(db.Model):
    __tablename__ = 'wa_campana'

    id = db.Column(db.Integer, primary_key=True)
    activa = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    talleres_auto = db.Column(db.Boolean, nullable=False, default=True, server_default=db.true())
    etiqueta = db.Column(db.String(60), nullable=False, default='Lista antiguos')  # la lista que se recorre
    plantilla = db.Column(db.String(120), nullable=False, default='invitacion_clase_antiguos')
    # Con variantes (ADR-W543), cada taller usa una, rotando por semana; `plantilla` queda para cuando no hay.
    variantes = db.Column(db.JSON, nullable=True)
    idioma = db.Column(db.String(10), nullable=False, default='es')
    parametros = db.Column(db.JSON, nullable=True)  # qué va en {{1}}, {{2}}…: claves de `taller.VARIABLES`
    por_dia = db.Column(db.Integer, nullable=False, default=215)
    hora = db.Column(db.String(5), nullable=False, default='09:00')  # de Argentina
    dias = db.Column(db.JSON, nullable=True)  # días de la semana en que sale (0 = lunes); por defecto lunes a sábado
    # Con fecha, la invitación sale entera ese día y ningún otro (ADR-W655); vacía, se reparte en `dias`.
    unica = db.Column(db.Date, nullable=True)
    sin_taller = db.Column(db.JSON, nullable=True)  # ['YYYY-MM-DD'] que no se vuelven a crear
    actualizado_en = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)


class WaCampanaTanda(db.Model):
    __tablename__ = 'wa_campana_tandas'
    __table_args__ = (db.UniqueConstraint('event_id', 'dia', name='uq_wa_campana_tanda_dia'),)

    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey('workshop_events.id', ondelete='CASCADE'), nullable=False, index=True)
    dia = db.Column(db.Date, nullable=False)  # el día de Argentina en que salió
    lote = db.Column(db.String(36), nullable=False, unique=True)
    cantidad = db.Column(db.Integer, nullable=False, default=0)
    # Una tanda grande espera después de la prueba: None sin revisar, 'ok' sigue, otro texto = por qué se frenó.
    freno = db.Column(db.String(200), nullable=True)
    creado_en = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
