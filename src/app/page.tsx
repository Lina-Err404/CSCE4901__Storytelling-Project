"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthScreen } from "./auth-screen";
import {
  supabase,
  supabaseConfigurationMissing,
} from "./supabase-lobbies/supabase-client.ts";
import { StudentLobby } from "./student-lobby";
import StartingPrompt from "@/components/StartingPrompt";

type Student = { studentId: string; displayName: string };
type SchoolClass = { classId: string; name: string };
type Lobby = {
  lobbyId: string;
  joinCode: string;
  status: "open" | "locked";
};

async function resolveRole(user: User): Promise<"teacher" | "student" | null> {
  const metaRole = user.app_metadata?.role || user.user_metadata?.role;
  if (metaRole === "teacher" || metaRole === "student") {
    return metaRole;
  }
  if (supabase) {
    const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
    if (data?.role === "teacher" || data?.role === "student") {
      return data.role;
    }
  }
  return null;
}

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const { data } = supabase
      ? await supabase.auth.getSession()
      : { data: { session: null } };
  const session = data.session;

  const isDevBypass =
      process.env.NODE_ENV !== "production" &&
      (process.env.NEXT_PUBLIC_ALLOW_DEV_MODE === "true" ||
          process.env.ALLOW_DEV_MODE === "true");

  if (!session) {
    if (isDevBypass) {
      headers.set("x-teacher-id", "local-dev-teacher");
    } else {
      throw new Error("Sign in is required.");
    }
  } else {
    headers.set("Authorization", `Bearer ${session.access_token}`);
    if (isDevBypass) {
      headers.set("x-teacher-id", session.user.id);
    }
  }

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api${path}`, { ...options, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload as T;
}

export default function Home() {
  const router = useRouter();
  const devMode =
      process.env.NODE_ENV !== "production" &&
      (process.env.NEXT_PUBLIC_ALLOW_DEV_MODE === "true" ||
          process.env.ALLOW_DEV_MODE === "true");

  const [user, setUser] = useState<User | null>(() =>
      devMode ? ({ id: "local-dev-teacher" } as unknown as User) : null,
  );
  const [userRole, setUserRole] = useState<"teacher" | null>(() =>
      devMode ? "teacher" : null,
  );
  const [authReady, setAuthReady] = useState(
      devMode || !supabase || supabaseConfigurationMissing,
  );
  const [authError, setAuthError] = useState(() => {
    if (devMode) return "Local dev mode enabled. Opening the host lobby.";
    if (!supabase || supabaseConfigurationMissing) {
      return "Supabase auth is not configured for this app.";
    }
    return "";
  });

  const [activeTab, setActiveTab] = useState("Class Lobby");
  const [copied, setCopied] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [classId, setClassId] = useState("");
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [newClassName, setNewClassName] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [joinedIds, setJoinedIds] = useState<string[]>([]);
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isTeacher = userRole === "teacher";
  const lobbyCode = lobby?.joinCode || "------";
  const joinedCount = joinedIds.length;
  const started = lobby?.status === "locked";

  useEffect(() => {
    if (devMode || !supabase || supabaseConfigurationMissing) {
      return;
    }

    let current = true;

    async function handleSessionUser(nextUser: User | null) {
      if (!current) return;
      setUser(nextUser);
      if (!nextUser) {
        setUserRole(null);
        setStudents([]);
        setJoinedIds([]);
        setLobby(null);
        setAuthReady(true);
        return;
      }

      setAuthError("");
      try {
        const role = await resolveRole(nextUser);
        if (current) {
          setUserRole(role === "teacher" ? "teacher" : null);
        }
      } catch {
        if (current) {
          setAuthError("Could not verify your account role. Sign in again.");
        }
      } finally {
        if (current) setAuthReady(true);
      }
    }

    void supabase.auth.getSession().then(({ data }) => {
      void handleSessionUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void handleSessionUser(session?.user ?? null);
    });

    return () => {
      current = false;
      subscription.unsubscribe();
    };
  }, [devMode]);

  useEffect(() => {
    if (!user || !isTeacher) return;
    let cancelled = false;
    async function loadClasses() {
      setLoading(true);
      try {
        const result = await api<{ classes: SchoolClass[] }>("/classes");
        if (cancelled) return;
        setClasses(result.classes);
        const nextClassId = result.classes[0]?.classId || "";
        setClassId((previous) => {
          const resolved = result.classes.some((item) => item.classId === previous)
              ? previous
              : nextClassId;
          if (!resolved) {
            setStudents([]);
            setJoinedIds([]);
            setLobby(null);
          }
          return resolved;
        });
      } catch (reason) {
        if (!cancelled) {
          setError(
              reason instanceof Error
                  ? reason.message
                  : "Could not load your classes.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadClasses();
    return () => {
      cancelled = true;
    };
  }, [user, isTeacher]);

  useEffect(() => {
    if (!user || !isTeacher || !classId) {
      return;
    }
    let cancelled = false;
    async function loadClass() {
      setLoading(true);
      setError("");
      try {
        const [roster, lobbies] = await Promise.all([
          api<{ students: Student[] }>(`/classes/${classId}/roster`),
          api<{ lobbies: Lobby[] }>(
              `/lobbies?classId=${encodeURIComponent(classId)}`,
          ),
        ]);
        if (cancelled) return;
        setStudents(roster.students);
        const currentLobby = lobbies.lobbies[0] || null;
        setLobby(currentLobby);
        if (currentLobby) {
          const participation = await api<{ students: Student[] }>(
              `/lobbies/${currentLobby.lobbyId}/students`,
          );
          if (!cancelled) {
            setJoinedIds(
                participation.students.map((student) => student.studentId),
            );
          }
        } else {
          setJoinedIds([]);
        }
      } catch (reason) {
        if (!cancelled) {
          setError(
              reason instanceof Error ? reason.message : "Could not load the class.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadClass();
    return () => {
      cancelled = true;
    };
  }, [user, isTeacher, classId]);

  useEffect(() => {
    if (!lobby) return;
    const refreshParticipation = async () => {
      try {
        const result = await api<{ students: Student[] }>(
            `/lobbies/${lobby.lobbyId}/students`,
        );
        setJoinedIds(result.students.map((student) => student.studentId));
      } catch (reason) {
        setError(
            reason instanceof Error
                ? reason.message
                : "Could not refresh participation.",
        );
      }
    };
    const timer = window.setInterval(refreshParticipation, 5000);
    return () => window.clearInterval(timer);
  }, [lobby]);

  async function createLobby() {
    if (!classId || busy) return;
    setBusy(true);
    setError("");
    try {
      const created = await api<{ lobbyId: string; joinCode: string }>(
          "/lobbies",
          {
            method: "POST",
            body: JSON.stringify({ classId }),
          },
      );
      setLobby({ ...created, status: "open" });
      setJoinedIds([]);
    } catch (reason) {
      setError(
          reason instanceof Error ? reason.message : "Could not create a lobby.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function startSession() {
    if (!lobby || busy) return;
    setBusy(true);
    setError("");
    try {
      await api(`/lobbies/${lobby.lobbyId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "locked" }),
      });
      setLobby({ ...lobby, status: "locked" });
    } catch (reason) {
      setError(
          reason instanceof Error ? reason.message : "Could not start the session.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function importRoster(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || !classId) return;
    const body = new FormData();
    body.set("file", file);
    setBusy(true);
    setError("");
    try {
      const result = await api<{
        imported: number;
        rejected: { row: number; reason: string }[];
      }>(`/classes/${classId}/roster`, { method: "POST", body });
      const roster = await api<{ students: Student[] }>(
          `/classes/${classId}/roster`,
      );
      setStudents(roster.students);
      if (result.rejected.length) {
        setError(
            `Imported ${result.imported}; ${result.rejected.length} row(s) were rejected.`,
        );
      }
    } catch (reason) {
      setError(
          reason instanceof Error ? reason.message : "Could not import the roster.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function createClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newClassName.trim();
    if (!name || busy) return;
    setBusy(true);
    setError("");
    try {
      const created = await api<SchoolClass>("/classes", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setClasses((current) => [...current, created]);
      setClassId(created.classId);
      setNewClassName("");
    } catch (reason) {
      setError(
          reason instanceof Error ? reason.message : "Could not create the class.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function closeLobby() {
    if (!lobby || busy) return;
    setBusy(true);
    setError("");
    try {
      await api(`/lobbies/${lobby.lobbyId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "closed" }),
      });
      setLobby(null);
      setJoinedIds([]);
    } catch (reason) {
      setError(
          reason instanceof Error ? reason.message : "Could not close the lobby.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function kickStudent(studentId: string) {
    if (!lobby || busy) return;
    setBusy(true);
    setError("");
    try {
      await api(
          `/lobbies/${lobby.lobbyId}/students/${encodeURIComponent(studentId)}`,
          {
            method: "DELETE",
          },
      );
      setJoinedIds((current) => current.filter((id) => id !== studentId));
    } catch (reason) {
      setError(
          reason instanceof Error
              ? reason.message
              : "Could not remove the student.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    if (!lobby) return;
    try {
      await navigator.clipboard.writeText(lobbyCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleSignOut() {
    if (supabase) {
      void supabase.auth.signOut();
    }
    setUser(null);
    setUserRole(null);
    setStudents([]);
    setJoinedIds([]);
    setLobby(null);
  }

  const navItems = [
    { label: "Class Lobby", icon: "🏠" },
    { label: "Students", icon: "👥" },
    { label: "Story Sections", icon: "📖" },
    { label: "Moderation", icon: "🛡️" },
    { label: "Settings", icon: "⚙️" },
  ];

  // High-contrast loading screen on storybook blue
  if (!authReady) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] p-8 text-sm font-medium text-[#f2ead9]">
        Checking sign-in...
      </main>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={async (authedUser, role) => {
          const resolvedUser =
            (authedUser as unknown as { user?: User })?.user ??
            authedUser ??
            (await supabase?.auth.getSession())?.data.session?.user ??
            null;

          setUser(resolvedUser);
          if (role === "student") {
            router.push("/join");
            return;
          }
          setUserRole("teacher");
        }}
      />
    );
  }

  if (!isTeacher) {
    return (
      <>
        <StudentLobby user={user} />
        {authError && (
          <p
            role="alert"
            className="fixed bottom-4 left-4 rounded-lg border border-[#f87171] bg-[#fef2f2] p-3 text-sm font-semibold text-[#991b1b] shadow-md"
          >
            {authError}
          </p>
        )}
      </>
    );
  }

  return (
    /* Storybook royal blue workspace matching /supabase-lobbies */
    <main className="min-h-screen bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] text-[#17243d]">
      <div className="flex min-h-screen">
        {/* Parchment teacher sidebar framed with antique gold */}
        <aside className="hidden w-64 shrink-0 border-r-2 border-[#c6ae74] bg-[#f6f0e3] p-5 md:flex md:flex-col">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#c6ae74] bg-[#1f4b80] text-2xl text-[#f2ead9] shadow-sm">
              📚
            </div>
            <div>
              <p
                className="font-bold text-[#17243d]"
                style={{ fontFamily: "var(--font-story)" }}
              >
                Collab
              </p>
              <p className="text-sm text-[#42526b]">Storytelling</p>
            </div>
          </div>

          <p className="mb-3 mt-10 text-xs font-bold uppercase tracking-widest text-[#55637a]">
            Teacher workspace
          </p>

          <nav className="space-y-1.5">
            {navItems.map((item) => (
              <button
                key={item.label}
                onClick={() => setActiveTab(item.label)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                  activeTab === item.label
                    ? "border border-[#153457] bg-[#1f4b80] text-[#fffcf7] shadow-sm"
                    : "text-[#17243d] hover:bg-[#ebe1cd]"
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                {item.label}
                {item.label === "Class Lobby" && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-[#34d399]" />
                )}
              </button>
            ))}
          </nav>

          <div className="mt-auto rounded-2xl border border-[#c6ae74] bg-[#fffcf7] p-4 shadow-sm">
            <div className="text-xl">✨</div>
            <p
              className="mt-2 font-bold text-[#17243d]"
              style={{ fontFamily: "var(--font-story)" }}
            >
              A safe space to create
            </p>
            <p className="mt-1 text-sm leading-5 text-[#42526b]">
              Your class, your stories, your rules.
            </p>
          </div>

          <div className="mt-5 flex items-center gap-3 border-t border-[#d6be86] pt-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c6ae74] bg-[#1f4b80] font-bold text-[#f2ead9]">
              T
            </div>
            <div>
              <p className="text-sm font-semibold text-[#17243d]">Teacher account</p>
              <p className="text-xs text-[#42526b]">Host</p>
            </div>
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          {/* Warm parchment top bar with Supabase Lobby link */}
          <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#c6ae74] bg-[#f6f0e3] px-5 py-4 md:px-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#42526b]">
                Teacher workspace / {activeTab}
              </p>
              <h1
                className="mt-0.5 text-xl font-bold text-[#17243d] md:text-2xl"
                style={{ fontFamily: "var(--font-story)" }}
              >
                {activeTab}
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full border border-[#86efac] bg-[#f0fdf4] px-3 py-1.5 text-sm font-semibold text-[#166534]">
                Teacher
              </span>
              <Link
                href="/supabase-lobbies"
                className="rounded-lg border border-[#153457] bg-[#1f4b80] px-3.5 py-2 text-sm font-semibold text-[#fffcf7] shadow-sm transition hover:bg-[#153457]"
              >
                Supabase Lobby
              </Link>
              <button
                onClick={handleSignOut}
                className="rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-3.5 py-2 text-sm font-semibold text-[#17243d] transition hover:border-[#1f4b80] hover:bg-[#efe6d4]"
              >
                Sign out
              </button>
            </div>
          </header>

          <div className="mx-auto max-w-6xl space-y-6 p-5 md:p-8">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#f87171] bg-[#fef2f2] px-4 py-3 text-sm font-semibold text-[#991b1b] shadow-sm"
              >
                {error}
              </div>
            )}
            {loading && (
              <p role="status" className="text-sm font-medium text-[#f2ead9]">
                Connecting to your classroom...
              </p>
            )}
            {activeTab === "Story Sections" ? (
              <StartingPrompt />
            ) : activeTab !== "Class Lobby" ? (
              <div className="rounded-2xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-8 text-[#17243d] shadow-xl">
                <h2
                  className="text-2xl font-bold text-[#17243d]"
                  style={{ fontFamily: "var(--font-story)" }}
                >
                  {activeTab}
                </h2>
                <p className="mt-2 text-[#42526b]">
                  Switch back to Class Lobby to share the session code and
                  manage students.
                </p>
                <button
                  onClick={() => setActiveTab("Class Lobby")}
                  className="mt-5 rounded-xl border border-[#153457] bg-[#1f4b80] px-5 py-2.5 text-sm font-semibold text-[#fffcf7] transition hover:bg-[#153457]"
                >
                  Return to Class Lobby
                </button>
              </div>
            ) : (
              <>
                {/* Celestial royal blue hero banner replacing bright fuchsia gradient */}
                <div className="relative overflow-hidden rounded-2xl border-2 border-[#c6ae74] bg-gradient-to-r from-[#102644] via-[#1f4b80] to-[#153457] p-6 text-[#f2ead9] shadow-xl md:p-8">
                  <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div className="max-w-xl">
                      <span className="inline-flex items-center gap-2 rounded-full border border-[#c6ae74]/60 bg-[#153457]/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#f3d47d]">
                        Teacher Host View
                      </span>
                      <h2
                        className="mt-4 text-3xl font-bold tracking-tight text-[#fffcf7] md:text-4xl"
                        style={{ fontFamily: "var(--font-story)" }}
                      >
                        Host a Collaborative Story Session
                      </h2>
                      <p className="mt-2 text-[#d9e0e9]">
                        Share the class code and start when your students are in
                        the lobby.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:w-auto">
                      <div className="rounded-2xl border border-[#c6ae74]/50 bg-[#102644]/65 p-4 backdrop-blur">
                        <p className="text-xs uppercase tracking-wider text-[#d6be86]">
                          Joined
                        </p>
                        <p className="mt-1 text-2xl font-bold text-[#fffcf7]">
                          {joinedCount} / {students.length}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#c6ae74]/50 bg-[#102644]/65 p-4 backdrop-blur">
                        <p className="text-xs uppercase tracking-wider text-[#d6be86]">
                          Session
                        </p>
                        <p className="mt-1 text-2xl font-bold text-[#fffcf7]">
                          {started ? "Live" : lobby ? "Lobby" : "Idle"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Classroom selector and creation bar */}
                <div className="flex flex-col gap-3 rounded-2xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-4 shadow-lg sm:flex-row sm:items-center sm:justify-between">
                  <label className="flex items-center gap-3 text-sm font-semibold text-[#17243d]">
                    Classroom
                    <select
                      value={classId}
                      onChange={(event) => setClassId(event.target.value)}
                      className="rounded-xl border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-3 py-2 text-sm font-medium text-[#17243d] focus:border-[#1f4b80] focus:outline-none focus:ring-2 focus:ring-[#c6ae74]"
                    >
                      {!classes.length && (
                        <option value="">No classes yet</option>
                      )}
                      {classes.map((item) => (
                        <option key={item.classId} value={item.classId}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <form onSubmit={createClass} className="flex gap-2">
                    <input
                      value={newClassName}
                      onChange={(event) => setNewClassName(event.target.value)}
                      placeholder="New class name"
                      aria-label="New class name"
                      className="min-w-0 flex-1 rounded-xl border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-3 py-2 text-sm text-[#17243d] placeholder:text-[#64748b] focus:border-[#1f4b80] focus:outline-none focus:ring-2 focus:ring-[#c6ae74]"
                    />
                    <button
                      type="submit"
                      disabled={busy || !newClassName.trim()}
                      className="rounded-xl border border-[#153457] bg-[#1f4b80] px-4 py-2 text-sm font-semibold text-[#fffcf7] transition hover:bg-[#153457] disabled:cursor-not-allowed disabled:border-[#94a3b8] disabled:bg-[#cbd5e1] disabled:text-[#475569]"
                    >
                      Create class
                    </button>
                  </form>
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Lobby code & roster import card */}
                  <div className="space-y-6 lg:col-span-5">
                    <div className="rounded-2xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-6 shadow-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#1f4b80]">
                            Session Access
                          </p>
                          <h3
                            className="mt-1 text-lg font-bold text-[#17243d]"
                            style={{ fontFamily: "var(--font-story)" }}
                          >
                            Lobby Code
                          </h3>
                        </div>
                        <span className="rounded-full border border-[#c6ae74] bg-[#fffcf7] px-3 py-1 text-xs font-semibold text-[#17243d]">
                          {started
                            ? "Locked"
                            : lobby
                              ? "Active"
                              : "Not created"}
                        </span>
                      </div>

                      <div className="mt-5 rounded-2xl border-2 border-dashed border-[#c6ae74] bg-[#fffcf7] p-5 text-center">
                        <p className="text-xs font-semibold uppercase tracking-widest text-[#42526b]">
                          Students enter this code
                        </p>
                        <p className="mt-2 font-mono text-3xl font-extrabold tracking-widest text-[#1f4b80]">
                          {lobbyCode}
                        </p>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <button
                          onClick={copyCode}
                          disabled={!lobby}
                          className="rounded-xl border border-[#153457] bg-[#1f4b80] px-4 py-3 text-sm font-semibold text-[#fffcf7] transition hover:bg-[#153457] disabled:cursor-not-allowed disabled:border-[#94a3b8] disabled:bg-[#cbd5e1] disabled:text-[#475569]"
                        >
                          {copied ? "Copied!" : "Copy Code"}
                        </button>
                        <button
                          onClick={lobby ? closeLobby : createLobby}
                          disabled={busy || !classId}
                          className="rounded-xl border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-4 py-3 text-sm font-semibold text-[#17243d] transition hover:border-[#1f4b80] hover:bg-[#efe6d4] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {lobby ? "Close Lobby" : "Create Lobby"}
                        </button>
                      </div>

                      <div className="mt-5 rounded-xl border border-[#d6be86]/70 bg-[#fffcf7] p-4">
                        <p className="text-sm font-semibold text-[#17243d]">
                          Code-based access
                        </p>
                        <p className="mt-1 text-sm leading-5 text-[#42526b]">
                          Only students on your roster with a valid lobby code
                          can join this session.
                        </p>
                      </div>

                      <label className="mt-4 flex cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-[#9b8a6b] bg-[#fffcf7] px-4 py-3 text-sm font-semibold text-[#17243d] transition hover:border-[#1f4b80] hover:bg-[#efe6d4]">
                        Import Roster CSV
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          onChange={importRoster}
                          disabled={busy}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Classroom roster card */}
                  <div className="rounded-2xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-6 shadow-lg lg:col-span-7">
                    <div className="flex flex-col justify-between gap-3 border-b border-[#d6be86] pb-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#1f4b80]">
                          Classroom Roster
                        </p>
                        <h3
                          className="mt-1 text-lg font-bold text-[#17243d]"
                          style={{ fontFamily: "var(--font-story)" }}
                        >
                          Students in This Lobby
                        </h3>
                      </div>
                      <span className="rounded-xl border border-[#c6ae74] bg-[#fffcf7] px-3 py-1.5 text-xs font-semibold text-[#17243d]">
                        {joinedCount} joined ·{" "}
                        {Math.max(students.length - joinedCount, 0)} waiting
                      </span>
                    </div>

                    <div className="mt-4 flex gap-2 border-b border-[#d6be86] pb-4 text-xs sm:text-sm">
                      <span className="rounded-lg bg-[#1f4b80] px-3 py-2 font-semibold text-[#fffcf7]">
                        All students ({students.length})
                      </span>
                      <span className="rounded-lg px-3 py-2 font-medium text-[#42526b]">
                        Rostered ({students.length})
                      </span>
                    </div>

                    <div className="mt-2 divide-y divide-[#d6be86]/60">
                      {students
                        .slice(0, showAll ? students.length : 4)
                        .map((student) => (
                          <div
                            key={student.studentId}
                            className="flex items-center justify-between gap-3 py-4"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#c6ae74] bg-[#1f4b80] font-semibold text-[#f2ead9]">
                                {student.displayName
                                  .trim()
                                  .split(/\s+/)
                                  .slice(0, 2)
                                  .map((part) => part[0]?.toUpperCase())
                                  .join("")}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[#17243d]">
                                  {student.displayName}
                                </p>
                                <p className="text-sm text-[#42526b]">
                                  ID: {student.studentId}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                                joinedIds.includes(student.studentId)
                                  ? "border border-[#86efac] bg-[#f0fdf4] text-[#166534]"
                                  : "border border-[#cbd5e1] bg-[#fffcf7] text-[#42526b]"
                              }`}
                            >
                              {joinedIds.includes(student.studentId)
                                ? "Joined"
                                : "Not joined"}
                            </span>
                            {lobby && joinedIds.includes(student.studentId) && (
                              <button
                                onClick={() =>
                                  void kickStudent(student.studentId)
                                }
                                disabled={busy}
                                className="shrink-0 rounded-md border border-[#f87171] bg-[#fef2f2] px-2.5 py-1 text-xs font-semibold text-[#991b1b] transition hover:bg-[#fee2e2] disabled:opacity-50"
                                aria-label={`Remove ${student.displayName} from lobby`}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        ))}
                    </div>

                    {students.length > 4 && (
                      <button
                        onClick={() => setShowAll(!showAll)}
                        className="mt-3 w-full rounded-xl border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-4 py-3 text-sm font-semibold text-[#17243d] transition hover:border-[#1f4b80] hover:bg-[#efe6d4]"
                      >
                        {showAll ? "Show fewer students" : "View all students"}
                      </button>
                    )}

                    {!students.length && !loading && (
                      <p className="py-8 text-center text-sm text-[#42526b]">
                        No students on the roster yet. Import a CSV to add the
                        class list.
                      </p>
                    )}
                  </div>
                </div>

                {/* Session start card */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-6 shadow-lg sm:flex-row sm:items-center">
                  <div>
                    <h3
                      className="text-lg font-bold text-[#17243d]"
                      style={{ fontFamily: "var(--font-story)" }}
                    >
                      Ready to begin?
                    </h3>
                    <p className="mt-1 text-sm text-[#42526b]">
                      Start when your class is ready.
                    </p>
                  </div>
                  <button
                    onClick={startSession}
                    disabled={started || busy || !lobby}
                    className="rounded-xl border border-[#165545] bg-[#1f6f5b] px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-[#175747] disabled:cursor-not-allowed disabled:border-[#94a3b8] disabled:bg-[#cbd5e1] disabled:text-[#475569]"
                  >
                    {started
                      ? "Session started"
                      : lobby
                        ? "Start story session"
                        : "Create a lobby first"}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}