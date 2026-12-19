# Tests run as the table owner (needs CREATEDB). FORCE RLS still applies to the owner,
# and tests/test_rls.py also switches to raas_app to prove the app role is isolated.
import os

os.environ["RAAS_DB_ROLE"] = "owner"
os.environ.setdefault("DEBUG", "1")

from config.settings import *  # noqa: E402,F403

# pytest-django turns DEBUG off, so core/secrets.py needs a key. Test-only, never used for real secrets.
RAAS_ENCRYPTION_KEY = "dGVzdC1vbmx5LWtleS1yYWFzLXRlc3QtMDEyMzQ1Njc="

# Parallel runs: give each pytest process its own database (RAAS_TEST_DB). RAAS_TEST_TEMPLATE clones an already
# migrated database instead of replaying every migration; newer migrations still run on the clone.
DATABASES["default"]["TEST"] = {"NAME": os.environ.get("RAAS_TEST_DB", "test_raas"),  # noqa: F405
                                "TEMPLATE": os.environ.get("RAAS_TEST_TEMPLATE")}
