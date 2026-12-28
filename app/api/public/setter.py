from flask import request, jsonify, render_template_string
from app.api.errores import error_interno
from app.models import db, User
from app.models.user import ROLE_ADMIN, ROLE_DIRECTOR_COMERCIAL, ROLE_SETTER
from datetime import datetime
from . import bp

# Ven la vista previa y reenvian a Discord el reporte de CUALQUIER setter. La direccion comercial lo hereda
# del admin (que lo conserva) desde que se retiro la vista «Administracion» (10/10/2026).
ROLES_DIRECCION = (ROLE_ADMIN, ROLE_DIRECTOR_COMERCIAL)

@bp.route('/public/active-setters', methods=['GET'])
def get_active_setters():
    """Retorna lista de setters activos (Nombre e ID)"""
    try:
        setters = User.query.filter_by(role='setter', is_active=True).all()
        return jsonify([
            {"id": s.id, "name": s.username} 
            for s in setters
        ]), 200
    except Exception as e:
        return error_interno(e)

def _setter_del_pedido(valor):
    """El setter de un pedido sobre reportes, y el error si no corresponde: `(id, None)` o `(None, respuesta)`.

    Con un setter logueado (también la dirección simulándolo: la sesión ES el setter) manda la
    sesión: sin `setter_id` es él, y otro `setter_id` es un 403. Un setter no carga ni lee el
    reporte de otro. La dirección y admin eligen a quién mirar.
    """
    from flask_login import current_user

    if current_user.is_authenticated and current_user.role == 'setter':
        if valor not in (None, '') and str(valor) != str(current_user.id):
            return None, (jsonify({"message": "Solo podés cargar o ver tu propio reporte"}), 403)
        return current_user.id, None
    if valor in (None, ''):
        return None, (jsonify({"message": "setter_id es obligatorio"}), 400)
    try:
        return int(valor), None
    except (TypeError, ValueError):
        return None, (jsonify({"message": "ID del setter inválido"}), 400)


def _es_v2(data):
    """¿El pedido es del formulario por pasos? Lo dice `version: 2`; sin eso es el v1 de siempre."""
    try:
        return int(data.get('version') or 1) >= 2
    except (TypeError, ValueError):
        return False


def _leads_de_inbound(lead_ids):
    """Cuáles de estos leads de ManyChat entraron por Inbound y no por un anuncio.

    Inbound es el «anuncio» ficticio con `keyword='Inbound'` que ya existe en la base:
    ManyChat manda esa palabra clave cuando el lead escribe sin venir de un
    anuncio. Un lead es de Inbound si alguna de sus respuestas trae esa palabra o ese anuncio.
    """
    from sqlalchemy import func
    from app.models import Ad, LeadAnswer

    if not lead_ids:
        return set()
    anuncios_inbound = {i for (i,) in db.session.query(Ad.id).filter(func.lower(Ad.keyword) == 'inbound')}
    inbound = set()
    for lead_id, keyword, ad_id in db.session.query(LeadAnswer.conversation_id, LeadAnswer.keyword, LeadAnswer.ad_id)             .filter(LeadAnswer.conversation_id.in_(list(lead_ids))):
        if (keyword or '').strip().lower() == 'inbound' or (ad_id is not None and ad_id in anuncios_inbound):
            inbound.add(lead_id)
    return inbound


def _precarga_por_canal(filas_leads, generadas):
    """La precarga del reporte v2 partida en anuncios e inbound. Lo que el sistema NO sabe
    (aperturas, bienvenidas, embudo, follow-ups) no viene: eso lo carga el setter.

    Por canal, con las mismas filas que "Mis datos" (los cualificados de los dos canales suman los
    de "Mis datos"):

      · Entrantes = sus leads de ManyChat del día (personas, no interacciones).
      · No leads = contestaron la pregunta filtro y no califican.
      · In-abribles = no contestaron nunca: la conversación no se pudo abrir.
        Así entrantes − no leads − in-abribles = los cualificados, que es como el v2 los calcula.
      · Agendas = sus agendas generadas del día, por el canal del lead que agendó: se cruza el
        instagram del cliente con sus leads de ManyChat (de cualquier fecha). Si alguno vino de un
        anuncio, es de anuncios; si solo vino por Inbound, o no tiene lead de ManyChat (escribió
        por su cuenta y nadie lo cargó como lead de un anuncio), es de inbound.

    Hasta el 10/10/2026 ningún lead de la base trae la marca de Inbound (ManyChat todavía no la
    manda), así que en la práctica todo lo de ManyChat cae en anuncios: es lo que dice el dato, y
    el setter lo corrige si no.
    """
    from app.models import Conversation
    from app.services.comercial_service import _limpiar_ig

    def vacio():
        return {'entrantes': 0, 'no_lead': 0, 'inabribles': 0, 'agendas': 0}

    canales = {'anuncios': vacio(), 'inbound': vacio()}
    de_inbound = _leads_de_inbound({f['id'] for f in filas_leads})
    for fila in filas_leads:
        c = canales['inbound' if fila['id'] in de_inbound else 'anuncios']
        c['entrantes'] += 1
        if not fila['respondio']:
            c['inabribles'] += 1
        elif not fila['cualificado']:
            c['no_lead'] += 1

    # Los leads de quien agendó: los de su persona (Etapa 2c) y, si no tiene, los del Instagram de la fila.
    from app.services.lead_contacto_service import IG_NORMALIZADO
    personas = {a['person_uuid'] for a in generadas if a.get('person_uuid')}
    leads_por_persona = {}
    if personas:
        for lead_id, puuid in db.session.query(Conversation.id, Conversation.person_uuid).filter(
                Conversation.person_uuid.in_(sorted(personas))):
            leads_por_persona.setdefault(puuid, set()).add(lead_id)
    igs = {ig for ig in (_limpiar_ig(a.get('ig')) for a in generadas) if ig}
    leads_por_ig = {}
    if igs:
        for lead_id, ig in db.session.query(Conversation.id, IG_NORMALIZADO).filter(IG_NORMALIZADO.in_(sorted(igs))):
            leads_por_ig.setdefault(_limpiar_ig(ig), set()).add(lead_id)
    inbound_por_ig = _leads_de_inbound({i for ids in [*leads_por_ig.values(), *leads_por_persona.values()] for i in ids})
    for agenda in generadas:
        ids = leads_por_persona.get(agenda.get('person_uuid')) or leads_por_ig.get(_limpiar_ig(agenda.get('ig')), set())
        de_un_anuncio = any(i not in inbound_por_ig for i in ids)
        canales['anuncios' if de_un_anuncio else 'inbound']['agendas'] += 1
    return canales

