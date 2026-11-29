"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

export default function TimerPage() {
  const [minutes, setMinutes] = useState(30);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [timeUp, setTimeUp] = useState(false);

  useEffect(() => {
    if (!running || secondsLeft === null) return;

    if (secondsLeft <= 0) {
      setRunning(false);
      setTimeUp(true);
      return;
    }

    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => clearInterval(interval);
  }, [running, secondsLeft]);

  const startTimer = () => {
    if (minutes < 1 || minutes > 180) return;

    setTimeUp(false);
    setSecondsLeft(minutes * 60);
    setRunning(true);
  };

  const stopTimer = () => {
    setRunning(false);
    setSecondsLeft(null);
    setTimeUp(false);
  };

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    /* Storybook royal blue gradient matching the rest of the app */
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#153457] via-[#1f4b80] to-[#153457] p-4 sm:p-6">
      <div className="w-full max-w-xl">
        {/* Top-left return link to Session Configuration */}
        <div className="mb-4">
          <Link
            href="/session-configuration"
            className="inline-flex items-center rounded-lg border border-[#c6ae74] bg-[#f6f0e3] px-3.5 py-2 text-sm font-semibold text-[#17243d] shadow-sm transition hover:bg-[#fffcf7]"
          >
            ← Back to Configuration
          </Link>
        </div>

        {/* Centered warm parchment card with explicit dark navy ink */}
        <div className="rounded-xl border-2 border-[#c6ae74] bg-[#f6f0e3] p-8 text-center text-[#17243d] shadow-2xl sm:p-10">
          {timeUp ? (
            <>
              <h1
                className="mb-4 text-5xl font-bold text-[#991b1b] sm:text-6xl"
                style={{ fontFamily: "var(--font-story)" }}
              >
                TIME&apos;S UP!
              </h1>
              <p className="mb-8 text-lg text-[#42526b]">
                The activity time has ended.
              </p>

              <button
                type="button"
                onClick={stopTimer}
                className="rounded-xl border border-[#153457] bg-[#1f4b80] px-10 py-3.5 text-base font-semibold text-[#fffcf7] shadow-sm transition hover:bg-[#153457]"
              >
                Back
              </button>
            </>
          ) : (
            <>
              <h1
                className="mb-2 text-3xl font-bold text-[#17243d]"
                style={{ fontFamily: "var(--font-story)" }}
              >
                Set Timer
              </h1>

              <p className="mb-8 text-sm leading-relaxed text-[#42526b] sm:text-base">
                Set the total length of the activity.
                <br />
                It must be between 1 and 180 minutes.
              </p>

              {!running ? (
                <>
                  {/* Minutes input styled with clear border and dark readable text */}
                  <div className="mb-6 flex items-center justify-center gap-3">
                    <input
                      aria-label="Activity length in minutes"
                      type="number"
                      min="1"
                      max="180"
                      value={minutes}
                      onChange={(e) => {
                        const value = Number(e.target.value);
                        if (value >= 1 && value <= 180) setMinutes(value);
                      }}
                      className="w-28 rounded-lg border-[1.5px] border-[#9b8a6b] bg-[#fffcf7] p-3 text-center text-xl font-bold text-[#17243d] focus:border-[#1f4b80] focus:outline-none focus:ring-2 focus:ring-[#c6ae74]"
                    />
                    <span className="text-base font-semibold text-[#17243d]">
                      Minutes
                    </span>
                  </div>

                  {/* Quick-select presets with active highlight state */}
                  <div className="mb-8 flex justify-center gap-3">
                    {[1, 90, 180].map((preset) => (
                      <button
                        type="button"
                        key={preset}
                        onClick={() => setMinutes(preset)}
                        className={`rounded-lg border-[1.5px] px-7 py-3 text-base font-semibold shadow-sm transition ${
                          minutes === preset
                            ? "border-[#153457] bg-[#1f4b80] text-[#fffcf7]"
                            : "border-[#9b8a6b] bg-[#fffcf7] text-[#17243d] hover:border-[#1f4b80] hover:bg-[#efe6d4]"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  {/* Distinct forest green primary CTA */}
                  <button
                    type="button"
                    onClick={startTimer}
                    disabled={minutes < 1 || minutes > 180}
                    className="w-full max-w-xs rounded-xl border border-[#165545] bg-[#1f6f5b] px-10 py-3.5 text-base font-bold tracking-wider text-white shadow-md transition hover:bg-[#175747] disabled:cursor-not-allowed disabled:border-[#94a3b8] disabled:bg-[#cbd5e1] disabled:text-[#475569]"
                  >
                    START
                  </button>
                </>
              ) : (
                <>
                  {/* High-contrast monospace countdown display */}
                  <div className="my-8 rounded-2xl border-2 border-dashed border-[#c6ae74] bg-[#fffcf7] py-8">
                    <h2 className="font-mono text-6xl font-bold tracking-wider text-[#17243d] sm:text-7xl">
                      {formatTime(secondsLeft ?? 0)}
                    </h2>
                    <p className="mt-3 text-sm font-semibold uppercase tracking-widest text-[#42526b]">
                      Time remaining
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={stopTimer}
                    className="rounded-xl border border-[#dc2626] bg-[#fffcf7] px-8 py-3 text-base font-semibold text-[#b91c1c] shadow-sm transition hover:bg-[#fef2f2]"
                  >
                    Stop
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}