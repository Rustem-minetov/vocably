"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { TopNav } from "@/components/TopNav";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [devUrl, setDevUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setDevUrl("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
      } else {
        setMessage(data.message);
        if (data.devResetUrl) setDevUrl(data.devResetUrl);
      }
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-6 py-16">
        <div className="mb-8 text-center">
          <h1 className="font-serif text-[34px] font-medium tracking-[-0.02em] text-text">
            Reset password
          </h1>
          <p className="mt-2 text-[15px] text-text-muted">
            Enter your account email and we’ll send a reset link.
          </p>
        </div>

        <div className="rounded-[12px] border border-border bg-surface-elevated p-7">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-[13px] font-medium text-text-muted"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-[10px] border border-border bg-bg px-3.5 text-[15px] text-text placeholder:text-text-subtle focus:border-text focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-[8px] border border-incorrect-border bg-incorrect-bg px-3 py-2 text-[13px] text-incorrect">
                {error}
              </p>
            )}

            {message && (
              <div className="rounded-[8px] border border-correct-border bg-correct-bg px-3 py-2.5 text-[13px] text-correct">
                <p>{message}</p>
                {devUrl && (
                  <p className="mt-2 break-all text-[12px]">
                    Dev link:{" "}
                    <Link href={devUrl} className="underline">
                      Reset password now
                    </Link>
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[14px] font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Send reset link</span>
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[14px] text-text-muted">
          <Link
            href="/login"
            className="underline decoration-border-strong underline-offset-4 hover:text-text"
          >
            Back to log in
          </Link>
        </p>
      </main>
    </div>
  );
}
