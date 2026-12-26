import { useEffect, useState } from "react";

const LABEL = { idle: "Copy install", copied: "Copied", failed: "Copy failed" };

export function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState<keyof typeof LABEL>("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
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
    <button type="button" className="button copy-button" title={text} onClick={copy}>
      <span aria-live="polite">{LABEL[status]}</span>
    </button>
  );
}
