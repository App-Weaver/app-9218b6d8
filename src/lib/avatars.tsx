import React from "react";

export interface FestiveAvatar {
  id: string;
  name: string;
  bg: string;
  ring: string;
  emoji: string;
}

export const FESTIVE_AVATARS: readonly FestiveAvatar[] = [
  { id: "santa", name: "Santa", bg: "#FEE2E2", ring: "#DC2626", emoji: "🎅" },
  { id: "elf", name: "Elf", bg: "#DCFCE7", ring: "#15803D", emoji: "🧝" },
  { id: "reindeer", name: "Reindeer", bg: "#FEF3C7", ring: "#B45309", emoji: "🦌" },
  { id: "snowman", name: "Snowman", bg: "#E0F2FE", ring: "#0284C7", emoji: "⛄" },
  { id: "gingerbread", name: "Gingerbread", bg: "#FFEDD5", ring: "#C2410C", emoji: "🍪" },
  { id: "penguin", name: "Penguin", bg: "#DBEAFE", ring: "#1D4ED8", emoji: "🐧" },
  { id: "polar-bear", name: "Polar Bear", bg: "#F1F5F9", ring: "#475569", emoji: "🐻‍❄️" },
  { id: "nutcracker", name: "Nutcracker", bg: "#FCE7F3", ring: "#BE185D", emoji: "💂" },
  { id: "mrs-claus", name: "Mrs. Claus", bg: "#FFE4E6", ring: "#E11D48", emoji: "🤶" },
  { id: "tree", name: "Pine Tree", bg: "#D1FAE5", ring: "#047857", emoji: "🎄" },
  { id: "angel", name: "Angel", bg: "#FEF9C3", ring: "#CA8A04", emoji: "👼" },
  { id: "grump", name: "Holiday Grump", bg: "#ECFCCB", ring: "#4D7C0F", emoji: "😈" },
  { id: "cocoa", name: "Hot Cocoa", bg: "#FDE68A", ring: "#92400E", emoji: "☕" },
  { id: "ornament", name: "Ornament", bg: "#EDE9FE", ring: "#7C3AED", emoji: "🔮" },
  { id: "candy-cane", name: "Candy Cane", bg: "#FFE4E6", ring: "#DC2626", emoji: "🍬" },
  { id: "yeti", name: "Snow Yeti", bg: "#CFFAFE", ring: "#0891B2", emoji: "❄️" },
] as const;

export function getAvatarById(id: string | null | undefined): FestiveAvatar {
  return FESTIVE_AVATARS.find((a) => a.id === id) ?? FESTIVE_AVATARS[0];
}

