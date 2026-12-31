import jsQR from "jsqr";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { api, ApiError } from "../api/client";
import type { ScanResult } from "../api/types";

interface Props {
  onResult: (result: ScanResult, input: string) => void;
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
  const [cameraOn, setCameraOn] = useState(false);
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
    if (value.length > 1024) {
      setError("This UPI link is too long to be valid. Maximum is 1024 characters.");
      return;
    }
    setLoading(true);
    try {
      const result = await api.scanUpi(value);
      onResult(result, value);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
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
    <div className="space-y-5">
      <div>
        <p className="label">Scan a QR code with your camera</p>
        {cameraOn ? (
          <div className="space-y-3">
            <video
              ref={videoRef}
              className="aspect-video w-full rounded-xl border border-line bg-ink object-cover"
              playsInline
              muted
              aria-label="Camera preview. Point the camera at a UPI QR code."
            />
            <button type="button" className="btn-secondary" onClick={stopCamera}>
              Stop camera
            </button>
          </div>
        ) : (
          <button type="button" className="btn-secondary" onClick={() => void startCamera()}>
            Scan with camera
          </button>
        )}
        <p className="hint mt-1.5">
          The camera and the QR image stay on your device. Only the decoded UPI link is sent for checking.
        </p>
      </div>

      <div>
        <label className="label" htmlFor="qr-file">
          Or upload a QR code image
        </label>
        <input
          id="qr-file"
          ref={fileRef}
          type="file"
          accept="image/*"
          className="block min-h-12 w-full cursor-pointer rounded-xl border border-dashed border-field-line bg-surface px-4 py-2.5 text-base file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:font-semibold file:text-white"
          onChange={onFile}
        />
      </div>

      <div className="flex items-center gap-3 text-sm text-ink-soft">
        <span className="h-px flex-1 bg-line" />
        or paste a UPI link
        <span className="h-px flex-1 bg-line" />
      </div>

      <form
        className="space-y-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void scan(payload);
        }}
      >
        <div>
          <label className="label" htmlFor="upi-text">
            UPI payment link
          </label>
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
          <p role="status" className="rounded-xl border border-calm-line bg-calm-bg px-4 py-2 text-base text-calm">
            QR code read on your device. You can edit the link before you check it.
          </p>
        )}
        {error && (
          <div role="alert" className="rounded-xl border border-risk-line bg-risk-bg px-4 py-3 text-base text-risk">
            <p>{error}</p>
            {payload.trim() && (
              <button type="button" className="btn-quiet mt-1 px-0 text-risk underline" onClick={() => void scan(payload)}>
                Try again
              </button>
            )}
          </div>
        )}
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
          {loading ? "Checking…" : "Check UPI payment"}
        </button>
      </form>
    </div>
  );
}
