"use client";

import { FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";
import Spinner from "../components/Spinner";

/** Only same-site paths are allowed as the post-login destination. */
function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "/";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export default function SignInPage() {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const result = mode === "signIn"
      ? await authClient.signIn.email({ email, password })
      : await authClient.signUp.email({ name: name.trim(), email, password });
    if (result.error) {
      setError(result.error.message ?? "Something went wrong. Please try again.");
      setBusy(false);
      return;
    }
    // Full reload so every page starts fresh with this user's data.
    window.location.href = nextPath();
  }

  function switchMode(next: "signIn" | "signUp") {
    setMode(next);
    setError("");
  }

  return (
    <main className="authPage">
      <form className="authCard" onSubmit={submit}>
        <div className="authBrand">
          <span className="brandMark">ET</span>
          <div>
            <strong>Expense Tracker</strong>
            <small>Personal finance dashboard</small>
          </div>
        </div>

        <div className="authTabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "signIn"} className={mode === "signIn" ? "active" : ""} onClick={() => switchMode("signIn")}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === "signUp"} className={mode === "signUp" ? "active" : ""} onClick={() => switchMode("signUp")}>Create account</button>
        </div>

        {mode === "signUp" && (
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
          </label>
        )}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "signIn" ? "current-password" : "new-password"}
            minLength={8}
            required
          />
        </label>
        {mode === "signUp" && <small className="authHint">At least 8 characters.</small>}

        {error && <p className="authError" role="alert">{error}</p>}

        <button className="primary submit" type="submit" disabled={busy} aria-busy={busy}>
          {busy && <Spinner />}
          {busy ? "Please wait…" : mode === "signIn" ? "Sign in" : "Create account"}
        </button>
      </form>
    </main>
  );
}
