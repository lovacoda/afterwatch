"use client";

import React, { useState, memo } from "react";

type CommentInputProps = {
  isTv: boolean;
  episodeSelectionRequired: boolean;
  avatarNode: React.ReactNode;
  onSend: (text: string) => Promise<void>;
};

function CommentInputInner({ isTv, episodeSelectionRequired, avatarNode, onSend }: CommentInputProps) {
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);

  const canSend = !!text.trim() && !episodeSelectionRequired;
  const showButtons = focused || !!text.trim();

  const handleSend = async () => {
    if (!canSend) return;
    await onSend(text.trim());
    setText("");
    setFocused(false);
  };

  return (
    <div style={{ display: "flex", gap: 12, marginBottom: 10 }}>
      {avatarNode}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
        <input
          placeholder={
            isTv
              ? episodeSelectionRequired
                ? "Select a season and episode to comment…"
                : "Add a public comment…"
              : "Add a public comment…"
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          disabled={episodeSelectionRequired}
          style={{
            border: "none",
            borderBottom: "1px solid rgba(255,255,255,0.3)",
            background: "transparent",
            padding: "6px 0",
            fontSize: 16,
            color: episodeSelectionRequired ? "#6b7280" : "#F9FAFB",
            outline: "none",
          }}
        />
        {showButtons && (
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 1 }}>
            <button
              onClick={() => { setText(""); setFocused(false); }}
              style={{
                border: "none",
                background: "transparent",
                fontSize: 13,
                padding: "6px 10px",
                borderRadius: 18,
                cursor: "pointer",
                color: "#E5E7EB",
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleSend}
              disabled={!canSend}
              style={{
                border: "none",
                fontSize: 13,
                padding: "6px 14px",
                borderRadius: 18,
                cursor: canSend ? "pointer" : "not-allowed",
                background: canSend ? "#3b82f6" : "rgba(55,65,81,0.8)",
                color: "#F9FAFB",
                fontWeight: 500,
              }}
            >
              Comment
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export const CommentInput = memo(CommentInputInner);
