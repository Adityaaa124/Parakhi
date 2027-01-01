import pytest

from app.services.brands import BRANDS, build_context
from app.services.message_checks import check_message
from app.services.scoring import combine
from app.services.url_checks import check_url

CTX = build_context([(name, domains) for name, domains, _ in BRANDS])


def message_signals(text: str):
    return check_message(text, CTX, scam_probability=None)


def message_codes(text: str) -> dict[str, int]:
    return {signal.code: signal.points for signal in message_signals(text)}


def url_signals(url: str):
    signals, _url, _reg = check_url(url, CTX)
    return signals


def url_codes(url: str) -> dict[str, int]:
    return {signal.code: signal.points for signal in url_signals(url)}


def verdict_for(signals) -> str:
    return combine(signals)[1]


@pytest.mark.parametrize(
    "url",
    [
        "https://files.example/app.apk",
        "http://downloads.example.com/MyApp.APK?token=abc",
        "https://cdn.example.com/files/app.apk/download",
    ],
)
def test_apk_links_are_flagged_and_at_least_suspicious(url):
    signals = url_signals(url)
    codes = {signal.code: signal.points for signal in signals}
    assert codes["APK_FILE"] >= 30
    assert verdict_for(signals) in {"suspicious", "high_risk"}


@pytest.mark.parametrize(
    "url",
    [
        "https://example.com/app",
        "https://play.google.com/store/apps/details?id=com.example.app",
        "https://example.com/apk-guide",
        "https://example.com/apk",
    ],
)
def test_normal_links_are_not_flagged_as_apk(url):
    assert "APK_FILE" not in url_codes(url)


@pytest.mark.parametrize(
    "text",
    [
        "Install this app now: mymoney.apk",
        "Download the update file Update.APK from this link",
        "Open http://files.example/download/app.apk to install the app",
    ],
)
def test_apk_files_in_messages_are_flagged_and_at_least_suspicious(text):
    signals = message_signals(text)
    codes = {signal.code: signal.points for signal in signals}
    assert codes["APK_FILE"] >= 30
    assert verdict_for(signals) in {"suspicious", "high_risk"}


@pytest.mark.parametrize(
    "text",
    [
        "Please read the API guide before our meeting.",
        "Your order will be delivered on Friday.",
        "Install the app from Google Play if you want to use it.",
    ],
)
def test_normal_messages_are_not_flagged_as_apk(text):
    assert "APK_FILE" not in message_codes(text)


@pytest.mark.parametrize(
    "text",
    [
        "This is Police. You will be arrested today for a case against you.",
        "This is a CBI officer. Do not tell anyone about this case. Keep it secret.",
        "I am calling from Customs. Your parcel has drugs. Pay a clearance fee of Rs 25000 now.",
        "A CBI case is registered against you. Transfer Rs 50000 to this account to close it.",
        "This is police. An arrest warrant is issued in your name. Stay on the call and do not disconnect.",
    ],
)
def test_digital_arrest_patterns_are_flagged_and_at_least_suspicious(text):
    signals = message_signals(text)
    codes = {signal.code: signal.points for signal in signals}
    assert codes["DIGITAL_ARREST"] >= 30
    assert verdict_for(signals) in {"suspicious", "high_risk"}


@pytest.mark.parametrize(
    "text",
    [
        "The police are investigating a theft in our area.",
        "Customs office will stay closed tomorrow.",
        "A CBI officer spoke at our college today.",
        "The customs form is available at the post office.",
        "Your OTP is 4821, do not share it with anyone.",
        "HDFC Bank: Rs 500 debited from A/c XX1234. Not you? Call 18001600.",
    ],
)
def test_normal_messages_are_not_flagged_as_digital_arrest(text):
    assert "DIGITAL_ARREST" not in message_codes(text)


