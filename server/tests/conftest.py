import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import main  # noqa: E402


@pytest.fixture(autouse=True)
def _reset_rate_limiter(monkeypatch):
    """Đảm bảo mỗi test bắt đầu với rate-limit sạch và không gọi Gemini API thật."""
    monkeypatch.setattr(main, "GEMINI_API_KEY", "")
    main.reset_rate_limit()
    yield
    main.reset_rate_limit()
