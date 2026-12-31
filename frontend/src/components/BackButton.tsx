import { goBack } from "../router";

export default function BackButton({ fallback, label = "Back" }: { fallback: string; label?: string }) {
  return (
    <button type="button" className="btn-quiet -ml-3" onClick={() => goBack(fallback)}>
      <svg aria-hidden="true" viewBox="0 0 20 20" className="mr-1 h-5 w-5 fill-none stroke-current stroke-2">
        <path d="M12.5 4.5 7 10l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </button>
  );
}
