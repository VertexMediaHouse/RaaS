from django.db import migrations, models


class Migration(migrations.Migration):
    """Messages become replayable Claude API messages: blocks verbatim, explicit order. No rows existed before."""

    dependencies = [('assistant', '0002_security')]

    operations = [
        migrations.RenameField('message', 'tool_calls', 'blocks'),
        migrations.AlterField('message', 'content', models.TextField(blank=True)),
        migrations.AddField('message', 'seq', models.PositiveIntegerField(default=0), preserve_default=False),
        migrations.AddConstraint('message', models.UniqueConstraint(fields=['thread', 'seq'], name='assistant_message_thread_seq_uniq')),
    ]
