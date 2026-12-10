import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { JUDGE_ACCOUNT } from "@/config";

// Login for the hosted site (D-065). The judge account is shown and pre-filled so judges get in with one click.
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Voca</CardTitle>
          <CardDescription>This demo is password-protected so strangers can&apos;t use up our AI credits.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="font-semibold">Judges: use this test account</p>
            <p className="mt-2">
              Username: <code className="font-mono font-semibold">{JUDGE_ACCOUNT.username}</code>
            </p>
            <p>
              Password: <code className="font-mono font-semibold">{JUDGE_ACCOUNT.password}</code>
            </p>
            <p className="mt-2 text-amber-900/80">It&apos;s already filled in below. Just press Sign in.</p>
          </div>
          {/* Reading the URL waits for the request, so only the form does it (Cache Components). */}
          <Suspense fallback={<LoginForm />}>
            <LoginFormWithParams searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

async function LoginFormWithParams({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next, error } = await searchParams;
  return <LoginForm next={typeof next === "string" ? next : "/"} error={Boolean(error)} />;
}

function LoginForm({ next = "/", error = false }: { next?: string; error?: boolean }) {
  const input = "h-10 w-full rounded-lg border bg-background px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <form method="POST" action="/api/login" className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Username
        <input name="username" defaultValue={JUDGE_ACCOUNT.username} autoComplete="username" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Password
        <input name="password" type="password" defaultValue={JUDGE_ACCOUNT.password} autoComplete="current-password" className={input} />
      </label>
      {error && <p className="text-sm text-destructive">Wrong username or password.</p>}
      <Button type="submit" size="lg" className="mt-1 h-11 text-base">
        Sign in
      </Button>
    </form>
  );
}
