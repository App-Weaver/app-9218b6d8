"use client";

import React, { useEffect, useState } from "react";
import { Download, Heart, Share2, Sparkles } from "lucide-react";
import { FestiveAvatarBadge } from "@/lib/avatars";
import type { PolaroidSlide } from "@/lib/game-types";
import {
  canUseWebShareFiles,
  downloadPolaroidPng,
  sharePolaroidPng,
} from "@/lib/polaroid-export";
import { playPolaroidFlipSound, playTapSound } from "@/lib/sound";

const DRAWING_REVEAL_DELAY_MS = 1600;

export interface AwardBadge {
  rank: 1 | 2 | 3;
  title: string;
  emoji: string;
  pillClass: string;
}

export const TOP_THREE_AWARDS: Record<1 | 2 | 3, AwardBadge> = {
  1: {
    rank: 1,
    title: "Golden Ornament",
    emoji: "🏆",
    pillClass:
      "bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-[#EAB308] text-[#451A03] border-[#FEF08A]",
  },
  2: {
    rank: 2,
    title: "Silver Bell",
    emoji: "🔔",
    pillClass:
      "bg-gradient-to-r from-[#CBD5E1] via-[#F8FAFC] to-[#94A3B8] text-[#0F172A] border-white",
  },
  3: {
    rank: 3,
    title: "Candy Cane",
    emoji: "🍬",
    pillClass:
      "bg-gradient-to-r from-[#DC2626] via-[#EF4444] to-[#B91C1C] text-[#FFFDF7] border-[#FECACA]",
  },
};

