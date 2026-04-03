"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth <= 900); }
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (!token) setError("Invalid reset link.");
  }, [token]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  async function handleSubmit() {
    setError("");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    if (password !== confirm) return setError("Passwords don't match.");

    setLoading(true);
    const res = await fetch("/api/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json();
    setLoading(false);

    if (data.ok) {
      setSuccess(true);
      setTimeout(() => router.push("/"), 2500);
    } else {
      setError(data.error || "Something went wrong.");
    }
  }

  return (
    <div
      style={{
        height: isMobile ? "calc(100vh - 56px)" : "calc(100vh - 70px)",
        background: "#030712",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          background: "#0c0d11",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 16,
          padding: isMobile ? "28px 20px" : "40px 32px",
          width: "100%",
          maxWidth: 400,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#fff" }}>
          Reset Password
        </h1>

        {success ? (
          <div style={{ color: "#4ade80", fontSize: 15, textAlign: "center", paddingTop: 8 }}>
            Password updated! Redirecting...
          </div>
        ) : (
          <>
            <input
              type="password"
              placeholder="New password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              style={{
                height: 42,
                borderRadius: 8,
                padding: "0 12px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "#0c0d11",
                color: "#fff",
                fontSize: 16,
                outline: "none",
              }}
            />
            <input
              type="password"
              placeholder="Confirm new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              style={{
                height: 42,
                borderRadius: 8,
                padding: "0 12px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "#0c0d11",
                color: "#fff",
                fontSize: 16,
                outline: "none",
              }}
            />
            {error && (
              <div style={{ color: "#ff6565", fontSize: 13, textAlign: "center" }}>{error}</div>
            )}
            <button
              onClick={handleSubmit}
              disabled={loading}
              style={{
                height: 42,
                borderRadius: 8,
                border: "none",
                background: "#e63946",
                color: "#fff",
                fontSize: 15,
                fontWeight: 600,
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? "Saving..." : "Change Password"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
