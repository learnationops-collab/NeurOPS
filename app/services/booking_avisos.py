"""El registro de eventos del lead.
Mixin de `BookingService` (app/services/booking_service.py)."""
from app.models import Appointment, db


class BookingAvisosMixin:
    @staticmethod
    def log_lead_event(appt_id, user_id, action_type, description):
        from app.models import LeadEventLog, User, get_impersonation_state
        from flask import has_request_context

        # Validar trazabilidad si se realiza bajo suplantación de identidad. El estado puede
        # venir de la cookie de sesión (flujo clásico) o del JWT propio de una pestaña aislada
        # (clic derecho -> "Simular en pestaña nueva") - ver get_impersonation_state().
        is_impersonating, original_user_id, _ = get_impersonation_state() if has_request_context() else (False, None, None)
        if is_impersonating:
            original_user = db.session.get(User, original_user_id)
            target_user = db.session.get(User, user_id)
            
            orig_name = original_user.username if original_user else f"Usuario {original_user_id}"
            target_name = target_user.username if target_user else f"Usuario {user_id}"
            
            suffix = f" (Acción ejecutada por {orig_name} actuando en nombre de {target_name})"
            description = f"{description}{suffix}"
            
        appt = db.session.get(Appointment, appt_id) if appt_id else None
        log = LeadEventLog(
            appointment_id=appt_id,
            user_id=user_id,
            action_type=action_type,
            description=description,
            # La estructura del log (docs/plan_notas_avisos_settings.md): de qué persona y con qué agenda.
            person_uuid=(appt.person_uuid or (appt.client.person_uuid if appt.client else None)) if appt else None,
            origen='appointment' if appt_id else None,
            origen_id=appt_id,
        )
        db.session.add(log)
        try:
            db.session.commit()
            return log
        except Exception as err:
            db.session.rollback()
            print(f"[LeadEventLog Error] {err}")
            return None