@bp.route('/public/setter-reports', methods=['GET'])
def get_public_setter_reports():
    """Retorna lista paginada de reportes con filtros."""
    from flask_login import current_user
    from app.models import SetterDailyStats
    from app.services import setter_reporte_v2
    
    setter_id = request.args.get('setter_id')
    # Un setter lista solo los suyos (sin `setter_id`, los suyos; con el de otro, 403). La
    # dirección ve los de todos o los de quien elija.
    if current_user.is_authenticated and current_user.role == 'setter':
        setter_id, error = _setter_del_pedido(setter_id)
        if error:
            return error
    start_date_str = request.args.get('start_date')
    end_date_str = request.args.get('end_date')
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 50))
    
    query = SetterDailyStats.query
    
    if setter_id:
        query = query.filter(SetterDailyStats.setter_id == setter_id)
    if start_date_str:
        query = query.filter(SetterDailyStats.date >= datetime.strptime(start_date_str, '%Y-%m-%d').date())
    if end_date_str:
        query = query.filter(SetterDailyStats.date <= datetime.strptime(end_date_str, '%Y-%m-%d').date())
        
    pagination = query.order_by(SetterDailyStats.date.desc()).paginate(page=page, per_page=per_page)
    
    reports = []
    for r in pagination.items:
        reports.append({
            "id": r.id,
            "date": r.date.isoformat(),
            "setter_id": r.setter_id,
            "setter_name": r.setter.username if r.setter else "Unknown",
            "entrantes": r.inbox_entrantes,
            "not_lead": r.not_lead,
            "inabribles": r.inbox_inabribles,
            "leads": r.inbox_leads,
            "op_sub": r.opening_submitted if r.opening_submitted > 0 else (r.qualification_opening_submitted + r.pain_opening_submitted),
            "op_res": r.opening_responded if r.opening_responded > 0 else (r.qualification_opening_responded + r.pain_opening_responded),
            "fun_qual": r.funnel_qualification,
            "fun_pain": r.funnel_pain,
            "fun_offer": r.funnel_offer,
            "fun_link": r.funnel_link,
            "fun_agenda": r.funnel_agenda,
            "qualification_fu": r.qualification_fu,
            "pain_fu": r.pain_fu,
            "offer_fu": r.offer_fu,
            "agenda_fu": r.agenda_fu,
            "link_fu": r.link_fu,
            "link_fur": r.link_fur,
            "qualification_fur": r.qualification_fur,
            "pain_fur": r.pain_fur,
            "offer_fur": r.offer_fur,
            "agenda_fur": r.agenda_fur,
            "qualification_opening_submitted": r.qualification_opening_submitted,
            "qualification_opening_responded": r.qualification_opening_responded,
            "pain_opening_submitted": r.pain_opening_submitted,
            "pain_opening_responded": r.pain_opening_responded,
            "q1_useful": r.q1_useful,
            "q1_unuseful": r.q1_unuseful,
            "q2_useful": r.q2_useful,
            "q2_unuseful": r.q2_unuseful,
            # El formulario con que se mandó y, si es el v2, su lectura por canal (`leer`): la tabla
            # muestra los canales y edita un v2 por canal, no por sus totales.
            "version": r.report_version or 1,
            "is_non_working_day": bool(r.is_non_working_day),
            "v2": setter_reporte_v2.leer(r) if (r.report_version or 1) >= 2 else None,
        })
        
    return jsonify({
        "reports": reports,
        "total": pagination.total,
        "pages": pagination.pages,
        "current_page": pagination.page
    }), 200

def _puede_tocar(stat):
    """Un setter edita o borra solo sus reportes; la dirección y admin, cualquiera. Antes un setter
    podía editar o borrar el reporte de otro con solo cambiar el número de la URL."""
    from flask_login import current_user

    return not (current_user.is_authenticated and current_user.role == 'setter'
                and stat.setter_id != current_user.id)


