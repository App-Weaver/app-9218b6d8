"use client";

import React from "react";

const SNOWFLAKES = [
  { left: "4%", size: 8, dur: "11s", delay: "-1s" },
  { left: "12%", size: 5, dur: "14s", delay: "-4s" },
  { left: "21%", size: 7, dur: "12s", delay: "-7s" },
  { left: "30%", size: 4, dur: "16s", delay: "-2s" },
  { left: "39%", size: 9, dur: "10s", delay: "-5s" },
  { left: "49%", size: 6, dur: "13s", delay: "-9s" },
  { left: "58%", size: 8, dur: "11.5s", delay: "-3s" },
  { left: "67%", size: 5, dur: "15s", delay: "-6s" },
  { left: "76%", size: 7, dur: "12.5s", delay: "-8s" },
  { left: "85%", size: 6, dur: "13.5s", delay: "-1.5s" },
  { left: "93%", size: 9, dur: "10.5s", delay: "-5.5s" },
];

export function SnowfallBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {SNOWFLAKES.map((flake, i) => (
        <span
          key={i}
          className="animate-snowfall absolute -top-4 rounded-full bg-[#FFFDF7]/70 blur-[0.5px]"
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            animationDuration: flake.dur,
            animationDelay: flake.delay,
          }}
        />
      ))}
    </div>
  );
}

const BULB_COLORS = [
  { fill: "#FACC15", glow: "rgba(250, 204, 21, 0.75)" },
  { fill: "#EF4444", glow: "rgba(239, 68, 68, 0.75)" },
  { fill: "#22C55E", glow: "rgba(34, 197, 94, 0.75)" },
  { fill: "#38BDF8", glow: "rgba(56, 189, 248, 0.75)" },
  { fill: "#F97316", glow: "rgba(249, 115, 22, 0.75)" },
];

export function FairyLightStrip({ count = 14 }: { count?: number }) {
  return (
    <div
      aria-hidden="true"
      className="relative flex w-full items-start justify-between overflow-hidden px-2 pt-1 pb-2"
    >
      {/* Draped wire */}
      <div className="pointer-events-none absolute inset-x-0 top-1.5 h-0.5 bg-[#051B14]/80" />
      {Array.from({ length: count }).map((_, i) => {
        const bulb = BULB_COLORS[i % BULB_COLORS.length];
        return (
          <div key={i} className="relative flex flex-col items-center">
            <span className="h-1.5 w-1.5 rounded-t-sm bg-[#1E293B]" />
            <span
              className="animate-twinkle h-3 w-2.5 rounded-full"
              style={{
                backgroundColor: bulb.fill,
                boxShadow: `0 0 10px 2px ${bulb.glow}`,
                animationDelay: `${(i % 5) * 0.35}s`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

export function HollyAccent({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M24 26C16 26 9 20 8 11c7 2 14 5 16 15z"
        fill="#15803D"
        stroke="#0D3B2E"
        strokeWidth="1.5"
      />
      <path
        d="M24 26c8 0 15-6 16-15-7 2-14 5-16 15z"
        fill="#16A34A"
        stroke="#0D3B2E"
        strokeWidth="1.5"
      />
      <path
        d="M24 26c-3 8-1 15 0 18 1-3 3-10 0-18z"
        fill="#15803D"
        opacity="0.3"
      />
      <circle cx="24" cy="26" r="4.2" fill="#DC2626" />
      <circle cx="19.5" cy="29.5" r="3.8" fill="#B91C1C" />
      <circle cx="28.5" cy="29.5" r="3.8" fill="#EF4444" />
      <circle cx="23" cy="24.5" r="1.1" fill="#FCA5A5" />
    </svg>
  );
}

export interface FloatingHeart {
  id: number;
  leftPct: number;
  size: number;
}

export function FloatingHeartsOverlay({ hearts }: { hearts: FloatingHeart[] }) {
  if (hearts.length === 0) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 h-64 overflow-hidden"
    >
      {hearts.map((h) => (
        <span
          key={h.id}
          className="animate-float-heart absolute bottom-0 select-none drop-shadow-[0_4px_8px_rgba(220,38,38,0.45)]"
          style={{
            left: `${h.leftPct}%`,
            fontSize: `${h.size}px`,
          }}
        >
          ❤️
        </span>
      ))}
    </div>
  );
}
