"use client";

import { getAvatarById } from "@/lib/avatars";
import type { PolaroidSlide } from "@/lib/game-types";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function composePolaroidPngBlob(
  slide: PolaroidSlide,
  rankLabel?: string,
): Promise<Blob> {
  const width = 760;
  const height = 980;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  // Festive pine backdrop behind polaroid
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#0D3B2E");
  bgGrad.addColorStop(1, "#092A20");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle snow dots in backdrop
  ctx.fillStyle = "rgba(255, 253, 247, 0.16)";
  for (let i = 0; i < 36; i++) {
    const sx = (i * 197) % width;
    const sy = (i * 263) % height;
    const sr = 2 + (i % 4);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vintage Polaroid card with shadow
  const cardX = 36;
  const cardY = 36;
  const cardW = width - 72;
  const cardH = height - 72;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 18);
  ctx.fillStyle = "#FFFDF7";
  ctx.fill();
  ctx.restore();

  // Subtle paper border
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 18);
  ctx.strokeStyle = "#E8DCC8";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Square 1:1 drawing frame
  const photoPad = 36;
  const photoX = cardX + photoPad;
  const photoY = cardY + photoPad;
  const photoSize = cardW - photoPad * 2;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(photoX, photoY, photoSize, photoSize);

  try {
    const img = await loadImage(slide.drawingDataUrl);
    ctx.drawImage(img, photoX, photoY, photoSize, photoSize);
  } catch {
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(photoX, photoY, photoSize, photoSize);
  }

  // Inner photo border
  ctx.strokeStyle = "#E2D9C8";
  ctx.lineWidth = 2;
  ctx.strokeRect(photoX, photoY, photoSize, photoSize);

  // Optional top-right award ribbon stamp
  if (rankLabel) {
    ctx.save();
    drawRoundedRect(ctx, photoX + photoSize - 210, photoY + 14, 196, 42, 21);
    ctx.fillStyle = "#B91C1C";
    ctx.fill();
    ctx.strokeStyle = "#FDE68A";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#FFFDF7";
    ctx.font = "700 18px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(rankLabel, photoX + photoSize - 112, photoY + 36);
    ctx.restore();
  }

  // Handwritten caption in Polaroid chin
  const chinTop = photoY + photoSize + 24;
  ctx.fillStyle = "#1E293B";
  ctx.font = "700 40px 'Caveat', 'Comic Sans MS', cursive, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const captionLines = wrapText(ctx, `"${slide.caption}"`, photoSize - 16, 2);
  captionLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, chinTop + idx * 44);
  });

  // Writer & Artist credit bar at bottom of chin
  const footerY = cardY + cardH - 64;
  const writerAvatar = slide.writerAvatarId ? getAvatarById(slide.writerAvatarId) : null;
  const artistAvatar = getAvatarById(slide.artistAvatarId);

  // Left: Writer
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.beginPath();
  ctx.arc(photoX + 22, footerY, 20, 0, Math.PI * 2);
  ctx.fillStyle = writerAvatar ? writerAvatar.bg : "#FEF3C7";
  ctx.fill();
  ctx.strokeStyle = writerAvatar ? writerAvatar.ring : "#EAB308";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = "20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(writerAvatar ? writerAvatar.emoji : "✨", photoX + 22, footerY + 1);

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748B";
  ctx.font = "700 13px sans-serif";
  ctx.fillText(slide.isOriginalPrompt ? "PROMPT" : "WRITTEN BY", photoX + 52, footerY - 10);
  ctx.fillStyle = "#0F172A";
  ctx.font = "700 19px sans-serif";
  ctx.fillText(slide.writerName.slice(0, 18), photoX + 52, footerY + 11);

  // Right: Artist
  const rightAnchor = photoX + photoSize;
  ctx.beginPath();
  ctx.arc(rightAnchor - 22, footerY, 20, 0, Math.PI * 2);
  ctx.fillStyle = artistAvatar.bg;
  ctx.fill();
  ctx.strokeStyle = artistAvatar.ring;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = "20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(artistAvatar.emoji, rightAnchor - 22, footerY + 1);

  ctx.textAlign = "right";
  ctx.fillStyle = "#64748B";
  ctx.font = "700 13px sans-serif";
  ctx.fillText("DRAWN BY", rightAnchor - 52, footerY - 10);
  ctx.fillStyle = "#0F172A";
  ctx.font = "700 19px sans-serif";
  ctx.fillText(slide.artistName.slice(0, 18), rightAnchor - 52, footerY + 11);

  // Heart count badge in bottom center if > 0
  if (slide.heartCount > 0) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#DC2626";
    ctx.font = "700 20px sans-serif";
    ctx.fillText(`❤️ ${slide.heartCount}`, width / 2, footerY);
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to render Polaroid PNG."));
    }, "image/png");
  });
}

export async function downloadPolaroidPng(
  slide: PolaroidSlide,
  rankLabel?: string,
): Promise<void> {
  const blob = await composePolaroidPngBlob(slide, rankLabel);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const safeName = slide.artistName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "polaroid";
  a.download = `tinsel-sketch-${safeName}-${slide.slideId.replace(":", "-")}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function canUseWebShareFiles(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  return true;
}

export async function sharePolaroidPng(
  slide: PolaroidSlide,
  rankLabel?: string,
): Promise<"shared" | "downloaded"> {
  const blob = await composePolaroidPngBlob(slide, rankLabel);
  const fileName = `tinsel-sketch-${slide.slideId.replace(":", "-")}.png`;
  const file = new File([blob], fileName, { type: "image/png" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    (!navigator.canShare || navigator.canShare({ files: [file] }))
  ) {
    try {
      await navigator.share({
        title: "Tinsel Sketch Polaroid",
        text: `"${slide.caption}" — drawn by ${slide.artistName}`,
        files: [file],
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "shared";
      }
    }
  }

  // Fallback to direct download
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return "downloaded";
}
