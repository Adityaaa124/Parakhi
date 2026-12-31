import { ArrowLeft } from "lucide-react";
import { goBack } from "../router";

export default function BackButton({ fallback, label = "Back" }: { fallback: string; label?: string }) {
  return (
    <button type="button" className="btn-quiet-muted -ml-3" onClick={() => goBack(fallback)}>
      <ArrowLeft aria-hidden="true" className="h-5 w-5" />
      {label}
    </button>
  );
}
