from app.models import Expense, RecurringExpense
from app.services.base import BaseService
from datetime import datetime, time, date

class FinancialService(BaseService):
    @staticmethod
    def get_finances_data(start_date, end_date):
        # Definitions
        start_dt = datetime.combine(start_date, time.min)
        end_dt = datetime.combine(end_date, time.max)

        # 1. Query Expenses
        expenses_query = Expense.query.filter(
            Expense.date >= start_dt,
            Expense.date <= end_dt
        ).order_by(Expense.date.desc())
        expenses = expenses_query.all()
        total_expenses = sum(e.amount for e in expenses)

        # 2. Query Recurring Expenses (Configuration)
        recurring_expenses = RecurringExpense.query.all()

        # 3. Cobros y ventas del período (`admin_cobros`, Etapa 2c): el cash son los cobros completados
        # (`FinancialSale`), la fee la de su pasarela y la comisión de closers una estimación del 10% del
        # neto; el «revenue potencial», lo acordado en las ventas 'new' del período (`Sale`).
        from app.services import admin_cobros
        period_payments = admin_cobros.cobros(start_dt, end_dt)
        total_payments = sum(float(v.monto or 0) for v in period_payments)
        total_commission = sum(admin_cobros.fee(v) for v in period_payments)
        closer_commission_total = admin_cobros.comision_estimada_closers(period_payments)

        period_sales = admin_cobros.ventas_nuevas(start_dt, end_dt)
        gross_revenue = admin_cobros.revenue_potencial(period_sales)
        enrollments_count = len(period_sales)

        cash_collected = total_payments - total_commission
        
        # Agendas count for consistency
        from app.models import Appointment
        agendas_count = Appointment.query.filter(
            Appointment.start_time >= start_dt,
            Appointment.start_time <= end_dt
        ).count()

        # Add Closer Commissions to Total Expenses for Net Profit Calc
        net_profit = cash_collected - (total_expenses + closer_commission_total)
        total_expenses_with_commissions = total_expenses + closer_commission_total
        
        # Inject Virtual Expense for Closer Commissions
        if closer_commission_total > 0:
            class VirtualExpense:
                def __init__(self, date, description, category, amount, id=None):
                    self.date = date
                    self.description = description
                    self.category = category
                    self.amount = amount
                    self.id = id
            
            v_exp = VirtualExpense(end_dt, 'Comisiones Closers (Calculado)', 'variable', closer_commission_total)
            expenses.append(v_exp)
            expenses.sort(key=lambda x: x.date, reverse=True)

        return {
            'expenses': expenses,
            'recurring_expenses': recurring_expenses,
            'kpis': {
                'gross_revenue': gross_revenue,
                'enrollments_count': enrollments_count,
                'total_payments': total_payments,
                'total_commission': total_commission,
                'cash_collected': cash_collected,
                'total_expenses': total_expenses_with_commissions,
                'net_profit': net_profit,
                'closer_commission_total': closer_commission_total,
                'agendas_count': agendas_count
            }
        }
