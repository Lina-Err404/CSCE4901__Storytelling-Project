import { mockLobbies } from "@/lib/mockLobbyData";
import BreakoutManager from "../components/breakoutManager";
import Link from "next/link";

export default function Page() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] pb-16">
      <BreakoutManager lobby={mockLobbies[0]} />

      {/* Storybook parchment-and-gold primary link replacing off-theme indigo button */}
      <div className="mt-6 flex justify-center">
        <Link
          href="/starting-prompts"
          className="rounded-lg border border-[#c6ae74] bg-[#f6f0e3] px-6 py-3 text-base font-semibold text-[#17243d] shadow-md transition hover:bg-[#fffcf7]"
          style={{ fontFamily: "var(--font-story)" }}
        >
          Next: Assign Starting Prompts →
        </Link>
      </div>
    </div>
  );
}