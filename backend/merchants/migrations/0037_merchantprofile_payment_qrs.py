import uuid

from django.db import migrations, models


def copy_legacy_payment_qrs(apps, schema_editor):
    MerchantProfile = apps.get_model("merchants", "MerchantProfile")
    db = schema_editor.connection.alias
    for merchant in MerchantProfile.objects.using(db).exclude(payment_qr_url="").iterator():
        if merchant.payment_qrs:
            continue
        merchant.payment_qrs = [{
            "id": uuid.uuid4().hex,
            "url": merchant.payment_qr_url,
            "name": merchant.payment_qr_name or "",
            "account_name": merchant.payment_qr_account_name or "",
            "instructions": merchant.payment_qr_instructions or "",
        }]
        merchant.save(update_fields=["payment_qrs"])


class Migration(migrations.Migration):

    dependencies = [
        ("merchants", "0036_merchantprofile_tax_policy_default_exclusive"),
    ]

    operations = [
        migrations.AddField(
            model_name="merchantprofile",
            name="payment_qrs",
            field=models.JSONField(
                blank=True,
                default=list,
                help_text=(
                    "Payment QR entries, e.g. "
                    '[{"id":"...","url":"https://...","name":"eSewa","account_name":"",'
                    '"instructions":""}]. Up to 10 entries.'
                ),
            ),
        ),
        migrations.RunPython(copy_legacy_payment_qrs, migrations.RunPython.noop),
    ]
