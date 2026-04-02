"use client";

import { useEffect, useState, useCallback } from "react";

type Toast = { id: number; message: string };

let nextId = 0;

export function showRateLimitToast(message: string) {
  window.dispatchEvent(
    new CustomEvent("afterwatch_rate_limit", { detail: message })
  );
}

export default function RateLimitToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const add = useCallback((message: string) => {
    const id = nextId++;
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      add((e as CustomEvent).detail);
    };
    window.addEventListener("afterwatch_rate_limit", handler);
    return () => window.removeEventListener("afterwatch_rate_limit", handler);
  }, [add]);

  if (toasts.length === 0) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 80,
        right: 20,
        zIndex: 99999,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        pointerEvents: "none",
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          style={{
            background: "rgba(220, 38, 38, 0.92)",
            color: "#fff",
            fontSize: 13,
            fontWeight: 600,
            padding: "12px 20px",
            borderRadius: 10,
            boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
            backdropFilter: "blur(8px)",
            maxWidth: 320,
            lineHeight: 1.4,
            animation: "rateLimitIn 0.3s ease-out",
            pointerEvents: "auto",
          }}
        >
          {t.message}
        </div>
      ))}
      <style>{`
        @keyframes rateLimitIn {
          from { opacity: 0; transform: translateX(40px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
