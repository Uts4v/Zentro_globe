"""
pos/urls.py — mounted at /api/pos/
"""

from django.urls import path
from . import views
from . import reporting_views
from . import team
from . import order_edit
from . import table_views

urlpatterns = [
    # Team: staff mode, roles & permissions, employees
    path("staff/me/", team.staff_me, name="pos-staff-me"),
    path("staff/workers/", team.staff_workers, name="pos-staff-workers"),
    path("staff/session/", team.staff_session_start, name="pos-staff-session"),
    path("staff/session/end/", team.staff_session_end, name="pos-staff-session-end"),
    path("roles/", team.roles, name="pos-roles"),
    path("roles/<int:pk>/", team.role_detail, name="pos-role-detail"),
    path("workers/team/", team.team_workers, name="pos-team-workers"),
    path("workers/team/<uuid:worker_id>/", team.team_worker_detail, name="pos-team-worker-detail"),
    # Health
    path("health/", views.health_check, name="pos-health"),
    path("ws-token/", views.pos_ws_token, name="pos-ws-token"),

    # POS Login & Bootstrap (Phase 4)
    path("auth/login/", views.pos_login, name="pos-login"),
    path("auth/staff-login/", views.pos_staff_login, name="pos-staff-login"),
    path("auth/device/authorize/", views.pos_device_authorize, name="pos-device-authorize"),
    path("auth/bootstrap/", views.pos_bootstrap, name="pos-bootstrap"),
    path("auth/device-bootstrap/", views.pos_bootstrap_device, name="pos-device-bootstrap"),

    # Device management
    path("device/register/", views.register_device, name="pos-device-register"),
    path("device/verify/", views.verify_device, name="pos-device-verify"),
    path("device/<uuid:device_id>/deactivate/", views.deactivate_device, name="pos-device-deactivate"),
    path("devices/", views.list_devices, name="pos-devices"),

    # Worker management
    path("workers/", views.list_workers, name="pos-workers"),
    path("workers/create/", views.create_worker, name="pos-worker-create"),
    path("workers/<uuid:worker_id>/update/", views.update_worker, name="pos-worker-update"),
    path("worker/login/", views.worker_login, name="pos-worker-login"),
    path("worker/logout/", views.worker_logout, name="pos-worker-logout"),

    # Shift management
    path("shift/active/", views.active_shift, name="pos-shift-active"),
    path("shift/last-closed/", views.last_closed_shift, name="pos-shift-last-closed"),
    path("shift/open/", views.open_shift, name="pos-shift-open"),
    path("shift/close/", views.close_shift, name="pos-shift-close"),
    path("shift/summary/", views.shift_summary, name="pos-shift-summary"),
    path("shifts/", views.list_shifts, name="pos-shifts"),

    # Staff shifts (KDS clock-in/out)
    path("staff-shift/open/", views.open_staff_shift, name="pos-staff-shift-open"),
    path("staff-shift/close/", views.close_staff_shift, name="pos-staff-shift-close"),
    path("staff-shift/active/", views.active_staff_shift, name="pos-staff-shift-active"),
    path("staff-shifts/", views.list_staff_shifts, name="pos-staff-shifts"),

    # POS orders
    path("order/create/", views.create_pos_order, name="pos-order-create"),
    path("order/<uuid:append_to_order>/append/", views.create_pos_order, name="pos-order-append"),
    path("orders/create/", views.create_pos_order, name="pos-orders-create-alias"),
    path("order/status/", views.update_order_status_uuid, name="pos-order-status"),
    path("order/item/update/", order_edit.update_order_item, name="pos-order-item-update"),
    path("order/table/move/", table_views.move_order_table, name="pos-order-table-move"),
    path("tables/status/", table_views.table_statuses, name="pos-table-statuses"),
    path("free-item/authorize/", order_edit.authorize_free_item, name="pos-free-item-authorize"),
    path("orders/", views.pos_orders, name="pos-orders"),

    # Receipts & Bills
    path("receipt/<uuid:order_id>/", views.receipt_data, name="pos-receipt-data"),

    # Payments
    path("payment/create/", views.create_payment, name="pos-payment-create"),
    path("payments/create/", views.create_payment, name="pos-payments-create-alias"),
    path("payment/split/", views.create_split_payment, name="pos-split-payment"),
    path("payments/", views.list_payments, name="pos-payments"),

    # Discounts
    path("discount/apply/", views.apply_discount, name="pos-discount-apply"),
    path("discount/remove/", views.remove_discount, name="pos-discount-remove"),

    # Cash movements (pay-in / pay-out / cash drop)
    path("cash/movement/", views.create_cash_movement, name="pos-cash-movement"),
    path("cash/movements/", views.list_cash_movements, name="pos-cash-movements"),

    # Customer identification (Phase 26)
    path("customers/search/", views.search_customers, name="pos-customer-search"),
    path("customers/create/", views.create_customer, name="pos-customer-create"),

    # Refund processing (Phase 27)
    path("refund/", views.process_refund, name="pos-refund"),

    # Credit accounts
    path("credit/accounts/", views.list_credit_accounts, name="pos-credit-accounts"),
    path("credit/sale/", views.credit_sale, name="pos-credit-sale"),
    path("credit/repayment/", views.credit_repayment, name="pos-credit-repayment"),

    # Debit accounts (prepaid / wallet)
    path("debit/accounts/", views.list_debit_accounts, name="pos-debit-accounts"),
    path("debit/topup/", views.debit_topup, name="pos-debit-topup"),
    path("debit/purchase/", views.debit_purchase, name="pos-debit-purchase"),
    path("debit/adjustment/", views.debit_adjustment, name="pos-debit-adjustment"),

    # POS settings
    path("settings/", views.pos_settings, name="pos-settings"),
    path("settings/update/", views.update_pos_settings, name="pos-settings-update"),
    path("settings/free-item-pin/", order_edit.set_free_item_pin, name="pos-free-item-pin"),

    # Menu snapshot for offline bootstrap
    path("menu/snapshot/", views.menu_snapshot, name="pos-menu-snapshot"),

    # Inventory deduction (Dine-In Minus Stock)
    path("inventory/products/", views.pos_inventory_products, name="pos-inventory-products"),
    path("inventory/minus-stock/", views.pos_minus_stock, name="pos-minus-stock"),

    # Audit logs
    path("audit/", views.audit_logs, name="pos-audit-logs"),

    # Z-report (end-of-day)
    path("z-report/", views.z_report, name="pos-z-report"),

    # Staff daily report
    path("staff-report/", views.staff_daily_report, name="pos-staff-report"),

    # Conflict resolution (Phase 30)
    path("conflicts/", views.list_conflicts, name="pos-conflicts"),
    path("conflicts/resolve/", views.resolve_conflict, name="pos-conflict-resolve"),
    path("conflicts/clear-mutations/", views.clear_processed_mutations, name="pos-clear-mutations"),

    # Table QR ordering (Phase 28) — public endpoints
    path("table/<str:token>/menu/", views.table_menu, name="pos-table-menu"),
    path("table/<str:token>/order/", views.table_order, name="pos-table-order"),

    # Assign customer to existing order
    path("order/assign-customer/", views.assign_customer_to_order, name="pos-assign-customer"),

    # Notifications (Phase 31)
    path("notifications/", views.pos_notifications, name="pos-notifications"),
    path("notifications/read-all/", views.mark_all_notifications_read, name="pos-notifications-read-all"),
    path("notifications/<int:notification_id>/read/", views.mark_notification_read, name="pos-notification-read"),

    # Staff scheduling (Phase 31+)
    path("schedules/", views.list_schedules, name="pos-schedules"),
    path("schedules/create/", views.create_schedule, name="pos-schedule-create"),
    path("schedules/<int:schedule_id>/delete/", views.delete_schedule, name="pos-schedule-delete"),

    # Loyalty at the counter (check cards, give punches, confirm redemptions)
    path("loyalty/customers/<int:customer_id>/cards/", views.pos_customer_loyalty_cards, name="pos-loyalty-customer-cards"),
    path("loyalty/punch-cards/punch/", views.give_loyalty_punch, name="pos-loyalty-punch-card-punch"),
    path("loyalty/punch-cards/confirm/", views.redeem_punch_card, name="pos-loyalty-punch-card-confirm"),
    path("loyalty/rewards/confirm/", views.redeem_reward, name="pos-loyalty-reward-confirm"),
    path("loyalty/transactions/", views.loyalty_transactions, name="pos-loyalty-transactions"),

    # ── Reporting & Analytics ─────────────────────────────────────────────────
    path("reports/sales/", reporting_views.sales_report, name="pos-reports-sales"),
    path("reports/fiscal/", reporting_views.fiscal_report, name="pos-reports-fiscal"),
    path("reports/items/", reporting_views.item_analytics, name="pos-reports-items"),
    path("reports/payments/", reporting_views.payment_analytics, name="pos-reports-payments"),
    path("reports/analytics/", reporting_views.enhanced_analytics, name="pos-reports-analytics"),
    path("reports/history/", reporting_views.report_history, name="pos-reports-history"),
    path("reports/record-export/", reporting_views.record_report_export, name="pos-reports-record-export"),
    path("reports/export/csv/", reporting_views.export_csv, name="pos-reports-export-csv"),
    path("reports/export/pdf/", reporting_views.export_pdf, name="pos-reports-export-pdf"),
]
