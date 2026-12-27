import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { isNeonAuthConfigured } from "@/lib/auth/server";

function safeRedirect(value: string | string[] | undefined) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/";
}

export default async function AuthPage({ searchParams }: PageProps<"/auth">) {
  const params = await searchParams;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
      <div className="w-full max-w-sm text-slate-900">
        <AuthForm
          configured={isNeonAuthConfigured()}
          initialMode={params.mode === "sign-up" ? "sign-up" : "sign-in"}
          redirectTo={safeRedirect(params.redirect)}
        />
      </div>
      <Link
        href="/"
        className="text-sm font-bold text-[#FDE68A] underline-offset-4 hover:underline"
      >
        ← Back to Tinsel Sketch
      </Link>
    </main>
  );
}