export function PolaroidCard({
  slide,
  award,
  onToggleHeart,
  heartPending = false,
  compact = false,
  stagedReveal = false,
}: {
  slide: PolaroidSlide;
  award?: AwardBadge;
  onToggleHeart?: (slideId: string) => void;
  heartPending?: boolean;
  compact?: boolean;
  /** When true (slideshow), shows description first then pops in the drawing. */
  stagedReveal?: boolean;
}) {
  const [exporting, setExporting] = useState<"download" | "share" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [heartPulse, setHeartPulse] = useState(false);
  const [drawingRevealed, setDrawingRevealed] = useState<boolean>(() => !stagedReveal);

  useEffect(() => {
    if (!stagedReveal || drawingRevealed) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = prefersReduced ? 400 : DRAWING_REVEAL_DELAY_MS;
    const timer = window.setTimeout(() => {
      setDrawingRevealed(true);
      playPolaroidFlipSound();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [stagedReveal, drawingRevealed]);

  const handleRevealNow = () => {
    if (drawingRevealed) return;
    setDrawingRevealed(true);
    playPolaroidFlipSound();
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const handleDownload = async () => {
    if (exporting) return;
    setExporting("download");
    playTapSound();
    try {
      await downloadPolaroidPng(
        slide,
        award ? `${award.emoji} ${award.title}` : undefined,
      );
      showToast("Saved PNG!");
    } catch {
      showToast("Could not save");
    } finally {
      setExporting(null);
    }
  };

  const handleShare = async () => {
    if (exporting) return;
    setExporting("share");
    playTapSound();
    try {
      const outcome = await sharePolaroidPng(
        slide,
        award ? `${award.emoji} ${award.title}` : undefined,
      );
      showToast(outcome === "shared" ? "Shared!" : "Saved PNG!");
    } catch {
      showToast("Could not share");
    } finally {
      setExporting(null);
    }
  };

  const handleHeartClick = () => {
    if (!onToggleHeart || heartPending) return;
    setHeartPulse(true);
    setTimeout(() => setHeartPulse(false), 360);
    onToggleHeart(slide.slideId);
  };

  const showShare = canUseWebShareFiles();

  return (
    <article className="animate-polaroid-enter cozy-paper relative w-full rounded-2xl border-2 border-[#E7D8BE] p-3.5 pb-4 text-slate-900 shadow-[0_18px_40px_rgba(0,0,0,0.45)] sm:p-4 sm:pb-5">
      {award && (
        <div className="mb-2.5 flex items-center justify-between">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-display text-xs font-bold shadow-sm ${award.pillClass}`}
          >
            <span>{award.emoji}</span>
            <span>
              #{award.rank} {award.title}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-extrabold text-[#B91C1C]">
            <Heart className="h-3.5 w-3.5 fill-[#DC2626] text-[#DC2626]" />
            {slide.heartCount}
          </span>
        </div>
      )}

      {/* Strictly 1:1 Square Photo Frame */}
      <div className="relative aspect-square w-full overflow-hidden rounded-lg border-2 border-[#E5DAC5] bg-white shadow-inner">
        {drawingRevealed ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.drawingDataUrl}
              alt={slide.caption}
              className={`h-full w-full object-contain ${
                stagedReveal ? "animate-drawing-pop" : ""
              }`}
            />
            {stagedReveal && (
              <div
                aria-hidden="true"
                className="animate-polaroid-flash pointer-events-none absolute inset-0 bg-[#FFFDF7]"
              />
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={handleRevealNow}
            className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#0D3B2E] to-[#092A20] p-6 text-center text-[#FFFDF7] transition-opacity active:opacity-90"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A]/40 bg-[#14533D]/90 px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#FDE68A] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              {slide.isOriginalPrompt ? "Original Prompt" : `${slide.writerName} wrote`}
            </span>

            <p className="animate-caption-enter font-hand text-4xl leading-snug font-bold text-[#FFFDF7] drop-shadow sm:text-5xl">
              &ldquo;{slide.caption}&rdquo;
            </p>

            <div className="mt-2 flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-extrabold text-[#FDE68A]">
              <FestiveAvatarBadge avatarId={slide.artistAvatarId} size="xs" />
              <span>Developing {slide.artistName}&apos;s drawing…</span>
            </div>

            <span className="text-[11px] font-bold text-white/55">
              Tap to pop it in now
            </span>
          </button>
        )}
      </div>

      {/* Polaroid Chin: Handwritten Caption */}
      <div className={`${compact ? "pt-3" : "pt-4"} px-1 text-center`}>
        <p
          className={`animate-caption-enter font-hand leading-tight font-bold text-slate-800 ${
            compact ? "text-2xl" : "text-3xl sm:text-4xl"
          }`}
        >
          &ldquo;{slide.caption}&rdquo;
        </p>
      </div>

      {/* Writer & Artist Credits */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E8DEC9] pt-3">
        <div className="flex min-w-0 items-center gap-2">
          {slide.writerAvatarId ? (
            <FestiveAvatarBadge avatarId={slide.writerAvatarId} size="sm" />
          ) : (
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309] ring-2 ring-[#EAB308]">
              <Sparkles className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0 text-left">
            <p className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
              {slide.isOriginalPrompt ? "Prompt" : "Described by"}
            </p>
            <p className="truncate text-xs font-extrabold text-slate-800 sm:text-sm">
              {slide.writerName}
            </p>
          </div>
        </div>

        <div
          className={`flex min-w-0 items-center gap-2 text-right transition-opacity duration-300 ${
            drawingRevealed ? "opacity-100" : "opacity-50"
          }`}
        >
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
              Drawn by
            </p>
            <p className="truncate text-xs font-extrabold text-slate-800 sm:text-sm">
              {slide.artistName}
            </p>
          </div>
          <FestiveAvatarBadge avatarId={slide.artistAvatarId} size="sm" />
        </div>
      </div>

      {/* Interactive Action Bar: Heart + Download + Share */}
      <div className="mt-3.5 flex items-center justify-between gap-2">
        {onToggleHeart ? (
          <button
            type="button"
            onClick={handleHeartClick}
            disabled={heartPending}
            className={`flex h-11 min-w-[96px] items-center justify-center gap-2 rounded-xl border-2 px-4 font-display text-sm font-bold transition-all active:scale-95 ${
              slide.likedByMe
                ? "border-[#DC2626] bg-[#DC2626] text-white shadow-[0_6px_16px_rgba(220,38,38,0.35)]"
                : "border-[#FECACA] bg-red-50 text-[#B91C1C] hover:bg-red-100"
            }`}
          >
            <Heart
              className={`h-5 w-5 transition-transform ${
                slide.likedByMe ? "fill-white text-white" : "text-[#DC2626]"
              } ${heartPulse ? "animate-heart-beat" : ""}`}
            />
            <span>{slide.heartCount}</span>
          </button>
        ) : (
          <span className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-red-50 px-3.5 text-sm font-extrabold text-[#B91C1C]">
            <Heart className="h-4 w-4 fill-[#DC2626] text-[#DC2626]" />
            {slide.heartCount} {slide.heartCount === 1 ? "Heart" : "Hearts"}
          </span>
        )}

        <div className="flex items-center gap-1.5">
          {toast && (
            <span className="rounded-full bg-[#0D3B2E] px-2.5 py-1 text-xs font-bold text-[#FDE68A]">
              {toast}
            </span>
          )}
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={exporting !== null}
            aria-label="Download Polaroid PNG"
            className="flex h-11 items-center gap-1.5 rounded-xl border border-[#D6C7AC] bg-[#FDF8EE] px-3 text-xs font-extrabold text-[#0D3B2E] transition-all hover:bg-[#F5EBD6] active:scale-95 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{exporting === "download" ? "Saving…" : "PNG"}</span>
          </button>
          {showShare && (
            <button
              type="button"
              onClick={() => void handleShare()}
              disabled={exporting !== null}
              aria-label="Share Polaroid"
              className="flex h-11 items-center gap-1.5 rounded-xl border border-[#0D3B2E] bg-[#0D3B2E] px-3 text-xs font-extrabold text-[#FFFDF7] transition-all hover:bg-[#14533D] active:scale-95 disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" />
              <span>{exporting === "share" ? "…" : "Share"}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
