# Generated manually for tax_policy default change (legacy -> exclusive).

from django.db import migrations, models


def migrate_legacy_to_exclusive(apps, schema_editor):
    MerchantProfile = apps.get_model("merchants", "MerchantProfile")
    MerchantProfile.objects.filter(tax_policy="legacy").update(tax_policy="exclusive")


class Migration(migrations.Migration):

    dependencies = [
        ("merchants", "0035_brand_merchantprofile_brand_brandinvitation"),
    ]

    operations = [
        migrations.AlterField(
            model_name="merchantprofile",
            name="tax_policy",
            field=models.CharField(
                choices=[
                    ("legacy", "Tax on full price, before discounts (legacy)"),
                    ("exclusive", "Tax added at checkout; discounts reduce the taxable value"),
                    ("inclusive", "Prices include tax; discounts reduce the taxable value"),
                ],
                default="exclusive",
                max_length=20,
            ),
        ),
        migrations.RunPython(migrate_legacy_to_exclusive, migrations.RunPython.noop),
    ]
