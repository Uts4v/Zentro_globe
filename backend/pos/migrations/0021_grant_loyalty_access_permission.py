from django.db import migrations


def forwards(apps, schema_editor):
    StaffRole = apps.get_model("pos", "StaffRole")
    StaffRolePermission = apps.get_model("pos", "StaffRolePermission")

    def grant(role, code):
        StaffRolePermission.objects.get_or_create(
            role=role, permission_code=code, defaults={"allowed": True},
        )

    # POS front-of-house staff (Admin, Manager, Cashier, Server) can open the
    # POS Loyalty screen to check customer cards and give loyalty punches by
    # default. Merchants can toggle this permission on or off for any role
    # under Team -> Roles & Permissions.
    for role in StaffRole.objects.filter(
        is_system=True, system_key__in=("admin", "manager", "cashier", "server"),
    ):
        grant(role, "loyalty.access")


class Migration(migrations.Migration):

    dependencies = [
        ("pos", "0020_alter_posauditlog_action"),
    ]

    operations = [
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
