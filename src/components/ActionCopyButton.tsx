"use client";

import { useState } from "react";

export function ActionCopyButton({
  label,
  copiedLabel = "복사 완료",
  textToCopy,
  variant = "secondary",
}: {
  label: string;
  copiedLabel?: string;
  textToCopy: string;
  variant?: "primary" | "secondary";
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = textToCopy;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={variant === "primary" ? "btn-primary" : "btn-secondary"}
    >
      {copied ? copiedLabel : label}
    </button>
  );
}