# Lo que edita la tabla de Registros: clave del pedido (la del listado) -> columna.
_COLUMNAS_EDITABLES = (
    ('entrantes', 'inbox_entrantes'), ('not_lead', 'not_lead'), ('inabribles', 'inbox_inabribles'),
    ('leads', 'inbox_leads'), ('op_sub', 'opening_submitted'), ('op_res', 'opening_responded'),
    ('fun_qual', 'funnel_qualification'), ('fun_pain', 'funnel_pain'), ('fun_offer', 'funnel_offer'),
    ('fun_link', 'funnel_link'), ('fun_agenda', 'funnel_agenda'),
    ('qualification_fu', 'qualification_fu'), ('pain_fu', 'pain_fu'), ('offer_fu', 'offer_fu'),
    ('link_fu', 'link_fu'), ('agenda_fu', 'agenda_fu'),
    ('qualification_fur', 'qualification_fur'), ('pain_fur', 'pain_fur'), ('offer_fur', 'offer_fur'),
    ('link_fur', 'link_fur'), ('agenda_fur', 'agenda_fur'),
    ('qualification_opening_submitted', 'qualification_opening_submitted'),
    ('qualification_opening_responded', 'qualification_opening_responded'),
    ('pain_opening_submitted', 'pain_opening_submitted'),
    ('pain_opening_responded', 'pain_opening_responded'),
    ('q1_useful', 'q1_useful'), ('q1_unuseful', 'q1_unuseful'),
    ('q2_useful', 'q2_useful'), ('q2_unuseful', 'q2_unuseful'),
)


