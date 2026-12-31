from app.services.scoring import Signal, advice_for, combine, severity_for, verdict_for


def test_verdict_boundaries():
    assert verdict_for(0) == "no_strong_signs"
    assert verdict_for(29) == "no_strong_signs"
    assert verdict_for(30) == "suspicious"
    assert verdict_for(59) == "suspicious"
    assert verdict_for(60) == "high_risk"
    assert verdict_for(100) == "high_risk"


def test_combine_caps_at_100_and_ignores_zero_points():
    signals = [Signal("NO_HTTPS", 70, "a"), Signal("BRAND_LOOKALIKE", 50, "b"), Signal("VERIFIED_DOMAIN", 0, "info")]
    score, verdict, out = combine(signals)
    assert score == 100
    assert verdict == "high_risk"
    assert len(out) == 3
    assert out[2]["severity"] == "info"


def test_blocklist_sets_min_score_80():
    score, verdict, _out = combine([Signal("DOMAIN_AGE_UNKNOWN", 0, "info")], blocklisted=True)
    assert score == 80
    assert verdict == "high_risk"


def test_severity_levels():
    assert severity_for(0) == "info"
    assert severity_for(5) == "low"
    assert severity_for(20) == "medium"
    assert severity_for(35) == "high"


def test_every_verdict_has_advice_and_never_says_safe():
    for verdict in ("no_strong_signs", "suspicious", "high_risk"):
        advice = advice_for(verdict)
        assert advice
        assert "it is safe" not in advice.lower().replace("does not mean it is safe", "")
