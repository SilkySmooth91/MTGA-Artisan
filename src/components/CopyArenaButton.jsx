import { useEffect, useState } from "react";

const LABELS = {
  idle: "Copy for Arena",
  copied: "Copied!",
  failed: "Copy failed",
};

export default function CopyArenaButton({ text }) {
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    if (status === "idle") return undefined;
    const timeoutId = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timeoutId);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <button type="button" className="big-button deck-copy-button" onClick={copy}>
      <span aria-live="polite">{LABELS[status]}</span>
    </button>
  );
}
