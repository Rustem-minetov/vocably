import Link from "next/link";
import { TopNav } from "@/components/TopNav";
import { SignupForm } from "@/components/auth/SignupForm";
import { isGoogleAuthEnabled } from "@/lib/auth";

export default function SignupPage() {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-6 py-16">
        <div className="mb-8 text-center">
          <h1 className="font-serif text-[36px] font-medium tracking-[-0.02em] text-text">
            Start with 210 words
          </h1>
          <p className="mt-2 text-[15px] text-text-muted">
            Create an account to save your progress, streaks, and custom lists.
          </p>
        </div>

        <SignupForm googleEnabled={isGoogleAuthEnabled} />

        <p className="mt-6 text-center text-[14px] text-text-muted">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-text underline decoration-border-strong underline-offset-4 hover:decoration-text"
          >
            Log in
          </Link>
        </p>
      </main>
    </div>
  );
}
