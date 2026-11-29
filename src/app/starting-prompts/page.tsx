import Link from "next/link";
import StartingPrompt from "@/components/StartingPrompt";

export default function StartingPromptsPage() {
  return (
    /* Storybook royal blue gradient matching the landing cover */
    <main className="min-h-screen bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] p-3 sm:p-6">
      {/* Antique gold outer frame replacing harsh white border */}
      <div className="min-h-[calc(100vh-3rem)] rounded-lg border-2 border-[#c6ae74]/80 px-4 py-6 sm:px-8">
        <header className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2">
          <Link
            href="/manually-assigned"
            aria-label="Back to Assign Groups"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#c6ae74] bg-[#f6f0e3] text-xl font-bold text-[#17243d] shadow-sm transition hover:bg-[#fffcf7]"
          >
            ←
          </Link>
          <div className="text-center">
            <h1
              className="text-2xl font-semibold tracking-wide text-[#f2ead9] sm:text-3xl"
              style={{ fontFamily: "var(--font-story)" }}
            >
              Assign Starting Prompts
            </h1>
            <p className="mt-1 text-sm text-[#d9e0e9]">
              Choose a story starter and how it is shared with your class.
            </p>
          </div>
        </header>

        <div className="mx-auto mt-8 max-w-lg">
          <StartingPrompt />
        </div>
      </div>
    </main>
  );
}