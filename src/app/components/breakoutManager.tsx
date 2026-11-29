"use client";

import { BreakoutRoom, Lobby } from "@/lib/breakoutRooms";
import { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "../supabase-lobbies/supabase-client";

export default function BreakoutManager({ lobby }: { lobby: Lobby }) {
  const [rooms, setRooms] = useState<BreakoutRoom[]>([]);
  const [roomCount, setRoomCount] = useState(2);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const url = `/api/supabase/lobbies/${encodeURIComponent(
    lobby.lobbyId
  )}/breakout-rooms`;

  async function getAccessToken() {
    if (!supabase) {
      throw new Error("Supabase is not configured.");
    }

    const { data, error } = await supabase.auth.getSession();

    if (error) {
      throw error;
    }

    const token = data.session?.access_token;

    if (!token) {
      throw new Error("You must be signed in as a teacher.");
    }

    return token;
  }

  // Load any rooms that have already been saved.
  useEffect(() => {
    let cancelled = false;

    async function loadRooms() {
      try {
        setLoading(true);
        setError(null);

        const token = await getAccessToken();

        const res = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await res.json();

        if (!res.ok || data.success === false) {
          throw new Error(
            data.error ?? "Rooms failed to load."
          );
        }

        const list: BreakoutRoom[] = Array.isArray(data.rooms)
          ? data.rooms.map((room: BreakoutRoom) => ({
              roomId: String(room.roomId ?? ""),
              roomName: String(room.roomName ?? "Room"),
              studentIds: Array.isArray(room.studentIds)
                ? room.studentIds
                : [],
            }))
          : [];

        if (!cancelled) {
          setRooms(list);
        }
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error
              ? e.message
              : "Rooms failed to load."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadRooms();

    return () => {
      cancelled = true;
    };
  }, [url]);

  // Stores the teacher's selections before they are saved.
  const updateRooms = (next: BreakoutRoom[]) => {
    setRooms(next);
    setDirty(true);
  };

  // Save the final room assignments to Supabase.
  const submitRooms = async () => {
    setSaving(true);
    setError(null);

    try {
      const token = await getAccessToken();

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rooms,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || data.success === false) {
        throw new Error(
          data.error ?? "Failed to save breakout rooms."
        );
      }

      setDirty(false);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Failed to save breakout rooms."
      );
    } finally {
      setSaving(false);
    }
  };

  const assignedIds = new Set(
    rooms.flatMap((room) => room.studentIds)
  );

  const unassigned = lobby.students.filter(
    (student) => !assignedIds.has(student.id)
  );

  // Add another room.
  const addRoom = () => {
    const usedNumbers = rooms.map((room) => {
      const match = /^Room (\d+)$/.exec(room.roomName);
      return match ? Number(match[1]) : 0;
    });

    const nextNumber = Math.max(0, ...usedNumbers) + 1;

    updateRooms([
      ...rooms,
      {
        roomId: crypto.randomUUID(),
        roomName: `Room ${nextNumber}`,
        studentIds: [],
      },
    ]);
  };

  // Create the initial rooms.
  const createRooms = () =>
    updateRooms(
      Array.from({ length: roomCount }, (_, i) => ({
        roomId: crypto.randomUUID(),
        roomName: `Room ${i + 1}`,
        studentIds: [],
      }))
    );

  // Delete a room.
  const removeRoom = (roomId: string) =>
    updateRooms(
      rooms.filter((room) => room.roomId !== roomId)
    );

  // Move a student between rooms or remove them.
  const moveStudent = (
    studentId: string,
    roomId: string | null
  ) =>
    updateRooms(
      rooms.map((room) => {
        const without = room.studentIds.filter(
          (id) => id !== studentId
        );

        return room.roomId === roomId
          ? {
              ...room,
              studentIds: [...without, studentId],
            }
          : {
              ...room,
              studentIds: without,
            };
      })
    );

  const nameOf = (id: string) =>
    lobby.students.find((student) => student.id === id)
      ?.name ?? id;

  const tooSmall = rooms.some(
    (room) => room.studentIds.length < 2
  );

  // Randomly assign students into balanced rooms with valid UUID roomIds.
  const handleRandomlyAssignStudents = async () => {
    try {
      setSaving(true);
      setError(null);

      const token = await getAccessToken();

      // If rooms already exist, use the current number of rooms.
      // Otherwise use the number selected by the teacher.
      const count = rooms.length > 0 ? rooms.length : roomCount;

      const randomUrl = `/api/supabase/lobbies/${encodeURIComponent(
        lobby.lobbyId
      )}/breakout-rooms/random`;

      const res = await fetch(randomUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          roomCount: count,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || data.success === false) {
        throw new Error(
          data.error ?? "Failed to randomly assign students."
        );
      }

      const nextRooms: BreakoutRoom[] = Array.isArray(data.rooms)
        ? data.rooms.map((room: BreakoutRoom) => ({
            roomId: String(room.roomId ?? ""),
            roomName: String(room.roomName ?? "Room"),
            studentIds: Array.isArray(room.studentIds)
              ? room.studentIds
              : [],
          }))
        : [];

      updateRooms(nextRooms);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Failed to randomly assign students."
      );
    } finally {
      setSaving(false);
    }
  };

  // Keep loading text visible with light cream typography on the storybook backdrop
  if (loading) {
    return (
      <main className="flex min-h-[60vh] w-full items-center justify-center bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] p-6">
        <p className="text-base font-medium text-[#f2ead9]">Loading...</p>
      </main>
    );
  }

  return (
    /* Unified storybook royal blue gradient and antique gold outer frame */
    <main className="w-full bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] p-3 sm:p-6">
      <div className="mx-auto max-w-5xl rounded-lg border-2 border-[#c6ae74]/80 px-4 py-6 sm:px-8 sm:py-8">
        {/* Header row with parchment Return button and serif page title */}
        <header className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
          <Link
            className="inline-flex items-center rounded-lg border border-[#c6ae74] bg-[#f6f0e3] px-3.5 py-2 text-sm font-semibold text-[#17243d] shadow-sm transition hover:bg-[#fffcf7]"
            href="/"
          >
            {"←"} Return
          </Link>

          <h1
            className="text-center text-2xl font-semibold tracking-wide text-[#f2ead9] sm:text-3xl"
            style={{ fontFamily: "var(--font-story)" }}
          >
            Breakout Room Assignment
          </h1>

          {/* Empty spacer balances the 3-column header grid */}
          <div className="w-20" aria-hidden="true" />
        </header>

        {/* High-contrast feedback banners replacing low-contrast red/dark-blue text */}
        <div className="mx-auto mt-6 max-w-3xl space-y-3">
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#f87171] bg-[#fef2f2] px-4 py-3 text-center text-sm font-semibold text-[#991b1b] shadow-sm"
            >
              {error}
            </p>
          )}

          {saving && (
            <p
              role="status"
              className="rounded-lg border border-[#c6ae74]/60 bg-[#153457]/70 px-4 py-2.5 text-center text-sm font-medium text-[#f2ead9]"
            >
              Saving...
            </p>
          )}

          {tooSmall && rooms.length > 0 && (
            <p
              role="status"
              className="rounded-lg border border-[#eab308] bg-[#fefce8] px-4 py-2.5 text-center text-sm font-semibold text-[#854d0e]"
            >
              Each room needs at least 2 students before saving.
            </p>
          )}
        </div>

        {/* Room creation and randomization toolbar inside a warm parchment card */}
        <section className="mx-auto mt-6 max-w-3xl rounded-xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-5 text-[#17243d] shadow-xl sm:p-6">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {rooms.length === 0 && (
              <div className="flex items-center gap-2">
                <input
                  aria-label="Number of rooms"
                  className="w-20 rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-3 py-2 text-center text-sm font-semibold text-[#17243d] focus:border-[#1f4b80] focus:outline-none focus:ring-2 focus:ring-[#c6ae74]"
                  type="number"
                  min={1}
                  max={Math.max(
                    1,
                    Math.floor(lobby.students.length / 2)
                  )}
                  value={roomCount}
                  onChange={(e) => {
                    const maxRooms = Math.max(
                      1,
                      Math.floor(lobby.students.length / 2)
                    );

                    const next = Math.min(
                      maxRooms,
                      Math.max(
                        1,
                        Number(e.target.value) || 1
                      )
                    );

                    setRoomCount(next);
                  }}
                />
                <button
                  type="button"
                  className="rounded-lg border border-[#153457] bg-[#1f4b80] px-4 py-2 text-sm font-semibold text-[#fffcf7] shadow-sm transition hover:bg-[#153457] disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={createRooms}
                  disabled={saving}
                >
                  Create Rooms
                </button>
              </div>
            )}

            <button
              type="button"
              className="rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-4 py-2 text-sm font-semibold text-[#17243d] shadow-sm transition hover:border-[#1f4b80] hover:bg-[#efe6d4] disabled:cursor-not-allowed disabled:opacity-50"
              onClick={addRoom}
              disabled={saving}
            >
              Add Room
            </button>

            <button
              type="button"
              className="rounded-lg border border-[#4c3a75] bg-[#5b468a] px-4 py-2 text-sm font-semibold text-[#fffcf7] shadow-sm transition hover:bg-[#483670] disabled:cursor-not-allowed disabled:opacity-50"
              onClick={handleRandomlyAssignStudents}
              disabled={saving}
            >
              Randomly Assigned Rooms
            </button>
          </div>
        </section>

        {/* Unassigned students card */}
        <section className="mx-auto mt-6 max-w-3xl rounded-xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-5 text-[#17243d] shadow-xl sm:p-6">
          <h3
            className="border-b border-[#d6be86] pb-3 text-lg font-bold text-[#17243d]"
            style={{ fontFamily: "var(--font-story)" }}
          >
            Unassigned Students
          </h3>

          {unassigned.length === 0 ? (
            <p className="mt-4 text-center text-sm font-medium text-[#42526b]">
              All students are assigned to a group.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#d6be86]/60">
              {unassigned.map((student) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm font-semibold text-[#17243d]"
                  key={student.id}
                >
                  <span>{student.name}</span>
                  <select
                    className="rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] px-3 py-1.5 text-sm font-medium text-[#17243d] focus:border-[#1f4b80] focus:outline-none focus:ring-2 focus:ring-[#c6ae74] disabled:cursor-not-allowed disabled:bg-[#e5dfd3] disabled:text-[#55637a]"
                    value=""
                    onChange={(e) =>
                      e.target.value &&
                      moveStudent(
                        student.id,
                        e.target.value
                      )
                    }
                    disabled={
                      rooms.length === 0 || saving
                    }
                  >
                    <option value="">
                      {rooms.length === 0
                        ? "Create a room first"
                        : "Assign to..."}
                    </option>

                    {rooms.map((room) => (
                      <option
                        key={room.roomId}
                        value={room.roomId}
                      >
                        {room.roomName}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Created breakout room cards in a responsive two-column grid */}
        {rooms.length > 0 && (
          <section className="mx-auto mt-6 grid max-w-3xl gap-4 sm:grid-cols-2">
            {rooms.map((room) => (
              <div
                key={room.roomId}
                className="rounded-xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-5 text-[#17243d] shadow-lg"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#d6be86] pb-3">
                  <h3
                    className="text-lg font-bold text-[#17243d]"
                    style={{ fontFamily: "var(--font-story)" }}
                  >
                    {room.roomName}
                  </h3>
                  <button
                    type="button"
                    className="rounded-md border border-[#dc2626] bg-[#fffcf7] px-2.5 py-1 text-xs font-semibold text-[#b91c1c] transition hover:bg-[#fef2f2]"
                    onClick={() =>
                      removeRoom(room.roomId)
                    }
                  >
                    Delete Room
                  </button>
                </div>

                {room.studentIds.length === 0 ? (
                  <p className="mt-4 text-sm text-[#42526b]">
                    No students yet...
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#d6be86]/60">
                    {room.studentIds.map((id) => (
                      <li
                        key={id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm font-medium text-[#17243d]"
                      >
                        <span>{nameOf(id)}</span>
                        <div className="flex items-center gap-2">
                          {/* Styled select ensures dark text is readable inside room cards */}
                          <select
                            className="rounded-md border border-[#9b8a6b] bg-[#fffcf7] px-2 py-1 text-xs font-medium text-[#17243d] focus:border-[#1f4b80] focus:outline-none"
                            value={room.roomId}
                            onChange={(e) =>
                              moveStudent(
                                id,
                                e.target.value
                              )
                            }
                            disabled={saving}
                          >
                            {rooms.map((targetRoom) => (
                              <option
                                key={targetRoom.roomId}
                                value={targetRoom.roomId}
                              >
                                {targetRoom.roomName}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="rounded-md border border-[#f87171] bg-[#fef2f2] px-2 py-1 text-xs font-semibold text-[#991b1b] transition hover:bg-[#fee2e2]"
                            onClick={() =>
                              moveStudent(id, null)
                            }
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        )}

        {/* Primary save CTA with clear disabled vs. active contrast */}
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            className="rounded-xl border border-[#165545] bg-[#1f6f5b] px-7 py-3 text-base font-bold text-white shadow-md transition hover:bg-[#175747] disabled:cursor-not-allowed disabled:border-[#94a3b8] disabled:bg-[#cbd5e1] disabled:text-[#475569]"
            onClick={submitRooms}
            disabled={
              saving || !dirty || tooSmall
            }
          >
            Save Breakout Rooms
          </button>
        </div>
      </div>
    </main>
  );
}