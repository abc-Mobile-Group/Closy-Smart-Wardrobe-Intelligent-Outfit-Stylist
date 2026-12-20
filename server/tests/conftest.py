import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import main  # noqa: E402


@pytest.fixture(autouse=True)
def _reset_rate_limiter():
    """Đảm bảo mỗi test bắt đầu với bộ đếm rate-limit sạch."""
    main.reset_rate_limit()
    yield
    main.reset_rate_limit()
