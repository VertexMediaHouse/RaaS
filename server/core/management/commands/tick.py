from django.core.management.base import BaseCommand

from core import jobs


class Command(BaseCommand):
    help = "Run periodic jobs for every active tenant (cron: every 5 minutes)."

    def add_arguments(self, parser):
        parser.add_argument("--only", nargs="*", help="job names")

    def handle(self, *args, only=None, **opts):
        failures = jobs.run(only=only)
        self.stdout.write(f"tick done, {failures} failed")
