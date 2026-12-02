import pytest

from app.core.config import get_settings


@pytest.fixture(autouse=True)
def _disable_dns_email_deliverability_in_tests():
    """Disable live DNS MX lookups during automated tests while keeping syntax checks."""
    settings = get_settings()
    previous = settings.email_check_deliverability
    settings.email_check_deliverability = False
    try:
        yield
    finally:
        settings.email_check_deliverability = previous