@bp.route('/public/setter-reports/<int:report_id>', methods=['PUT'])
def update_public_setter_report(report_id):
    """Actualiza un reporte existente."""
    from app.models import SetterDailyStats
    stat = SetterDailyStats.query.get_or_404(report_id)
    if not _puede_tocar(stat):
        return jsonify({"message": "Solo podés cambiar tu propio reporte"}), 403
    data = request.get_json() or {}
    
    try:
        if 'date' in data and data['date']:
            try:
                stat.date = datetime.strptime(data['date'], '%Y-%m-%d').date()
            except ValueError:
                return jsonify({"message": "Formato de fecha inválido. Debe ser YYYY-MM-DD"}), 400

        # Un v2 se edita por canal: sus totales los calcula `escribir`, y tocarlos sueltos dejaría
        # los canales diciendo otra cosa. Lo que no viene en el pedido queda como estaba.
        if (stat.report_version or 1) >= 2:
            from app.services import setter_reporte_v2
            if not _es_v2(data):
                db.session.rollback()
                return jsonify({"message": "Este reporte se cargó por canal: editalo por canal (version 2)."}), 409
            form = setter_reporte_v2.a_formulario(setter_reporte_v2.leer(stat))
            for seccion in ('anuncios', 'inbound', 'bienvenidas', 'embudo', 'followups', 'followups_respondidos', 'reflexion'):
                if isinstance(data.get(seccion), dict):
                    form[seccion].update({k: v for k, v in data[seccion].items() if k in form[seccion]})
            if 'is_non_working_day' in data:
                form['is_non_working_day'] = bool(data['is_non_working_day'])
            setter_reporte_v2.escribir(stat, form)
            db.session.commit()
            return jsonify({"message": "Reporte actualizado", "reporte": setter_reporte_v2.leer(stat)}), 200

        # Cada columna toma lo que manda el pedido o se queda como estaba. Un 0 se guarda: con
        # `data.get(x) or actual` un número llevado a cero volvía al de antes sin avisar.
        for clave, columna in _COLUMNAS_EDITABLES:
            if data.get(clave) not in (None, ''):
                setattr(stat, columna, int(data[clave]))
        
        db.session.commit()
        return jsonify({"message": "Reporte actualizado"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400

@bp.route('/public/setter-reports/<int:report_id>', methods=['DELETE'])
def delete_public_setter_report(report_id):
    """Elimina un reporte."""
    from app.models import SetterDailyStats
    stat = SetterDailyStats.query.get_or_404(report_id)
    if not _puede_tocar(stat):
        return jsonify({"message": "Solo podés borrar tu propio reporte"}), 403
    try:
        db.session.delete(stat)
        db.session.commit()
        return jsonify({"message": "Reporte eliminado"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


def _prepare_setter_report_data(stat):
    """Calcula y estructura todas las métricas del reporte diario de un setter."""
    setter_name = stat.setter.username if stat.setter else "Setter"
    
    from app.models import DailyReportQuestion
    qualitative_callouts = []
    if stat.answers:
        questions = {q.id: q.text for q in DailyReportQuestion.query.filter_by(role='setter').all()}
        for q_id, answer in stat.answers.items():
            if not str(q_id).isdigit():
                continue
            q_id_int = int(q_id)
            if answer and answer.strip():
                question_text = questions.get(q_id_int, f"Pregunta Cualitativa #{q_id_int}")
                qualitative_callouts.append({
                    "question": question_text,
                    "answer": answer
                })

    def safe_percent(part, total):
        try:
            if total > 0:
                return round((part / total) * 100)
        except:
            pass
        return 0

    inbox_entrantes = stat.inbox_entrantes or 0
    not_lead = stat.not_lead or 0
    inabribles = stat.inbox_inabribles or 0
    opened = stat.opening_submitted or 0
    op_resp = stat.opening_responded or 0
    qual = stat.funnel_qualification or 0
    pain = stat.funnel_pain or 0
    offer = stat.funnel_offer or 0
    link = stat.funnel_link or 0
    agenda = stat.funnel_agenda or 0
    fu_qual = stat.qualification_fu or 0
    fur_qual = stat.qualification_fur or 0
    fu_pain = stat.pain_fu or 0
    fur_pain = stat.pain_fur or 0
    fu_offer = stat.offer_fu or 0
    fur_offer = stat.offer_fur or 0
    fu_link = stat.link_fu or 0
    fur_link = stat.link_fur or 0
    fu_agenda = stat.agenda_fu or 0
    fur_agenda = stat.agenda_fur or 0

    q_op_sub = stat.qualification_opening_submitted or 0
    q_op_res = stat.qualification_opening_responded or 0
    p_op_sub = stat.pain_opening_submitted or 0
    p_op_res = stat.pain_opening_responded or 0

    def generate_sparkline_points(values, width=75, height=25):
        if not values:
            return ""
        vals = [float(v) for v in values]
        min_val = min(vals)
        max_val = max(vals)
        range_val = max_val - min_val
        
        points = []
        n = len(vals)
        for i, val in enumerate(vals):
            x = (i / (n - 1)) * width if n > 1 else 0
            if range_val > 0:
                y = height - ((val - min_val) / range_val) * height
            else:
                y = height / 2
            points.append(f"{x:.1f},{y:.1f}")
        return " ".join(points)

    from app.models import SetterDailyStats
    from datetime import timedelta

    # Calcular las tasas actuales
    openings_sub = (stat.qualification_opening_submitted or 0) + (stat.pain_opening_submitted or 0) + (stat.offer_opening_submitted or 0) + (stat.link_opening_submitted or 0)
    openings_res = (stat.qualification_opening_responded or 0) + (stat.pain_opening_responded or 0) + (stat.offer_opening_responded or 0) + (stat.link_opening_responded or 0)
    if openings_sub == 0:
        openings_sub = stat.opening_submitted or 0
        openings_res = stat.opening_responded or 0
    openings_tasa = safe_percent(openings_res, openings_sub)
    kpi_qual_tasa = safe_percent(stat.inbox_leads or 0, inbox_entrantes)
    qual_tasa = safe_percent(qual, inbox_entrantes)
    conv_tasa = safe_percent(agenda, stat.inbox_leads or 0)

    last_10_reports = SetterDailyStats.query.filter(
        SetterDailyStats.setter_id == stat.setter_id,
        SetterDailyStats.date <= stat.date
    ).order_by(SetterDailyStats.date.desc()).limit(10).all()
    
    last_7_reports = last_10_reports[:7] if len(last_10_reports) >= 7 else last_10_reports

    r10_count = len(last_10_reports)
    if r10_count > 0:
        avg_entrantes_10 = round(sum(r.inbox_entrantes or 0 for r in last_10_reports) / r10_count, 1)
        
        t_openings_sub_10 = 0
        t_openings_res_10 = 0
        for r in last_10_reports:
            r_sub = (r.qualification_opening_submitted or 0) + (r.pain_opening_submitted or 0) + (r.offer_opening_submitted or 0) + (r.link_opening_submitted or 0)
            r_res = (r.qualification_opening_responded or 0) + (r.pain_opening_responded or 0) + (r.offer_opening_responded or 0) + (r.link_opening_responded or 0)
            if r_sub == 0:
                r_sub = r.opening_submitted or 0
                r_res = r.opening_responded or 0
            t_openings_sub_10 += r_sub
            t_openings_res_10 += r_res
        avg_apertura_10 = safe_percent(t_openings_res_10, t_openings_sub_10)
        
        t_entrantes_10 = sum(r.inbox_entrantes or 0 for r in last_10_reports)
        t_qual_10 = sum(r.inbox_leads or 0 for r in last_10_reports)
        avg_cual_10 = safe_percent(t_qual_10, t_entrantes_10)
        
        t_agendas_10 = sum(r.funnel_agenda or 0 for r in last_10_reports)
        avg_conv_10 = safe_percent(t_agendas_10, t_qual_10)
    else:
        avg_entrantes_10 = 0
        avg_apertura_10 = 0
        avg_cual_10 = 0
        avg_conv_10 = 0

    r7_count = len(last_7_reports)
    if r7_count > 0:
        avg_agendas_7 = round(sum(r.funnel_agenda or 0 for r in last_7_reports) / r7_count, 1)
    else:
        avg_agendas_7 = 0

    target_date_prev = stat.date - timedelta(days=7)
    stat_prev = SetterDailyStats.query.filter_by(
        setter_id=stat.setter_id,
        date=target_date_prev
    ).first()

    comp_data = {}
    if stat_prev:
        entrantes_prev = stat_prev.inbox_entrantes or 0
        diff_entrantes = inbox_entrantes - entrantes_prev
        pct_entrantes = round((diff_entrantes / entrantes_prev) * 100) if entrantes_prev > 0 else 0

        openings_prev_sub = (stat_prev.qualification_opening_submitted or 0) + (stat_prev.pain_opening_submitted or 0) + (stat_prev.offer_opening_submitted or 0) + (stat_prev.link_opening_submitted or 0)
        openings_prev_res = (stat_prev.qualification_opening_responded or 0) + (stat_prev.pain_opening_responded or 0) + (stat_prev.offer_opening_responded or 0) + (stat_prev.link_opening_responded or 0)
        if openings_prev_sub == 0:
            openings_prev_sub = stat_prev.opening_submitted or 0
            openings_prev_res = stat_prev.opening_responded or 0
        tasa_apertura_prev = safe_percent(openings_prev_res, openings_prev_sub)
        diff_tasa_apertura = openings_tasa - tasa_apertura_prev
        pct_tasa_apertura = round((diff_tasa_apertura / tasa_apertura_prev) * 100) if tasa_apertura_prev > 0 else 0

        tasa_cual_prev = safe_percent(stat_prev.inbox_leads or 0, stat_prev.inbox_entrantes or 0)
        diff_tasa_cual = kpi_qual_tasa - tasa_cual_prev
        pct_tasa_cual = round((diff_tasa_cual / tasa_cual_prev) * 100) if tasa_cual_prev > 0 else 0

        tasa_conv_prev = safe_percent(stat_prev.funnel_agenda or 0, stat_prev.inbox_leads or 0)
        diff_tasa_conv = conv_tasa - tasa_conv_prev
        pct_tasa_conv = round((diff_tasa_conv / tasa_conv_prev) * 100) if tasa_conv_prev > 0 else 0

        agendas_prev = stat_prev.funnel_agenda or 0
        diff_agendas = agenda - agendas_prev
        pct_agendas = round((diff_agendas / agendas_prev) * 100) if agendas_prev > 0 else 0

        comp_data = {
            "entrantes": {"prev": entrantes_prev, "diff": diff_entrantes, "pct": pct_entrantes},
            "apertura": {"prev": tasa_apertura_prev, "diff": diff_tasa_apertura, "pct": pct_tasa_apertura},
            "cualificacion": {"prev": tasa_cual_prev, "diff": diff_tasa_cual, "pct": pct_tasa_cual},
            "conversion_cual": {"prev": tasa_conv_prev, "diff": diff_tasa_conv, "pct": pct_tasa_conv},
            "agendas": {"prev": agendas_prev, "diff": diff_agendas, "pct": pct_agendas}
        }
    else:
        comp_data = {
            "entrantes": None,
            "apertura": None,
            "cualificacion": None,
            "conversion_cual": None,
            "agendas": None
        }

    kpi_metrics = {
        "entrantes": {
            "val": inbox_entrantes,
            "avg_10": avg_entrantes_10,
            "comp": comp_data["entrantes"]
        },
        "apertura": {
            "val": openings_tasa,
            "avg_10": avg_apertura_10,
            "comp": comp_data["apertura"]
        },
        "cualificacion": {
            "val": kpi_qual_tasa,
            "avg_10": avg_cual_10,
            "comp": comp_data["cualificacion"]
        },
        "conversion_cual": {
            "val": conv_tasa,
            "avg_10": avg_conv_10,
            "comp": comp_data["conversion_cual"]
        },
        "agendas": {
            "val": agenda,
            "avg_7": avg_agendas_7,
            "comp": comp_data["agendas"]
        }
    }

    # Invertir para sparkline (cronológico ascendente)
    chronological_reports = list(reversed(last_10_reports))
    
    entrantes_vals = []
    apertura_vals = []
    cual_vals = []
    conv_vals = []
    agendas_vals = []
    
    for r in chronological_reports:
        e_val = r.inbox_entrantes or 0
        entrantes_vals.append(e_val)
        
        op_val = (r.qualification_opening_submitted or 0) + (r.pain_opening_submitted or 0)
        if op_val == 0:
            op_val = r.opening_submitted or 0
        apertura_vals.append(safe_percent(op_val, e_val))
        
        q_val = r.inbox_leads or 0
        cual_vals.append(safe_percent(q_val, e_val))
        
        a_val = r.funnel_agenda or 0
        conv_vals.append(safe_percent(a_val, q_val))
        agendas_vals.append(a_val)
        
    sparklines = {
        "entrantes": generate_sparkline_points(entrantes_vals),
        "apertura": generate_sparkline_points(apertura_vals),
        "cualificacion": generate_sparkline_points(cual_vals),
        "conversion_cual": generate_sparkline_points(conv_vals),
        "agendas": generate_sparkline_points(agendas_vals[-7:])
    }

    # Obtener los 7 reportes previos (excluyendo el actual)
    prev_7_reports = SetterDailyStats.query.filter(
        SetterDailyStats.setter_id == stat.setter_id,
        SetterDailyStats.date < stat.date
    ).order_by(SetterDailyStats.date.desc()).limit(7).all()

    avg_entrantes_7 = 0
    avg_apertura_7 = 0
    avg_cual_7 = 0
    avg_conv_7 = 0
    avg_net_leads_tasa_7 = 0
    avg_leads_to_pain_tasa_7 = 0
    avg_pain_to_offer_tasa_7 = 0
    avg_offer_to_agenda_tasa_7 = 0
    avg_link_tasa_7 = 0

    p7_count = len(prev_7_reports)
    if p7_count > 0:
        avg_entrantes_7 = sum(r.inbox_entrantes or 0 for r in prev_7_reports) / p7_count
        
        t_openings_sub_7 = 0
        t_openings_res_7 = 0
        for r in prev_7_reports:
            r_sub = (r.qualification_opening_submitted or 0) + (r.pain_opening_submitted or 0) + (r.offer_opening_submitted or 0) + (r.link_opening_submitted or 0)
            r_res = (r.qualification_opening_responded or 0) + (r.pain_opening_responded or 0) + (r.offer_opening_responded or 0) + (r.link_opening_responded or 0)
            if r_sub == 0:
                r_sub = r.opening_submitted or 0
                r_res = r.opening_responded or 0
            t_openings_sub_7 += r_sub
            t_openings_res_7 += r_res
        avg_apertura_7 = safe_percent(t_openings_res_7, t_openings_sub_7)
        
        t_entrantes_7 = sum(r.inbox_entrantes or 0 for r in prev_7_reports)
        t_qual_7 = sum(r.funnel_qualification or 0 for r in prev_7_reports)
        avg_cual_7 = safe_percent(t_qual_7, t_entrantes_7)
        
        t_agendas_7 = sum(r.funnel_agenda or 0 for r in prev_7_reports)
        avg_conv_7 = safe_percent(t_agendas_7, t_qual_7)

        sum_net_leads = 0
        sum_leads_to_pain = 0
        sum_pain_to_offer = 0
        sum_link = 0
        sum_offer_to_agenda = 0
        for r in prev_7_reports:
            r_entrantes = r.inbox_entrantes or 0
            r_qual = r.funnel_qualification or 0
            r_net = r.inbox_leads or 0
            r_pain = r.funnel_pain or 0
            r_offer = r.funnel_offer or 0
            r_link = r.funnel_link or 0
            r_agenda = r.funnel_agenda or 0
            
            sum_net_leads += safe_percent(r_net, r_entrantes)
            sum_leads_to_pain += safe_percent(r_pain, r_net)
            sum_pain_to_offer += safe_percent(r_offer, r_pain)
            sum_link += safe_percent(r_link, r_pain)
            sum_offer_to_agenda += safe_percent(r_agenda, r_link)
            
        avg_net_leads_tasa_7 = round(sum_net_leads / p7_count)
        avg_leads_to_pain_tasa_7 = round(sum_leads_to_pain / p7_count)
        avg_pain_to_offer_tasa_7 = round(sum_pain_to_offer / p7_count)
        avg_link_tasa_7 = round(sum_link / p7_count)
        avg_offer_to_agenda_tasa_7 = round(sum_offer_to_agenda / p7_count)

    # Tasas de conversión actuales del embudo
    net_leads_tasa = safe_percent(stat.inbox_leads or 0, inbox_entrantes)
    leads_to_pain_tasa = safe_percent(pain, stat.inbox_leads or 0)
    pain_to_offer_tasa = safe_percent(offer, pain)
    link_tasa = safe_percent(link, pain)
    offer_to_agenda_tasa = safe_percent(agenda, link)

    # Diferencias
    diff_qual = qual_tasa - avg_cual_7
    diff_net_leads = net_leads_tasa - avg_net_leads_tasa_7
    diff_leads_to_pain = leads_to_pain_tasa - avg_leads_to_pain_tasa_7
    diff_pain_to_offer = pain_to_offer_tasa - avg_pain_to_offer_tasa_7
    diff_link = link_tasa - avg_link_tasa_7
    diff_offer_to_agenda = offer_to_agenda_tasa - avg_offer_to_agenda_tasa_7

    funnel_comparisons = {
        "qual": {
            "val": qual_tasa,
            "avg": avg_cual_7,
            "diff": diff_qual
        },
        "net_leads": {
            "val": net_leads_tasa,
            "avg": avg_net_leads_tasa_7,
            "diff": diff_net_leads
        },
        "leads_to_pain": {
            "val": leads_to_pain_tasa,
            "avg": avg_leads_to_pain_tasa_7,
            "diff": diff_leads_to_pain
        },
        "pain_to_offer": {
            "val": pain_to_offer_tasa,
            "avg": avg_pain_to_offer_tasa_7,
            "diff": diff_pain_to_offer
        },
        "link": {
            "val": link_tasa,
            "avg": avg_link_tasa_7,
            "diff": diff_link
        },
        "offer_to_agenda": {
            "val": offer_to_agenda_tasa,
            "avg": avg_offer_to_agenda_tasa_7,
            "diff": diff_offer_to_agenda
        }
    }

    # Insight 1: Entrantes vs promedio 7 días
    if avg_entrantes_7 > 0:
        diff_entrantes = inbox_entrantes - avg_entrantes_7
        pct_entrantes = round((diff_entrantes / avg_entrantes_7) * 100)
        if pct_entrantes > 0:
            insight_entrantes = {"dir": "up", "title": f"La tasa de entrantes subió {pct_entrantes}%", "subtitle": "vs el promedio de los últimos 7 días."}
        elif pct_entrantes < 0:
            insight_entrantes = {"dir": "down", "title": f"La tasa de entrantes bajó {abs(pct_entrantes)}%", "subtitle": "vs el promedio de los últimos 7 días."}
        else:
            insight_entrantes = {"dir": "neutral", "title": "La tasa de entrantes se mantuvo", "subtitle": "vs el promedio de los últimos 7 días."}
    else:
        insight_entrantes = {"dir": "neutral", "title": "Tasa de entrantes", "subtitle": f"Hoy: {inbox_entrantes} (sin promedio previo)"}

    # Insight 2: Tasa de apertura vs promedio 7 días
    if avg_apertura_7 > 0:
        diff_apertura = openings_tasa - avg_apertura_7
        if diff_apertura > 0:
            insight_apertura = {"dir": "up", "title": f"La tasa de apertura subió {diff_apertura} pp", "subtitle": "vs el promedio de los últimos 7 días."}
        elif diff_apertura < 0:
            insight_apertura = {"dir": "down", "title": f"La tasa de apertura bajó {abs(diff_apertura)} pp", "subtitle": "vs el promedio de los últimos 7 días."}
        else:
            insight_apertura = {"dir": "neutral", "title": "La tasa de apertura se mantuvo", "subtitle": "vs el promedio de los últimos 7 días."}
    else:
        insight_apertura = {"dir": "neutral", "title": "Tasa de apertura", "subtitle": f"Hoy: {openings_tasa}% (sin promedio previo)"}

    # Insight 3: Tasa de cualificación vs promedio 7 días
    if avg_cual_7 > 0:
        diff_cual = qual_tasa - avg_cual_7
        if diff_cual > 0:
            insight_cual = {"dir": "up", "title": f"La conversión Entrantes → Cualificación mejoró {diff_cual} pp", "subtitle": "vs el promedio de los últimos 7 días."}
        elif diff_cual < 0:
            insight_cual = {"dir": "down", "title": f"La conversión Entrantes → Cualificación bajó {abs(diff_cual)} pp", "subtitle": "vs el promedio de los últimos 7 días."}
        else:
            insight_cual = {"dir": "neutral", "title": "La conversión Entrantes → Cualificación se mantuvo", "subtitle": "vs el promedio de los últimos 7 días."}
    else:
        insight_cual = {"dir": "neutral", "title": "Conversión Entrantes → Cualificación", "subtitle": f"Hoy: {qual_tasa}% (sin promedio previo)"}

    # Insight 4: Conversión por lead cualificado vs promedio 7 días
    if avg_conv_7 > 0:
        diff_conv = conv_tasa - avg_conv_7
        if diff_conv > 0:
            insight_conv = {"dir": "up", "title": f"La conversión por lead cualificado subió {diff_conv} pp", "subtitle": "vs el promedio de 7 días."}
        elif diff_conv < 0:
            insight_conv = {"dir": "down", "title": f"La conversión por lead cualificado bajó {abs(diff_conv)} pp", "subtitle": "vs el promedio de 7 días."}
        else:
            insight_conv = {"dir": "neutral", "title": "La conversión por lead cualificado se mantuvo", "subtitle": "vs el promedio de 7 días."}
    else:
        insight_conv = {"dir": "neutral", "title": "Conversión por cualificado", "subtitle": f"Hoy: {conv_tasa}% (sin promedio previo)"}

    # Insight 5: Agendas vs semana anterior
    if stat_prev:
        agendas_prev = stat_prev.funnel_agenda or 0
        diff_agendas = agenda - agendas_prev
        if diff_agendas > 0:
            insight_agendas = {"dir": "up", "title": "Más agendas que la semana anterior", "subtitle": f"({agenda} vs {agendas_prev})."}
        elif diff_agendas < 0:
            insight_agendas = {"dir": "down", "title": "Menos agendas que la semana anterior", "subtitle": f"({agenda} vs {agendas_prev})."}
        else:
            insight_agendas = {"dir": "neutral", "title": "Mismas agendas que la semana anterior", "subtitle": f"({agenda} vs {agendas_prev})."}
    else:
        insight_agendas = {"dir": "neutral", "title": "Agendas generadas", "subtitle": f"Hoy: {agenda} (sin semana anterior)"}

    insights_rapidos = [insight_entrantes, insight_apertura, insight_cual, insight_conv, insight_agendas]

    avg_metrics = {
        "entrantes": avg_entrantes_10,
        "openings": avg_apertura_10,
        "agendas": avg_agendas_7,
        "conversion": avg_conv_10
    }

    return {
        "setter_name": setter_name,
        "date_str": stat.date.strftime('%d/%m/%Y'),
        "kpi_metrics": kpi_metrics,
        "sparklines": sparklines,
        "insights": insights_rapidos,
        
        "inbox": {
            "entrantes": inbox_entrantes,
            "not_lead": not_lead,
            "inabribles": inabribles,
            "leads": stat.inbox_leads or 0,
            "no_lead_pct": safe_percent(not_lead, inbox_entrantes),
            "inabribles_pct": safe_percent(inabribles, inbox_entrantes)
        },
        
        "openings": {
            "qualification": {"submitted": q_op_sub, "responded": q_op_res, "pct": safe_percent(q_op_res, q_op_sub)},
            "pain": {"submitted": p_op_sub, "responded": p_op_res, "pct": safe_percent(p_op_res, p_op_sub)},
            "offer": {"submitted": stat.offer_opening_submitted or 0, "responded": stat.offer_opening_responded or 0, "pct": safe_percent(stat.offer_opening_responded or 0, stat.offer_opening_submitted or 0)},
            "link": {"submitted": stat.link_opening_submitted or 0, "responded": stat.link_opening_responded or 0, "pct": safe_percent(stat.link_opening_responded or 0, stat.link_opening_submitted or 0)},
            "legacy": {"submitted": opened, "responded": op_resp, "pct": safe_percent(op_resp, opened)}
        },
        
        "funnel": {
            "qualification": qual,
            "leads_netos": stat.inbox_leads or 0,
            "pain": pain,
            "offer": offer,
            "link": link,
            "agenda": agenda,
            "qual_to_pain": safe_percent(pain, qual),
            "pain_to_offer": safe_percent(offer, pain),
            "offer_to_link": safe_percent(link, offer),
            "link_to_agenda": safe_percent(agenda, link),
            "conversion_leads_pct": safe_percent(agenda, stat.inbox_leads or 0)
        },
        "follow_up": {
            "qualification": {"submitted": fu_qual, "responded": fur_qual, "pct": safe_percent(fur_qual, fu_qual)},
            "pain": {"submitted": fu_pain, "responded": fur_pain, "pct": safe_percent(fur_pain, fu_pain)},
            "offer": {"submitted": fu_offer, "responded": fur_offer, "pct": safe_percent(fur_offer, fu_offer)},
            "link": {"submitted": fu_link, "responded": fur_link, "pct": safe_percent(fur_link, fu_link)},
            "agenda": {"submitted": fu_agenda, "responded": fur_agenda, "pct": safe_percent(fur_agenda, fu_agenda)},
            "total_fu": fu_qual + fu_pain + fu_offer + fu_link + fu_agenda,
            "total_fur": fur_qual + fur_pain + fur_offer + fur_link + fur_agenda,
            "response_pct": safe_percent(fur_qual + fur_pain + fur_offer + fur_link + fur_agenda, fu_qual + fu_pain + fu_offer + fu_link + fu_agenda)
        },
        "funnel_comparisons": funnel_comparisons,
        
        "averages": avg_metrics,
        "questions_efficacy": {
            "q1": {
                "useful": stat.q1_useful or 0, 
                "unuseful": stat.q1_unuseful or 0,
                "pct": safe_percent(stat.q1_useful or 0, (stat.q1_useful or 0) + (stat.q1_unuseful or 0))
            },
            "q2": {
                "useful": stat.q2_useful or 0, 
                "unuseful": stat.q2_unuseful or 0,
                "pct": safe_percent(stat.q2_useful or 0, (stat.q2_useful or 0) + (stat.q2_unuseful or 0))
            }
        },
        "qualitative": qualitative_callouts,
        "reflections": stat.reflections or {},
        "safe_percent": safe_percent
    }


@bp.route('/public/setter-reports/<int:report_id>/preview', methods=['GET'])
def preview_setter_report_discord(report_id):
    """Genera una vista previa del reporte de Setter renderizado en HTML para administradores."""
    from app.models import SetterDailyStats, User
    from flask import current_app
    from flask_login import current_user
    import os
    
    user = None
    if current_user.is_authenticated:
        user = current_user
    else:
        # Un token de vista previa de dos minutos (`/auth/preview-token`), no el de la sesión.
        user = User.de_vista_previa(request.args.get('token'))

    # Solo la direccion: `role` es el rol ACTIVO (el loader lo fija con el claim `active_role` del token).
    if not user or user.role not in ROLES_DIRECCION:
        return jsonify({"error": "No autorizado"}), 403

    stat = SetterDailyStats.query.get_or_404(report_id)
    # Un reporte v2 se ve con su propia tarjeta, la misma que sale a Discord.
    if (stat.report_version or 1) >= 2:
        from app.services.setter_reporte_discord import datos_de_la_imagen
        img_data = datos_de_la_imagen(stat)
        plantilla = 'setter_report_v2.html'
    else:
        img_data = _prepare_setter_report_data(stat)
        plantilla = 'setter_report.html'
    img_data["is_preview"] = True

    template_path = os.path.join(current_app.root_path, 'templates', 'reports', plantilla)
    with open(template_path, 'r', encoding='utf-8') as f:
        template_content = f.read()

    return render_template_string(template_content, **img_data)


@bp.route('/public/setter-reports/<int:report_id>/resend-discord', methods=['POST'])
def resend_setter_report_discord(report_id):
    """Reenvía un reporte de Setter a Discord."""
    from app.models import SetterDailyStats
    from flask_login import current_user
    from app.api.setter import _trigger_setter_report_webhook

    if not current_user.is_authenticated:
        return jsonify({"error": "No autorizado"}), 401

    # La direccion reenvia el de cualquiera; el setter, solo el suyo.
    if current_user.role not in ROLES_DIRECCION + (ROLE_SETTER,):
        return jsonify({"error": "No autorizado"}), 403

    stat = SetterDailyStats.query.get_or_404(report_id)

    if current_user.role == ROLE_SETTER and stat.setter_id != current_user.id:
        return jsonify({"error": "No autorizado"}), 403
    try:
        _trigger_setter_report_webhook(stat)
        return jsonify({"message": "Reporte reenviado a Discord exitosamente"}), 200
    except Exception as e:
        return error_interno(e)


# ============================================================
# FINANCIAL ANALYSIS (EXCEL DATA)
# ============================================================
