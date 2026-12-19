"""Who may do what. Codes look like 'crm.deal.edit'; a role lists codes or patterns ('crm.*', '*.view').

Owner and admin: everything. Any other member: everything except explicit() codes until a custom role is assigned;
then only that role's codes, and only the records its scope allows (own / team / all). Default role sets are not decided
(docs/DATABASE.md), so the code invents none.
"""

from fnmatch import fnmatchcase

from rest_framework.exceptions import ValidationError

from .models import Membership, TeamMember
from .tenancy import current_context

# Codes a member never gets by default: owner, admin, or a custom role that lists them. Changing members or roles would
# let anyone make themselves admin; deciding approvals or editing their rules would bypass them; the audit log holds HR history.
_explicit = {"core.audit.*", "core.approval.decide",
             *(f"core.{obj}.{verb}" for obj in ("member", "role", "approvalrule") for verb in ("create", "edit", "delete"))}


def explicit(*patterns):
    """A module marks sensitive codes (e.g. 'hrms.*') at import time."""
    _explicit.update(patterns)


def can(user, code):
    if user.perms is None:
        return user.role in ("owner", "admin") or not any(fnmatchcase(code, p) for p in _explicit)
    return any(fnmatchcase(code, p) for p in user.perms)


def team_user_ids(user):
    teams = TeamMember.objects.filter(user_id=user.id).values("team_id")
    return {user.id, *TeamMember.objects.filter(team_id__in=teams).values_list("user_id", flat=True)}


def scoped(qs, user, owner_field):
    """Limit a queryset to records the user may see. owner_field: the column holding the record's user id."""
    if not owner_field or user.scope == "all":
        return qs
    if user.scope == "own":
        return qs.filter(**{owner_field: user.id})
    return qs.filter(**{f"{owner_field}__in": team_user_ids(user)})


def check_members(user_ids, field):
    """400 unless every user id is an active member of this business."""
    ids = {str(u) for u in user_ids if u}
    if ids - set(map(str, Membership.objects.filter(tenant_id=current_context()[0], user_id__in=ids, status="active")
                     .values_list("user_id", flat=True))):
        raise ValidationError({field: "Not an active member of this business"})
