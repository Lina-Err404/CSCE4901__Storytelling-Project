"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { io, type Socket } from "socket.io-client";
import { supabase } from "./supabase-client";

type JoinResponse = { token: string; lobbyId: string; displayName: string };

export function StudentLobby({ user }: { user: User }) {
  const [code, setCode] = useState("");
  const [joined, setJoined] = useState<JoinResponse | null>(null);
  const [connection, setConnection] = useState("Not connected");
  const [sessionStatus, setSessionStatus] = useState("open");
  const [error, setError] = useState("");
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  async function joinLobby(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    socketRef.current?.disconnect();
    setConnection("Connecting...");

    try {
      if (!supabase) throw new Error("Supabase is not configured.");
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Sign in is required.");

      const response = await fetch("/api/supabase/lobbies/join", {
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
      setJoined(result);
      const socket = io(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"}/supabase`, {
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
    }
  }

  return (
    /* Storybook royal blue backdrop matching the landing cover and auth screens */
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
            onClick={() => void supabase?.auth.signOut()}
            className="rounded-lg border border-[#c6ae74] bg-[#f6f0e3] px-3.5 py-2 text-sm font-semibold text-[#17243d] shadow-sm transition hover:bg-[#fffcf7]"
          >
            Sign out
          </button>
        </header>

        {/* Warm parchment card with explicit deep navy ink for WCAG AAA readability */}
        <section className="mt-8 rounded-xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-6 text-[#17243d] shadow-2xl sm:p-8">
          <p className="text-sm font-semibold text-[#17243d]">
            Signed in as {user.email || "student"}
          </p>
          <p className="mt-1.5 break-all font-mono text-xs text-[#42526b]">
            Student ID: {user.id}
          </p>
          <p className="mt-1 text-xs text-[#42526b]">
            Enter the valid class code to join the live lobby.
          </p>

          {!joined ? (
            <form onSubmit={joinLobby} className="mt-6 space-y-4">
              <label className="block text-sm font-semibold text-[#17243d]">
                Lobby code
                <input
                  required
                  maxLength={6}
                  autoComplete="off"
                  placeholder="ABC123"
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  className="mt-1.5 w-full rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-4 py-3 font-mono text-lg font-bold uppercase tracking-widest text-[#17243d] placeholder:text-[#94a3b8] focus:border-[#1f4b80] focus:outline-none focus:ring-2 focus:ring-[#c6ae74]"
                />
              </label>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-[#f87171] bg-[#fef2f2] px-3.5 py-2.5 text-sm font-medium text-[#991b1b]"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full rounded-lg border border-[#153457] bg-[#1f4b80] px-4 py-3 text-base font-semibold text-[#fffcf7] shadow-sm transition hover:bg-[#153457]"
              >
                Join class lobby
              </button>
            </form>
          ) : (
            <div className="mt-6 border-t border-[#d6be86] pt-5">
              <h2
                className="text-2xl font-bold text-[#17243d]"
                style={{ fontFamily: "var(--font-story)" }}
              >
                Welcome, {joined.displayName}
              </h2>
              <div className="mt-3 space-y-1 text-sm text-[#42526b]">
                <p>
                  Session: <span className="font-semibold text-[#17243d]">{sessionStatus}</span>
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
                  setConnection("Not connected");
                  setSessionStatus("open");
                  setError("");
                }}
                className="mt-5 rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-4 py-2 text-sm font-semibold text-[#17243d] transition hover:border-[#1f4b80] hover:bg-[#efe6d4]"
              >
                Leave lobby
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}