@pytest.mark.parametrize(
    "text",
    [
        "आपका खाता बंद हो जाएगा। तुरंत केवाईसी अपडेट करें और ओटीपी साझा करें।",
        "உங்கள் கணக்கு முடக்கப்படும். உடனே புதுப்பிக்கவும்.",
        "আপনার অ্যাকাউন্ট বন্ধ হয়ে যাবে। এখনই আপডেট করুন।",
    ],
)
def test_mostly_non_latin_text_gets_limited_check_signal(text):
    signals = message_signals(text)
    limited = [signal for signal in signals if signal.code == "TEXT_NOT_FULLY_CHECKED"]
    assert len(limited) == 1
    assert limited[0].points == 0


def test_non_latin_message_with_link_keeps_risk_signals():
    text = "आपका खाता बंद हो जाएगा। तुरंत यह लिंक खोलें http://sbi-kyc-verify.example/login"
    signals = message_signals(text)
    codes = {signal.code for signal in signals}
    assert "TEXT_NOT_FULLY_CHECKED" in codes
    assert "BRAND_LOOKALIKE" in codes


@pytest.mark.parametrize(
    "text",
    [
        "Aapka account abhi band hoga, turant KYC update karein",
        "Please check this message: आपका खाता",
        "Your OTP is 4821, do not share it with anyone.",
        "12345 !!! 😀",
    ],
)
def test_latin_or_mostly_latin_text_is_not_marked_limited(text):
    assert "TEXT_NOT_FULLY_CHECKED" not in message_codes(text)


def test_api_apk_url_verdict_is_at_least_suspicious(client):
    response = client.post("/api/v1/scan/url", json={"url": "https://files.example/app.apk"})
    assert response.status_code == 200
    body = response.json()
    assert body["verdict"] in {"suspicious", "high_risk"}
    assert any(signal["code"] == "APK_FILE" and signal["points"] >= 30 for signal in body["signals"])


def test_api_message_apk_verdict_is_at_least_suspicious(client):
    response = client.post("/api/v1/scan/message", json={"text": "Download mymoney.apk and install it now"})
    assert response.status_code == 200
    body = response.json()
    assert body["verdict"] in {"suspicious", "high_risk"}
    assert any(signal["code"] == "APK_FILE" and signal["points"] >= 30 for signal in body["signals"])


def test_api_digital_arrest_verdict_is_at_least_suspicious(client):
    response = client.post(
        "/api/v1/scan/message",
        json={"text": "This is police. An arrest warrant is issued in your name. Do not tell anyone."},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verdict"] in {"suspicious", "high_risk"}
    assert any(signal["code"] == "DIGITAL_ARREST" and signal["points"] >= 30 for signal in body["signals"])


def test_api_non_latin_message_uses_limited_check_advice(client, monkeypatch):
    from app.api.routes import scan as scan_route

    monkeypatch.setattr(scan_route, "predict_scam_probability", lambda _text: None)
    response = client.post(
        "/api/v1/scan/message",
        json={"text": "आपका खाता बंद हो जाएगा। तुरंत केवाईसी अपडेट करें।"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verdict"] == "no_strong_signs"
    assert any(signal["code"] == "TEXT_NOT_FULLY_CHECKED" and signal["points"] == 0 for signal in body["signals"])
    assert body["advice"].startswith("We could not fully check this")
    assert "No strong warning signs" not in body["advice"]


def test_api_non_latin_message_with_link_keeps_risk_signals(client, monkeypatch):
    from app.api.routes import scan as scan_route

    monkeypatch.setattr(scan_route, "predict_scam_probability", lambda _text: None)
    response = client.post(
        "/api/v1/scan/message",
        json={
            "text": "आपका खाता बंद हो जाएगा। तुरंत यह लिंक खोलें http://sbi-kyc-verify.example/login"
        },
    )
    assert response.status_code == 200
    body = response.json()
    codes = {signal["code"] for signal in body["signals"]}
    assert {"TEXT_NOT_FULLY_CHECKED", "BRAND_LOOKALIKE"} <= codes
    assert body["verdict"] in {"suspicious", "high_risk"}
