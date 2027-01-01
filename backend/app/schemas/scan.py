from typing import Literal

from pydantic import BaseModel, Field

Verdict = Literal["no_strong_signs", "suspicious", "high_risk"]
Severity = Literal["info", "low", "medium", "high"]


class UrlScanRequest(BaseModel):
    url: str = Field(min_length=1, max_length=2048)


class UpiScanRequest(BaseModel):
    payload: str = Field(min_length=1, max_length=1024)


class MessageScanRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)


class SignalOut(BaseModel):
    code: str
    points: int
    message: str
    category: str
    explanation: str
    severity: Severity


class PayeeOut(BaseModel):
    id: str
    name_in_qr: str | None = None
    amount: str | None = None
    currency: str | None = None
    note: str | None = None


class ScanResult(BaseModel):
    scan_id: str | None = None
    kind: Literal["url", "upi", "message"]
    score: int
    verdict: Verdict
    signals: list[SignalOut]
    advice: str
    payee: PayeeOut | None = None


class ScanSummary(BaseModel):
    id: str
    kind: str
    subject: str
    score: int
    verdict: Verdict
    limited_check: bool = False
    created_at: str


class ScanDetail(ScanSummary):
    signals: list[SignalOut]
    advice: str


class ScanListResponse(BaseModel):
    items: list[ScanSummary]
    page: int
    limit: int
    total: int


class FeedbackRequest(BaseModel):
    label: Literal["scam", "genuine", "unsure"]
