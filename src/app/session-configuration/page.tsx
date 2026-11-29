"use client";

import Link from "next/link";

const configurationOptions = [
  { title: "Breakout Rooms", action: "Edit", description: "Manage student breakout groups." },
  { title: "Timer", action: "Set", description: "Set the time limit for the activity." },
  { title: "Prompt Assignment", action: "Set", description: "Configure story prompts." },
  { title: "Assign Roles", action: "Edit", description: "Assign storytelling roles to students." },
  { title: "Word Limit", action: "Set", description: "Set the maximum number of words." },
  { title: "Presentation Mode", action: "Disabled", description: "Configure story presentation." },
];

export default function SessionConfigurationPage() {
  return (
    /* Storybook royal blue gradient matching the cover and interior routes */
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] p-4 sm:p-6">
      {/* Antique gold outer frame replacing harsh white border */}
      <div className="w-full max-w-4xl rounded-xl border-2 border-[#c6ae74]/80 bg-[#102644]/55 p-6 shadow-2xl sm:p-8">
        <div className="mb-8">
          <Link
            href="/supabase-lobbies"
            className="mb-6 inline-flex items-center rounded-lg border border-[#c6ae74] bg-[#f6f0e3] px-3.5 py-2 text-sm font-semibold text-[#17243d] shadow-sm transition hover:bg-[#fffcf7]"
          >
            ← Back to Lobby
          </Link>

          <h1
            className="mb-2 text-center text-3xl font-semibold tracking-wide text-[#f2ead9] sm:text-4xl"
            style={{ fontFamily: "var(--font-story)" }}
          >
            Session Configuration
          </h1>

          <p className="text-center text-sm text-[#d9e0e9] sm:text-base">
            Configure your storytelling activity before starting the session.
          </p>
        </div>

        {/* High-contrast warm parchment cards for each configuration row */}
        <div className="space-y-3.5">
          {configurationOptions.map((option) => (
            <div
              key={option.title}
              className="flex flex-col gap-4 rounded-xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-5 text-[#17243d] shadow-md sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <h2
                  className="text-xl font-bold text-[#17243d]"
                  style={{ fontFamily: "var(--font-story)" }}
                >
                  {option.title}
                </h2>
                <p className="mt-1 text-sm text-[#42526b]">
                  {option.description}
                </p>
              </div>

              {option.title === "Timer" ? (
                <Link
                  href="/timer"
                  className="rounded-lg border border-[#153457] bg-[#1f4b80] px-8 py-2.5 text-center text-sm font-semibold text-[#fffcf7] shadow-sm transition hover:bg-[#153457]"
                >
                  Set
                </Link>
              ) : (
                /* Distinct muted parchment state so disabled options are clearly readable */
                <button
                  type="button"
                  disabled
                  className="cursor-not-allowed rounded-lg border border-[#b9a98b] bg-[#e5dfd3] px-8 py-2.5 text-sm font-semibold text-[#55637a]"
                >
                  {option.action}
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Disabled primary CTA styled consistently with other disabled actions */}
        <div className="mt-8 text-center">
          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-xl border border-[#94a3b8] bg-[#cbd5e1] px-12 py-3.5 text-base font-bold text-[#475569] shadow-sm"
          >
            Start Session
          </button>
        </div>
      </div>
    </main>
  );
}