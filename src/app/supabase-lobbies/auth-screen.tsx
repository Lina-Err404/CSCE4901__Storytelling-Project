"use client";

import { useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase-client";

export function SupabaseAuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (user: User) => void;
}) {
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || busy) return;

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");
    const displayName = String(formData.get("displayName") || "").trim();
    setBusy(true);
    setNotice("");

    try {
      if (creatingAccount) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName } },
        });
        if (error) throw error;
        if (data.session && data.user) onAuthenticated(data.user);
        else setNotice("Check your email to confirm the new student account, then sign in.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onAuthenticated(data.user);
      }
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : "Could not authenticate.");
    } finally {
      setBusy(false);
    }
  }

  // Fallback state with explicit dark text so it never inherits light cream from globals.css
  if (!supabase) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] px-4 py-12">
        <main className="w-full max-w-md rounded-xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-6 text-[#17243d] shadow-xl">
          <p
            role="alert"
            className="rounded-lg border border-[#f87171] bg-[#fef2f2] px-4 py-3 text-sm font-semibold text-[#991b1b]"
          >
            Supabase is not configured for this application.
          </p>
        </main>
      </div>
    );
  }

  return (
    /* Full-screen storybook blue backdrop matching the cover and interior routes */
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] px-4 py-12">
      {/* Explicit deep navy text prevents pale cream inheritance on the light parchment card */}
      <main className="w-full max-w-md rounded-xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-7 text-[#17243d] shadow-2xl sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-[#1f4b80]">
          R13 Supabase lobby
        </p>
        <h1
          className="mt-2 text-3xl font-bold text-[#17243d]"
          style={{ fontFamily: "var(--font-story)" }}
        >
          {creatingAccount ? "Create student account" : "Sign in"}
        </h1>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {creatingAccount && (
            <label className="block text-sm font-semibold text-[#17243d]">
              Display name
              <input
                name="displayName"
                required
                maxLength={50}
                className="mt-1.5 w-full rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-3.5 py-2.5 text-base font-normal text-[#17243d] placeholder:text-[#64748b] focus:border-[#1f4b80] focus:outline-none focus:ring-2 focus:ring-[#c6ae74]"
              />
            </label>
          )}

          <label className="block text-sm font-semibold text-[#17243d]">
            Email
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              className="mt-1.5 w-full rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-3.5 py-2.5 text-base font-normal text-[#17243d] placeholder:text-[#64748b] focus:border-[#1f4b80] focus:outline-none focus:ring-2 focus:ring-[#c6ae74]"
            />
          </label>

          <label className="block text-sm font-semibold text-[#17243d]">
            Password
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete={creatingAccount ? "new-password" : "current-password"}
              className="mt-1.5 w-full rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-3.5 py-2.5 text-base font-normal text-[#17243d] placeholder:text-[#64748b] focus:border-[#1f4b80] focus:outline-none focus:ring-2 focus:ring-[#c6ae74]"
            />
          </label>

          {/* High-contrast status banner for auth errors or email confirmation prompts */}
          {notice && (
            <p
              role="status"
              className="rounded-lg border border-[#f87171] bg-[#fef2f2] px-3.5 py-2.5 text-sm font-medium text-[#991b1b]"
            >
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg border border-[#153457] bg-[#1f4b80] px-4 py-3 text-base font-semibold text-[#fffcf7] shadow-sm transition hover:bg-[#153457] disabled:cursor-not-allowed disabled:border-[#94a3b8] disabled:bg-[#cbd5e1] disabled:text-[#475569]"
          >
            {busy ? "Please wait..." : creatingAccount ? "Create account" : "Sign in"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setCreatingAccount((current) => !current);
            setNotice("");
          }}
          className="mt-5 text-sm font-semibold text-[#1f4b80] underline decoration-[#c6ae74] underline-offset-4 transition hover:text-[#153457]"
        >
          {creatingAccount ? "Already have an account? Sign in" : "Create a student account"}
        </button>

        {/* Muted ink (#42526b) passes WCAG AA contrast on warm parchment */}
        <p className="mt-5 border-t border-[#d6be86]/70 pt-4 text-xs leading-relaxed text-[#42526b]">
          Teacher accounts must be provisioned with the teacher role in Supabase.
        </p>
      </main>
    </div>
  );
}