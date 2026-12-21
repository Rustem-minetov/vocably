"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { TopNav } from "@/components/TopNav";

function ResetFormInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not reset password.");
      } else {
        setDone(true);
        setTimeout(() => router.push("/login"), 1200);
      }
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="rounded-[12px] border border-border bg-surface-elevated p-7 text-center text-[14px] text-text-muted">
        Missing reset token.{" "}
        <Link href="/forgot-password" className="underline text-text">
          Request a new link
        </Link>
        .
      </div>
    );
  }

  return (
    <div className="rounded-[12px] border border-border bg-surface-elevated p-7">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-[13px] font-medium text-text-muted"
          >
            New password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="h-11 w-full rounded-[10px] border border-border bg-bg px-3.5 text-[15px] text-text placeholder:text-text-subtle focus:border-text focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-[8px] border border-incorrect-border bg-incorrect-bg px-3 py-2 text-[13px] text-incorrect">
            {error}
          </p>
        )}

        {done && (
          <p className="rounded-[8px] border border-correct-border bg-correct-bg px-3 py-2 text-[13px] text-correct">
            Password updated. Redirecting to log in…
          </p>
        )}

        <button
          type="submit"
          disabled={loading || done}
          className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[14px] font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Save new password</span>
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-6 py-16">
        <div className="mb-8 text-center">
          <h1 className="font-serif text-[34px] font-medium tracking-[-0.02em] text-text">
            Choose a new password
          </h1>
        </div>
        <Suspense fallback={null}>
          <ResetFormInner />
        </Suspense>
      </main>
    </div>
  );
}
