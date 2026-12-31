import jsQR from "jsqr";
import { useRef, useState, type ChangeEvent } from "react";
import { api, ApiError } from "../api/client";
import type { ScanResult } from "../api/types";

interface Props {
  onResult: (result: ScanResult) => void;
}

function decodeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("The file is not a readable image."));
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) {
          reject(new Error("Your browser could not read the image."));
          return;
        }
        context.drawImage(image, 0, 0);
        const data = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(data.data, data.width, data.height);
        if (!code || !code.data) {
          reject(new Error("No QR code found. Use a clear, straight photo of the QR code."));
          return;
        }
        resolve(code.data);
      };
      image.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export default function QrScanner({ onResult }: Props) {
  const [payload, setPayload] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decodedFromImage, setDecodedFromImage] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function scan(raw: string) {
    const value = raw.trim();
    if (!value) {
      setError("Paste a UPI link or upload a QR image first.");
      return;
    }
    if (value.length > 1024) {
      setError("This UPI link is too long to be valid (maximum 1024 characters).");
      return;
    }
    setLoading(true);
    try {
      onResult(await api.scanUpi(value));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      if (file.size > 5 * 1024 * 1024) {
        throw new Error("The image is too large. Use an image below 5 MB.");
      }
      const text = await decodeImage(file);
      setPayload(text);
      setDecodedFromImage(true);
      await scan(text);
    } catch (err) {
      setDecodedFromImage(false);
      setError(err instanceof Error ? err.message : "Could not read the QR code.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="label" htmlFor="qr-file">
          Upload a UPI QR code image
        </label>
        <input
          id="qr-file"
          ref={fileRef}
          type="file"
          accept="image/*"
          className="block w-full cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-2 file:font-semibold file:text-white"
          onChange={onFile}
        />
        <p className="mt-1 text-xs text-ink-soft">
          The image stays on your device. Only the decoded text is sent for checking.
        </p>
      </div>

      <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-ink-soft">
        <span className="h-px flex-1 bg-slate-200" />
        or
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void scan(payload);
        }}
      >
        <label className="label" htmlFor="upi-text">
          Paste a UPI link (starts with upi://)
        </label>
        <textarea
          id="upi-text"
          className="field min-h-24 font-mono text-sm"
          placeholder="upi://pay?pa=name@bank&pn=Payee%20Name&am=500&cu=INR"
          value={payload}
          maxLength={1024}
          onChange={(e) => {
            setPayload(e.target.value);
            setDecodedFromImage(false);
          }}
        />
        {decodedFromImage && (
          <p className="rounded-xl bg-teal-50 px-4 py-2 text-sm text-teal-900">
            QR code read on your device. You can edit or check it again below.
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
          {loading ? "Checking…" : "Check UPI payment"}
        </button>
      </form>
    </div>
  );
}
