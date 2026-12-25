"""Base AppConfig for modules: on startup it loads the module's `handlers` (events), `jobs` (periodic work) and
`dashboard` (its section of /api/dashboard).

In a module's apps.py write `from core import modules` and subclass `modules.ModuleConfig`. Importing the class itself
puts two AppConfigs in apps.py; Django then picks neither and ready() never runs."""

from importlib import import_module
from importlib.util import find_spec

from django.apps import AppConfig


class ModuleConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self):
        for part in ("handlers", "jobs", "dashboard"):
            if find_spec(f"{self.name}.{part}"):
                import_module(f"{self.name}.{part}")
