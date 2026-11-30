from datetime import datetime
from app import db

class Expense(db.Model):
    __tablename__ = 'expenses'
    id = db.Column(db.Integer, primary_key=True)
    description = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    date = db.Column(db.DateTime, default=datetime.utcnow)
    category = db.Column(db.String(50), default='variable')
    is_recurring = db.Column(db.Boolean, default=False)

class RecurringExpense(db.Model):
    __tablename__ = 'recurring_expenses'
    id = db.Column(db.Integer, primary_key=True)
    description = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    day_of_month = db.Column(db.Integer, default=1)
    is_active = db.Column(db.Boolean, default=True)

class DailyReportQuestion(db.Model):
    __tablename__ = 'daily_report_questions'
    id = db.Column(db.Integer, primary_key=True)
    text = db.Column(db.String(255), nullable=False)
    question_type = db.Column(db.String(50), default='text')
    order = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)
    role = db.Column(db.String(20), default='closer')

class DailyReportAnswer(db.Model):
    __tablename__ = 'daily_report_answers'
    id = db.Column(db.Integer, primary_key=True)
    daily_stats_id = db.Column(db.Integer, db.ForeignKey('closer_daily_stats.id'), nullable=True)
    setter_stats_id = db.Column(db.Integer, db.ForeignKey('setter_daily_stats.id'), nullable=True)
    question_id = db.Column(db.Integer, db.ForeignKey('daily_report_questions.id'), nullable=False)
    answer = db.Column(db.Text)
    
    question = db.relationship('DailyReportQuestion')
    daily_stats = db.relationship('CloserDailyStats', backref=db.backref('qualitative_answers', lazy='dynamic'))
    # Removed setter_stats relationship to avoid conflict with 'answers' JSON column in SetterDailyStats

