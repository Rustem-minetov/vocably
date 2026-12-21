import Link from "next/link";
import { TopNav } from "@/components/TopNav";
import { LoginForm } from "@/components/auth/LoginForm";
import { isGoogleAuthEnabled } from "@/lib/auth";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-6 py-16">
        <div className="mb-8 text-center">
          <h1 className="font-serif text-[36px] font-medium tracking-[-0.02em] text-text">
            Welcome back
          </h1>
          <p className="mt-2 text-[15px] text-text-muted">
            Sign in to continue your streak and saved word list.
          </p>
        </div>

        <LoginForm googleEnabled={isGoogleAuthEnabled} />

        <p className="mt-6 text-center text-[14px] text-text-muted">
          New to vocably?{" "}
          <Link
            href="/signup"
            className="font-medium text-text underline decoration-border-strong underline-offset-4 hover:decoration-text"
          >
            Create an account
          </Link>
        </p>
      </main>
    </div>
  );
}
