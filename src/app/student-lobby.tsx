"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { io, type Socket } from "socket.io-client";
import Image from "next/image";
import { Lexend } from "next/font/google";
import { supabase } from "./Login_Signup_Backend/supabase-client";
import styles from "./join/join.module.css";
import { useRouter } from "next/navigation";

const lexend = Lexend({ subsets: ["latin"], weight: ["600", "800"] });
const CODE_LENGTH = 6;

type JoinResponse = { token: string; lobbyId: string; displayName: string };

export function StudentLobby({ user }: { user: User }) {
  const router = useRouter();
  const [chars, setChars] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const code = chars.join("");
  const isComplete = code.length === CODE_LENGTH;

  const [joined, setJoined] = useState<JoinResponse | null>(null);
  const [connection, setConnection] = useState("Not connected");
  const [sessionStatus, setSessionStatus] = useState("open");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  async function handleSignOut() {
    socketRef.current?.disconnect();
    socketRef.current = null;
    if (supabase) await supabase.auth.signOut();
  }

  const clean = (value: string) => value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();

  const handleChange = (index: number, value: string) => {
    const cleaned = clean(value);
    const next =
        cleaned.length > 1 && cleaned[0] !== chars[index] ? cleaned[0] : cleaned.slice(-1);
    setChars((prev) => prev.map((c, i) => (i === index ? next : c)));
    if (next && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !chars[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      e.preventDefault();
      inputs.current[index + 1]?.focus();
    }
    if (e.key === "Enter" && isComplete) void joinLobby();
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = clean(e.clipboardData.getData("text")).slice(0, CODE_LENGTH);
    if (!pasted) return;
    setChars(Array.from({ length: CODE_LENGTH }, (_, i) => pasted[i] ?? ""));
    inputs.current[Math.min(pasted.length, CODE_LENGTH - 1)]?.focus();
  };

  async function joinLobby() {
    if (!isComplete || isLoading) return;
    setError("");
    setIsLoading(true);
    socketRef.current?.disconnect();
    setConnection("Connecting...");

    try {
      // Come back to this if not using Supabase Auth for student accounts
      const sessionData = supabase ? await supabase.auth.getSession() : null;
      const accessToken = sessionData?.data.session?.access_token;
      if (!accessToken) {
        throw new Error("Sign in to Supabase again.");
      }

      const response = await fetch("/api/lobbies/join", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code: code.trim().toUpperCase() }),
      });

      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not join this lobby.");

      const result = payload as JoinResponse;
      router.push(`/join-lobby/${code.trim().toUpperCase()}`);
      return;
      
      setJoined(result);

      const socket = io(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000", {
        auth: { token: result.token },
        transports: ["websocket"],
        reconnection: false,
      });
      socketRef.current = socket;

      socket.on("connect", () => setConnection("Connected"));
      socket.on("connect_error", () => {
        setConnection("Connection rejected");
        setError("Your seat was created, but the live connection failed. Rejoin to retry.");
      });
      socket.on("disconnect", () => setConnection("Disconnected"));
      socket.on("lobby:status", (event: { status: string }) => {
        setSessionStatus(event.status);
      });
    } catch (reason) {
      setConnection("Not connected");
      setError(reason instanceof Error ? reason.message : "Could not join this lobby.");
    } finally {
      setIsLoading(false);
    }
  }

  if (!joined) {
    return (
        <main className={`${styles.page} ${lexend.className}`}>
          <p className={styles.account}>Signed in as {user.email || "student"}</p>
          <button type="button" className={styles.signOut} onClick={() => void handleSignOut()}>
            Sign out
          </button>

          <Image src="/assets/Sun_Element.svg" alt="" width={72} height={72} />

          <div className={styles.codeRow}>
            {chars.map((char, i) => (
                <input
                    key={i}
                    ref={(el) => {
                      inputs.current[i] = el;
                    }}
                    className={styles.tile}
                    value={char}
                    onChange={(e) => handleChange(i, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(i, e)}
                    onPaste={handlePaste}
                    onFocus={(e) => e.target.select()}
                    maxLength={2}
                    autoComplete="off"
                    aria-label={`Lobby code character ${i + 1} of ${CODE_LENGTH}`}
                />
            ))}
          </div>

          <div className={styles.joinRow}>
            <Image className={styles.side} src="/assets/Moon_1.svg" alt="" width={62} height={47} />
            <button
                type="button"
                className={styles.joinButton}
                onClick={() => void joinLobby()}
                disabled={!isComplete || isLoading}
            >
              <span>{isLoading ? "Joining..." : "Join"}</span>
            </button>
            <Image className={styles.side} src="/assets/Moon_2.svg" alt="" width={69} height={47} />
          </div>

          {/* Higher-contrast error alert on the blue join screen */}
       {error && (
         <p
           role="alert"
           className="mt-3 rounded-lg border border-[#f87171] bg-[#fef2f2] px-4 py-2 text-sm font-semibold text-[#991b1b] shadow-sm"
         >
           {error}
         </p>
       )}
          <p className={styles.tagline}>Ready for your next story?</p>
          <Image src="/assets/Stars_Element.svg" alt="" width={90} height={34} />
        </main>
    );
  }

  return (
    /* Storybook blue backdrop matching the landing cover and auth screens */
    <main className="min-h-screen bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] px-5 py-10 text-[#f2ead9]">
      <div className="mx-auto max-w-xl">
        <header className="flex items-center justify-between border-b border-[#c6ae74]/50 pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#d6be86]">
              Collab Storytelling
            </p>
            <h1
              className="mt-1 text-3xl font-semibold text-[#f2ead9]"
              style={{ fontFamily: "var(--font-story)" }}
            >
              Student lobby
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="rounded-lg border border-[#c6ae74] bg-[#f6f0e3] px-3.5 py-2 text-sm font-semibold text-[#17243d] shadow-sm transition hover:bg-[#fffcf7]"
          >
            Sign out
          </button>
        </header>

        {/* Paper card with dark blue ink for WCAG AAA readability */}
        <section className="mt-8 rounded-xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-6 text-[#17243d] shadow-2xl sm:p-8">
          <p className="text-sm font-semibold text-[#17243d]">
            Signed in as {user.email || "student"}
          </p>
          <p className="mt-1.5 break-all font-mono text-xs text-[#42526b]">
            Student ID: {user.id}
          </p>

          <div className="mt-6 border-t border-[#d6be86] pt-5">
            <h2
              className="text-2xl font-bold text-[#17243d]"
              style={{ fontFamily: "var(--font-story)" }}
            >
              Welcome, {joined.displayName}
            </h2>
            <div className="mt-3 space-y-1 text-sm text-[#42526b]">
              <p>
                Session:{" "}
                <span className="font-semibold text-[#17243d]">{sessionStatus}</span>
              </p>
              <p>
                Live connection:{" "}
                <span className="font-semibold text-[#17243d]">{connection}</span>
              </p>
            </div>
            {error && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[#f87171] bg-[#fef2f2] px-3.5 py-2.5 text-sm font-medium text-[#991b1b]"
              >
                {error}
              </p>
            )}
            {sessionStatus === "locked" && (
              <p className="mt-4 rounded-lg border border-[#86efac] bg-[#f0fdf4] p-3 text-sm font-semibold text-[#166534]">
                The teacher has started the session.
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                socketRef.current?.disconnect();
                socketRef.current = null;
                setJoined(null);
                setChars(Array(CODE_LENGTH).fill(""));
                setConnection("Not connected");
                setSessionStatus("open");
                setError("");
              }}
              className="mt-5 rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-4 py-2 text-sm font-semibold text-[#17243d] transition hover:border-[#1f4b80] hover:bg-[#efe6d4]"
            >
              Leave lobby
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}