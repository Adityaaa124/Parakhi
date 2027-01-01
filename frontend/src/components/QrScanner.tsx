import jsQR from "jsqr";
import { Camera, ClipboardPaste, ImageUp, QrCode, Square, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { ScanResult } from "../api/types";

interface Props {
  onResult: (result: ScanResult, input: string) => void;
  initialValue?: string;
  onCheckingChange?: (checking: boolean) => void;
}

function isHttpLink(value: string): boolean {
  return /^https?:\/\//i.test(value);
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

export default function QrScanner({ onResult, initialValue = "", onCheckingChange }: Props) {
  const [payload, setPayload] = useState(initialValue);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decodedFromImage, setDecodedFromImage] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const scanRef = useRef<(raw: string) => Promise<void>>(async () => undefined);

  async function scan(raw: string) {
    setError(null);
    const value = raw.trim();
    if (!value) {
      setError("Paste a UPI link, scan a QR code or upload an image first.");
      return;
    }
    const httpLink = isHttpLink(value);
    const maxLength = httpLink ? 2048 : 1024;
    if (value.length > maxLength) {
      setError(
        httpLink
          ? "This link is too long to be valid. Maximum is 2048 characters."
          : "This UPI link is too long to be valid. Maximum is 1024 characters.",
      );
      return;
    }
    setLoading(true);
    onCheckingChange?.(true);
    try {
      const result = httpLink ? await api.scanUrl(value) : await api.scanUpi(value);
      onResult(result, value);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
      onCheckingChange?.(false);
    }
  }
  scanRef.current = scan;

  function stopCamera() {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
  }

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) track.stop();
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!cameraOn) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => {
      setError("Could not start the camera preview. Try again or upload an image instead.");
      stopCamera();
    });

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    const tick = () => {
      if (!streamRef.current) return;
      if (video.readyState >= 2 && video.videoWidth > 0 && context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frame = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(frame.data, frame.width, frame.height);
        if (code && code.data) {
          const text = code.data;
          stopCamera();
          setPayload(text);
          setDecodedFromImage(true);
          void scanRef.current(text);
          return;
        }
      }
      frameRef.current = window.requestAnimationFrame(tick);
    };
    frameRef.current = window.requestAnimationFrame(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOn]);

  async function startCamera() {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot open the camera here. Use HTTPS, or upload a QR image instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
    } catch {
      setError("Camera access was blocked. Allow camera access, or upload a QR image instead.");
    }
  }

  async function handleFile(file: File | undefined) {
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

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    void handleFile(event.target.files?.[0]);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files?.[0]);
  }

  async function pasteFromClipboard() {
    setError(null);
    try {
      const value = await navigator.clipboard.readText();
      if (!value.trim()) {
        setError("The clipboard is empty. Copy the UPI link first.");
        return;
      }
      setPayload(value.trim());
      setDecodedFromImage(false);
    } catch {
      setError("Could not read the clipboard. Select the box and paste with Ctrl+V.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div>
          <h3 className="label">Scan with camera</h3>
          {cameraOn ? (
            <div className="space-y-2">
              <video
                ref={videoRef}
                className="aspect-video w-full rounded-xl border border-line bg-ink object-cover"
                playsInline
                muted
                aria-label="Camera preview. Point the camera at a UPI QR code."
              />
              <button type="button" className="btn-secondary w-full" onClick={stopCamera}>
                <Square aria-hidden="true" className="h-4 w-4" />
                Stop camera
              </button>
            </div>
          ) : (
            <button type="button" className="btn-secondary w-full" onClick={() => void startCamera()}>
              <Camera aria-hidden="true" className="h-5 w-5" />
              Scan with camera
            </button>
          )}
          <p className="hint mt-1.5">The camera stays on your device. Only the decoded text is sent.</p>
        </div>

        <div>
          <h3 className="label">Upload a QR image</h3>
          <label
            htmlFor="qr-file"
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-3 py-4 text-center hover:bg-paper has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${
              dragging ? "border-primary bg-paper" : "border-field-line bg-surface"
            }`}
          >
            <ImageUp aria-hidden="true" className="h-6 w-6 text-indigo" />
            <span className="text-base font-semibold text-indigo">Drop a QR image here</span>
            <span className="text-base text-ink-soft">or choose a file from your device</span>
            <input
              id="qr-file"
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              aria-describedby="qr-file-hint"
              onChange={onFile}
            />
          </label>
          <p id="qr-file-hint" className="hint mt-1.5">
            The image stays in your browser. It is not uploaded.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 text-base text-ink-soft">
        <span className="h-px flex-1 bg-line" />
        or paste a UPI link
        <span className="h-px flex-1 bg-line" />
      </div>

      <form
        className="space-y-5"
        noValidate
        aria-busy={loading}
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void scan(payload);
        }}
      >
        <div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <label className="label mb-1.5" htmlFor="upi-text">
              UPI payment link
            </label>
            <button type="button" className="btn-secondary mb-1 px-3 py-1.5" onClick={() => void pasteFromClipboard()}>
              <ClipboardPaste aria-hidden="true" className="h-5 w-5" />
              Paste
            </button>
          </div>
          <textarea
            id="upi-text"
            className="field min-h-28 resize-y text-base"
            placeholder="upi://pay?pa=name@bank&pn=Payee%20Name&am=500&cu=INR"
            value={payload}
            maxLength={1024}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setPayload(event.target.value);
              setDecodedFromImage(false);
            }}
          />
        </div>
        {decodedFromImage && (
          <p role="status" className="rounded-xl border border-safe-line bg-safe-bg px-4 py-2 text-base text-safe">
            QR code read on your device. You can edit the link before you check it.
          </p>
        )}
        {error && (
          <div role="alert" className="flex gap-2 rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
            <TriangleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p>{error}</p>
              {payload.trim() && (
                <button type="button" className="btn-quiet mt-1 px-0 text-risk underline" onClick={() => void scan(payload)}>
                  Try again
                </button>
              )}
            </div>
          </div>
        )}
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
          <QrCode aria-hidden="true" className="h-5 w-5" />
          {loading ? "Checking…" : "Check UPI payment"}
        </button>
      </form>
    </div>
  );
}
