"""Domain events. Modules never import each other: they record events here and subscribe with @on.

ponytail: handlers run synchronously in the writer's transaction. Move to an outbox + worker
when a handler calls an external API or gets slow.
"""

from collections import defaultdict

from .models import TimelineEvent

_handlers = defaultdict(list)


def on(event_type):
    """Subscribe to '<module>.<type>' events, e.g. @on('marketing.inbound_message')."""

    def register(fn):
        _handlers[event_type].append(fn)
        return fn

    return register


def record(*, tenant_id, module, type, contact=None, payload=None, actor_user_id=None):
    event = TimelineEvent.objects.create(
        tenant_id=tenant_id,
        contact=contact,
        module=module,
        type=type,
        payload=payload or {},
        actor_user_id=actor_user_id,
    )
    for handler in _handlers[f"{module}.{type}"]:
        handler(event)
    return event
