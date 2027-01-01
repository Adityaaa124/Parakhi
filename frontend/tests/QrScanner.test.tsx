import { fireEvent, render, waitFor } from "@testing-library/react";
import jsQR from "jsqr";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../src/api/client";
import type { ScanResult } from "../src/api/types";
import QrScanner from "../src/components/QrScanner";

vi.mock("jsqr", () => ({ default: vi.fn() }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function stubDecode(text: string) {
  vi.mocked(jsQR).mockReturnValue({ data: text } as never);
  class FakeFileReader {
    result: string | null = null;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    readAsDataURL() {
      this.result = "data:image/png;base64,AA==";
      queueMicrotask(() => this.onload?.());
    }
  }
  class FakeImage {
    naturalWidth = 1;
    naturalHeight = 1;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_value: string) {
      queueMicrotask(() => this.onload?.());
    }
  }
  vi.stubGlobal("FileReader", FakeFileReader);
  vi.stubGlobal("Image", FakeImage);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 })),
  } as unknown as CanvasRenderingContext2D);
}

function uploadQrImage(container: HTMLElement) {
  const input = container.querySelector("#qr-file") as HTMLInputElement;
  const file = new File(["x"], "qr.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });
}

describe("QrScanner", () => {
  it.each(["http://examplebank-kyc.example/verify", "https://examplebank-kyc.example/verify"])(
    "sends a decoded http or https link to the link check: %s",
    async (link) => {
      stubDecode(link);
      const result: ScanResult = {
        scan_id: null,
        kind: "url",
        score: 80,
        verdict: "high_risk",
        signals: [],
        advice: "Do not enter details.",
      };
      const scanUrl = vi.spyOn(api, "scanUrl").mockResolvedValue(result);
      const scanUpi = vi.spyOn(api, "scanUpi");
      const onResult = vi.fn();
      const { container } = render(<QrScanner onResult={onResult} />);

      uploadQrImage(container);

      await waitFor(() => expect(scanUrl).toHaveBeenCalledWith(link));
      expect(scanUpi).not.toHaveBeenCalled();
      await waitFor(() => expect(onResult).toHaveBeenCalledWith(result, link));
    },
  );

  it("still sends a decoded UPI link to the UPI check", async () => {
    const payload = "upi://pay?pa=example.person@bank&pn=Example%20Bank&am=499";
    stubDecode(payload);
    const result: ScanResult = {
      scan_id: null,
      kind: "upi",
      score: 10,
      verdict: "no_strong_signs",
      signals: [],
      advice: "Check before you pay.",
    };
    const scanUpi = vi.spyOn(api, "scanUpi").mockResolvedValue(result);
    const scanUrl = vi.spyOn(api, "scanUrl");
    const onResult = vi.fn();
    const { container } = render(<QrScanner onResult={onResult} />);

    uploadQrImage(container);

    await waitFor(() => expect(scanUpi).toHaveBeenCalledWith(payload));
    expect(scanUrl).not.toHaveBeenCalled();
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(result, payload));
  });
});
