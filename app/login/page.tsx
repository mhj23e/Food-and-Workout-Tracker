import type { Metadata } from "next";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Sign In" };

const MESSAGES: Record<string, string> = {
  not_invited: "This app is private to two people, and that account isn’t on the list. Sign in with the email Mark added.",
  failed: "Sign-in didn’t finish. Try again.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <LoginForm initialError={error ? (MESSAGES[error] ?? MESSAGES.failed) : ""} />;
}