class SetterDailyStats(db.Model):
    __tablename__ = 'setter_daily_stats'
    id = db.Column(db.Integer, primary_key=True)
    setter_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    date = db.Column(db.Date, nullable=False)
    is_non_working_day = db.Column(db.Boolean, default=False, server_default='0')
    
    not_lead = db.Column(db.Integer, default=0)

    # Hardcoded Funnel Fields
    inbox_entrantes = db.Column(db.Integer, default=0)
    inbox_inabribles = db.Column(db.Integer, default=0)
    inbox_leads = db.Column(db.Integer, default=0)
    
    opening_submitted = db.Column(db.Integer, default=0) # Legacy
    opening_responded = db.Column(db.Integer, default=0) # Legacy
    
    qualification_opening_submitted = db.Column(db.Integer, default=0)
    qualification_opening_responded = db.Column(db.Integer, default=0)
    pain_opening_submitted = db.Column(db.Integer, default=0)
    pain_opening_responded = db.Column(db.Integer, default=0)
    offer_opening_submitted = db.Column(db.Integer, default=0)
    offer_opening_responded = db.Column(db.Integer, default=0)
    link_opening_submitted = db.Column(db.Integer, default=0)
    link_opening_responded = db.Column(db.Integer, default=0)
    
    funnel_qualification = db.Column(db.Integer, default=0)
    funnel_pain = db.Column(db.Integer, default=0)
    funnel_offer = db.Column(db.Integer, default=0)
    funnel_link = db.Column(db.Integer, default=0)
    funnel_agenda = db.Column(db.Integer, default=0)
    
    # Funnel de Seguimientos (FU = Follow Up, FUR = Follow Up Responded)
    qualification_fu = db.Column(db.Integer, default=0)
    pain_fu = db.Column(db.Integer, default=0)
    offer_fu = db.Column(db.Integer, default=0)
    link_fu = db.Column(db.Integer, default=0)
    agenda_fu = db.Column(db.Integer, default=0)
    
    qualification_fur = db.Column(db.Integer, default=0)
    pain_fur = db.Column(db.Integer, default=0)
    offer_fur = db.Column(db.Integer, default=0)
    link_fur = db.Column(db.Integer, default=0)
    agenda_fur = db.Column(db.Integer, default=0)

    # Fixed Funnel Stages (Max 5) - Managed as Legacy/Optional
    stage_1_value = db.Column(db.Integer, default=0)
    stage_2_value = db.Column(db.Integer, default=0)
    stage_3_value = db.Column(db.Integer, default=0)
    stage_4_value = db.Column(db.Integer, default=0)
    stage_5_value = db.Column(db.Integer, default=0)
    
    # Question Efficacy Fields
    q1_useful = db.Column(db.Integer, default=0)
    q1_unuseful = db.Column(db.Integer, default=0)
    q2_useful = db.Column(db.Integer, default=0)
    q2_unuseful = db.Column(db.Integer, default=0)

    # Qualitative answers stored as a JSON dictionary: {question_id: answer_text}
    answers = db.Column(db.JSON, nullable=True)

    # Daily Reflection (6 preguntas como JSON)
    reflections = db.Column(db.JSON, nullable=True)

    # Reporte v2 (10/10/2026): el formulario por pasos del artifact que aprobó Kerwin. Entrantes,
    # no leads, in-abribles, aperturas y agendas se cargan POR CANAL (anuncios / inbound), más las
    # bienvenidas. El resto del v2 reusa columnas de arriba (embudo en `funnel_*`, follow-ups en
    # `*_fu`, reflexión en `reflections`) y los totales viejos se siguen llenando, así que lo que
    # leía el v1 sigue cuadrando. Quién lee y escribe esto: `app/services/setter_reporte_v2.py`.
    report_version = db.Column(db.Integer, nullable=False, default=1, server_default='1')
    # Las etapas agregadas a Conversión desde el editor (ADR-W307): {fase: {embudo, followups, followups_respondidos}}.
    extra_stages = db.Column(db.JSON, nullable=True)
    ads_entrantes = db.Column(db.Integer, default=0, server_default='0')
    ads_no_lead = db.Column(db.Integer, default=0, server_default='0')
    ads_inabribles = db.Column(db.Integer, default=0, server_default='0')
    ads_ap_entrantes = db.Column(db.Integer, default=0, server_default='0')
    ads_ap_dolor = db.Column(db.Integer, default=0, server_default='0')
    ads_agendas = db.Column(db.Integer, default=0, server_default='0')
    inb_entrantes = db.Column(db.Integer, default=0, server_default='0')
    inb_no_lead = db.Column(db.Integer, default=0, server_default='0')
    inb_inabribles = db.Column(db.Integer, default=0, server_default='0')
    inb_ap_entrantes = db.Column(db.Integer, default=0, server_default='0')
    inb_ap_dolor = db.Column(db.Integer, default=0, server_default='0')
    inb_agendas = db.Column(db.Integer, default=0, server_default='0')
    bnv_hechas = db.Column(db.Integer, default=0, server_default='0')
    bnv_respondidas = db.Column(db.Integer, default=0, server_default='0')
    bnv_aperturas = db.Column(db.Integer, default=0, server_default='0')
    # Correcciones del 15/10/2026: los leads que carga el setter por canal (antes los cualificados
    # eran entrantes − no leads − in-abribles y el que no contestaba contaba como cualificado) y
    # cuántos respondieron las aperturas. NULL = el reporte no lo cargó (todo lo de antes): quien lee
    # sigue con la cuenta vieja, no con un cero.
    ads_leads = db.Column(db.Integer, nullable=True)
    ads_ap_entrantes_resp = db.Column(db.Integer, nullable=True)
    ads_ap_dolor_resp = db.Column(db.Integer, nullable=True)
    inb_leads = db.Column(db.Integer, nullable=True)
    inb_ap_entrantes_resp = db.Column(db.Integer, nullable=True)
    inb_ap_dolor_resp = db.Column(db.Integer, nullable=True)
    bnv_aperturas_resp = db.Column(db.Integer, nullable=True)

    setter = db.relationship('User', foreign_keys=[setter_id], overlaps="setter_daily_stats_rel,user_rel")
    __table_args__ = (db.UniqueConstraint('setter_id', 'date', name='_setter_date_uc'),)

class CloserDailyStats(db.Model):
    __tablename__ = 'closer_daily_stats'
    id = db.Column(db.Integer, primary_key=True)
    closer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    date = db.Column(db.Date, nullable=False)
    
    calls_scheduled = db.Column(db.Integer, default=0)
    calls_completed = db.Column(db.Integer, default=0)
    calls_no_show = db.Column(db.Integer, default=0)
    calls_canceled = db.Column(db.Integer, default=0)
    
    sales_count = db.Column(db.Integer, default=0)
    sales_amount = db.Column(db.Float, default=0.0)
    cash_collected = db.Column(db.Float, default=0.0)
    
    slots_defined = db.Column(db.Integer, default=0)
    self_generated_bookings = db.Column(db.Integer, default=0)

    # Daily Reflection (6 preguntas como JSON)
    reflections = db.Column(db.JSON, nullable=True)
    
    closer = db.relationship('User', foreign_keys=[closer_id], overlaps="closer_daily_stats_rel,user_rel")
    __table_args__ = (db.UniqueConstraint('closer_id', 'date', name='_closer_date_uc'),)