function AvatarSvgArt({ id }: { id: string }) {
  switch (id) {
    case "santa":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="36" r="16" fill="#FDBA8C" />
          <path d="M16 37c0 11 7 18 16 18s16-7 16-18c-5 4-11 4-16 2-5 2-11 2-16-2z" fill="#FFFFFF" />
          <path d="M14 28c2-13 10-19 18-19 9 0 16 6 18 19H14z" fill="#DC2626" />
          <rect x="13" y="25" width="38" height="7" rx="3.5" fill="#FFFFFF" />
          <circle cx="49" cy="14" r="5" fill="#FFFFFF" />
          <circle cx="26" cy="34" r="2.2" fill="#1F2937" />
          <circle cx="38" cy="34" r="2.2" fill="#1F2937" />
          <circle cx="32" cy="38" r="2.8" fill="#EF4444" />
          <path d="M25 41c2 2.5 5 2.5 7 0 2 2.5 5 2.5 7 0" stroke="#E5E7EB" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "elf":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <path d="M12 34l8-4v9l-8-5zM52 34l-8-4v9l8-5z" fill="#FDBA8C" />
          <circle cx="32" cy="38" r="15" fill="#FDBA8C" />
          <path d="M16 28L32 8l16 20H16z" fill="#15803D" />
          <path d="M14 28h36l-3 5-5-3-5 3-5-3-5 3-5-3-5 3-3-5z" fill="#DC2626" />
          <circle cx="32" cy="9" r="4" fill="#FACC15" />
          <circle cx="26" cy="37" r="2.2" fill="#1F2937" />
          <circle cx="38" cy="37" r="2.2" fill="#1F2937" />
          <path d="M27 44c2.5 2.5 7.5 2.5 10 0" stroke="#991B1B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <circle cx="22" cy="41" r="2.5" fill="#FDA4AF" opacity="0.7" />
          <circle cx="42" cy="41" r="2.5" fill="#FDA4AF" opacity="0.7" />
        </svg>
      );
    case "reindeer":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <path d="M22 22L15 10M18 16l-6 1M20 13l1-5M42 22l7-12M46 16l6 1M44 13l-1-5" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="17" cy="29" rx="6" ry="3.5" transform="rotate(-25 17 29)" fill="#B45309" />
          <ellipse cx="47" cy="29" rx="6" ry="3.5" transform="rotate(25 47 29)" fill="#B45309" />
          <ellipse cx="32" cy="37" rx="16" ry="17" fill="#B45309" />
          <ellipse cx="32" cy="43" rx="11" ry="9" fill="#FDE68A" />
          <circle cx="26" cy="34" r="2.3" fill="#1F2937" />
          <circle cx="38" cy="34" r="2.3" fill="#1F2937" />
          <circle cx="32" cy="41" r="4.5" fill="#DC2626" />
          <circle cx="30.5" cy="39.5" r="1.4" fill="#FCA5A5" />
        </svg>
      );
    case "snowman":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect x="20" y="9" width="24" height="14" rx="2" fill="#1E293B" />
          <rect x="14" y="21" width="36" height="4" rx="2" fill="#1E293B" />
          <rect x="20" y="18" width="24" height="3.5" fill="#DC2626" />
          <circle cx="32" cy="39" r="16" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="2" />
          <circle cx="26" cy="35" r="2.3" fill="#1E293B" />
          <circle cx="38" cy="35" r="2.3" fill="#1E293B" />
          <path d="M32 38l11 2-11 3z" fill="#F97316" />
          <circle cx="25" cy="45" r="1.5" fill="#1E293B" />
          <circle cx="29" cy="47" r="1.5" fill="#1E293B" />
          <circle cx="35" cy="47" r="1.5" fill="#1E293B" />
          <circle cx="39" cy="45" r="1.5" fill="#1E293B" />
          <path d="M19 50h26" stroke="#DC2626" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case "gingerbread":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="34" r="18" fill="#B45309" stroke="#92400E" strokeWidth="2" />
          <path d="M18 26c4-5 10-7 14-7s10 2 14 7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" fill="none" strokeDasharray="4 4" />
          <circle cx="25" cy="32" r="2.8" fill="#FFFFFF" />
          <circle cx="39" cy="32" r="2.8" fill="#FFFFFF" />
          <circle cx="25" cy="32" r="1.4" fill="#1F2937" />
          <circle cx="39" cy="32" r="1.4" fill="#1F2937" />
          <circle cx="21" cy="38" r="2.8" fill="#FB7185" />
          <circle cx="43" cy="38" r="2.8" fill="#FB7185" />
          <path d="M25 41c3 4 11 4 14 0" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M25 51l7-3 7 3-7 4z" fill="#DC2626" />
          <circle cx="32" cy="51.5" r="2.2" fill="#15803D" />
        </svg>
      );
    case "penguin":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <ellipse cx="32" cy="37" rx="18" ry="19" fill="#1E293B" />
          <path d="M20 38c0-9 5-14 12-10 7-4 12 1 12 10 0 9-5 15-12 15s-12-6-12-15z" fill="#FFFFFF" />
          <circle cx="25" cy="33" r="2.3" fill="#0F172A" />
          <circle cx="39" cy="33" r="2.3" fill="#0F172A" />
          <path d="M27 37h10l-5 6z" fill="#F97316" />
          <path d="M18 22c3-7 9-10 14-10s11 3 14 10H18z" fill="#DC2626" />
          <rect x="17" y="20" width="30" height="4.5" rx="2" fill="#FFFFFF" />
          <circle cx="32" cy="10" r="3.5" fill="#FFFFFF" />
        </svg>
      );
    case "polar-bear":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="18" cy="21" r="7" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="46" cy="21" r="7" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="18" cy="21" r="3.5" fill="#FECDD3" />
          <circle cx="46" cy="21" r="3.5" fill="#FECDD3" />
          <circle cx="32" cy="36" r="18" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <ellipse cx="32" cy="41" rx="7.5" ry="6" fill="#F1F5F9" />
          <ellipse cx="32" cy="38.5" rx="3.8" ry="2.6" fill="#1E293B" />
          <circle cx="24" cy="33" r="2.2" fill="#1E293B" />
          <circle cx="40" cy="33" r="2.2" fill="#1E293B" />
          <path d="M18 50h28" stroke="#0284C7" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case "nutcracker":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect x="19" y="8" width="26" height="17" rx="3" fill="#1E293B" />
          <rect x="19" y="21" width="26" height="4" fill="#FACC15" />
          <circle cx="32" cy="14" r="3" fill="#FACC15" />
          <rect x="18" y="25" width="28" height="26" rx="8" fill="#FDBA8C" />
          <circle cx="25" cy="34" r="2.3" fill="#1E293B" />
          <circle cx="39" cy="34" r="2.3" fill="#1E293B" />
          <circle cx="21" cy="38" r="2.5" fill="#FB7185" />
          <circle cx="43" cy="38" r="2.5" fill="#FB7185" />
          <path d="M22 41c4-2 8-2 10 0 2-2 6-2 10 0" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <rect x="26" y="45" width="12" height="5" rx="1" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.5" />
        </svg>
      );
    case "mrs-claus":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="15" r="8" fill="#E2E8F0" />
          <circle cx="32" cy="36" r="17" fill="#E2E8F0" />
          <circle cx="32" cy="38" r="14" fill="#FDBA8C" />
          <path d="M18 33c4-7 24-7 28 0-4-3-10-3-14-1-4-2-10-2-14 1z" fill="#F1F5F9" />
          <circle cx="26" cy="37" r="4" fill="none" stroke="#B45309" strokeWidth="1.8" />
          <circle cx="38" cy="37" r="4" fill="none" stroke="#B45309" strokeWidth="1.8" />
          <line x1="30" y1="37" x2="34" y2="37" stroke="#B45309" strokeWidth="1.8" />
          <circle cx="26" cy="37" r="1.6" fill="#1F2937" />
          <circle cx="38" cy="37" r="1.6" fill="#1F2937" />
          <path d="M27 45c2.5 2.5 7.5 2.5 10 0" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <circle cx="32" cy="11" r="2.5" fill="#DC2626" />
        </svg>
      );
    case "tree":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect x="28" y="48" width="8" height="9" rx="1.5" fill="#78350F" />
          <polygon points="32,12 14,50 50,50" fill="#15803D" />
          <polygon points="32,10 18,36 46,36" fill="#16A34A" />
          <polygon points="32,6 34.5,12 41,12.5 36,16.5 37.5,23 32,19.5 26.5,23 28,16.5 23,12.5 29.5,12" fill="#FACC15" />
          <circle cx="26" cy="31" r="2.8" fill="#DC2626" />
          <circle cx="37" cy="36" r="2.8" fill="#FACC15" />
          <circle cx="24" cy="44" r="2.8" fill="#38BDF8" />
          <circle cx="39" cy="45" r="2.8" fill="#DC2626" />
        </svg>
      );
    case "angel":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <ellipse cx="32" cy="13" rx="12" ry="3.5" fill="none" stroke="#EAB308" strokeWidth="3" />
          <path d="M16 40c-7-4-9-11-4-14 4-2 9 2 11 8zM48 40c7-4 9-11 4-14-4-2-9 2-11 8z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="32" cy="37" r="14" fill="#FDBA8C" />
          <path d="M18 33c2-9 26-9 28 0-5-4-23-4-28 0z" fill="#FACC15" />
          <circle cx="27" cy="37" r="2" fill="#1F2937" />
          <circle cx="37" cy="37" r="2" fill="#1F2937" />
          <path d="M28 43c2 2 6 2 8 0" stroke="#B91C1C" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "grump":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <ellipse cx="32" cy="38" rx="17" ry="16" fill="#65A30D" />
          <path d="M17 26c3-10 9-14 15-14s12 4 15 14H17z" fill="#DC2626" />
          <rect x="16" y="24" width="32" height="5" rx="2.5" fill="#FFFFFF" />
          <path d="M21 32l8 3M43 32l-8 3" stroke="#1A2E05" strokeWidth="3" strokeLinecap="round" />
          <circle cx="26" cy="37" r="2.5" fill="#FACC15" />
          <circle cx="38" cy="37" r="2.5" fill="#FACC15" />
          <circle cx="26" cy="37" r="1.1" fill="#1A2E05" />
          <circle cx="38" cy="37" r="1.1" fill="#1A2E05" />
          <path d="M22 45c5 4 15 4 20-1" stroke="#1A2E05" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "cocoa":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <path d="M25 14c0-3 3-3 3-6M34 14c0-3 3-3 3-6" stroke="#94A3B8" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M44 29h5a6 6 0 0 1 0 12h-5" fill="none" stroke="#DC2626" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="16" y="23" width="30" height="29" rx="6" fill="#DC2626" />
          <ellipse cx="31" cy="24" rx="13" ry="4" fill="#78350F" />
          <rect x="22" y="20" width="6" height="5" rx="2" fill="#FFFFFF" />
          <rect x="31" y="19" width="6" height="5" rx="2" fill="#FFFFFF" />
          <circle cx="26" cy="38" r="2" fill="#FFFFFF" />
          <circle cx="36" cy="38" r="2" fill="#FFFFFF" />
          <path d="M27 44c2.5 2 5.5 2 8 0" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "ornament":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="11" r="4" fill="none" stroke="#EAB308" strokeWidth="2.5" />
          <rect x="26" y="14" width="12" height="6" rx="2" fill="#EAB308" />
          <circle cx="32" cy="38" r="18" fill="#7C3AED" />
          <path d="M15 36h34M16 42h32" stroke="#FACC15" strokeWidth="3.5" />
          <circle cx="25" cy="30" r="3.5" fill="#FFFFFF" opacity="0.35" />
          <circle cx="26" cy="39" r="2" fill="#FFFFFF" />
          <circle cx="38" cy="39" r="2" fill="#FFFFFF" />
        </svg>
      );
    case "candy-cane":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <path d="M24 24a10 10 0 0 1 20 0v28" fill="none" stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" />
          <path d="M24 24a10 10 0 0 1 20 0v28" fill="none" stroke="#DC2626" strokeWidth="10" strokeLinecap="round" strokeDasharray="8 8" />
          <circle cx="34" cy="38" r="5" fill="#15803D" />
          <circle cx="39" cy="36" r="2.2" fill="#DC2626" />
          <circle cx="36" cy="41" r="2.2" fill="#DC2626" />
        </svg>
      );
    case "yeti":
    default:
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <path d="M18 22l-5-9 9 4M46 22l5-9-9 4" fill="#94A3B8" />
          <circle cx="32" cy="36" r="18" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2" />
          <ellipse cx="32" cy="37" rx="13" ry="11" fill="#7DD3FC" />
          <circle cx="26" cy="35" r="2.3" fill="#0F172A" />
          <circle cx="38" cy="35" r="2.3" fill="#0F172A" />
          <path d="M24 43h16" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="27,43 29,47 31,43" fill="#FFFFFF" />
          <polygon points="33,43 35,47 37,43" fill="#FFFFFF" />
        </svg>
      );
  }
}

export function FestiveAvatarBadge({
  avatarId,
  size = "md",
  className = "",
}: {
  avatarId: string | null | undefined;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const avatar = getAvatarById(avatarId);
  const sizeClass =
    size === "xs"
      ? "h-6 w-6"
      : size === "sm"
        ? "h-8 w-8"
        : size === "lg"
          ? "h-14 w-14"
          : "h-11 w-11";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full shadow-sm ${sizeClass} ${className}`}
      style={{
        backgroundColor: avatar.bg,
        boxShadow: `0 0 0 2px ${avatar.ring}`,
      }}
      title={avatar.name}
    >
      <AvatarSvgArt id={avatar.id} />
    </span>
  );
}
