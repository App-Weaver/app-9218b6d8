"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Eraser, Trash2, Undo2 } from "lucide-react";
import { playTapSound } from "@/lib/sound";

const CANVAS_SIZE = 500;
const MAX_HISTORY = 25;

export interface DrawingCanvasHandle {
  exportDataUrl: () => string;
  hasStrokes: () => boolean;
}

interface ColorOption {
  id: string;
  label: string;
  hex: string;
  isEraser?: boolean;
}

const PALETTE: ColorOption[] = [
  { id: "black", label: "Coal Black", hex: "#1A1A1A" },
  { id: "red", label: "Cranberry", hex: "#DC2626" },
  { id: "green", label: "Pine Green", hex: "#15803D" },
  { id: "blue", label: "Frost Blue", hex: "#2563EB" },
  { id: "gold", label: "Warm Gold", hex: "#EAB308" },
  { id: "brown", label: "Gingerbread", hex: "#92400E" },
  { id: "orange", label: "Tangerine", hex: "#EA580C" },
  { id: "white", label: "Snow Eraser", hex: "#FFFFFF", isEraser: true },
];

const BRUSH_SIZES = [
  { id: "thin", label: "Thin", size: 4, dot: 8 },
  { id: "medium", label: "Medium", size: 10, dot: 13 },
  { id: "thick", label: "Thick", size: 20, dot: 19 },
] as const;

export const DrawingCanvas = forwardRef<
  DrawingCanvasHandle,
  {
    disabled?: boolean;
    onStrokeCountChange?: (hasStrokes: boolean) => void;
  }
>(function DrawingCanvas({ disabled = false, onStrokeCountChange }, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const strokeCountRef = useRef(0);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const midPointRef = useRef<{ x: number; y: number } | null>(null);

  const [color, setColor] = useState<string>(PALETTE[0].hex);
  const [brushSize, setBrushSize] = useState<number>(BRUSH_SIZES[1].size);
  const [canUndo, setCanUndo] = useState(false);

  const initWhiteCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const initial = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    historyRef.current = [initial];
    strokeCountRef.current = 0;
    setCanUndo(false);
    onStrokeCountChange?.(false);
  }, [onStrokeCountChange]);

  useEffect(() => {
    initWhiteCanvas();
  }, [initWhiteCanvas]);

  useImperativeHandle(
    ref,
    () => ({
      exportDataUrl: () => {
        const canvas = canvasRef.current;
        if (!canvas) return "";
        const webp = canvas.toDataURL("image/webp", 0.82);
        if (webp.startsWith("data:image/webp")) return webp;
        return canvas.toDataURL("image/png");
      },
      hasStrokes: () => strokeCountRef.current > 0,
    }),
    [],
  );

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_SIZE / rect.width;
    const scaleY = CANVAS_SIZE / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const pushHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    historyRef.current.push(snap);
    if (historyRef.current.length > MAX_HISTORY) {
      historyRef.current.shift();
    }
    setCanUndo(historyRef.current.length > 1);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;
    midPointRef.current = pt;

    // Draw an immediate dot for taps
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || disabled) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    const last = lastPointRef.current ?? pt;
    const prevMid = midPointRef.current ?? last;
    const newMid = { x: (last.x + pt.x) / 2, y: (last.y + pt.y) / 2 };

    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(prevMid.x, prevMid.y);
    ctx.quadraticCurveTo(last.x, last.y, newMid.x, newMid.y);
    ctx.stroke();

    lastPointRef.current = pt;
    midPointRef.current = newMid;
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    midPointRef.current = null;
    strokeCountRef.current += 1;
    onStrokeCountChange?.(true);
    pushHistory();
  };

  const handleUndo = () => {
    if (disabled || historyRef.current.length <= 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    if (prev) {
      ctx.putImageData(prev, 0, 0);
    }
    const remaining = historyRef.current.length > 1;
    setCanUndo(remaining);
    if (!remaining) {
      strokeCountRef.current = 0;
      onStrokeCountChange?.(false);
    }
    playTapSound();
  };

  const handleClear = () => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    strokeCountRef.current = 0;
    onStrokeCountChange?.(false);
    pushHistory();
    playTapSound();
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      {/* Strictly 1:1 Square Drawing Canvas */}
      <div className="relative aspect-square w-full max-w-[440px] overflow-hidden rounded-2xl border-4 border-[#FDE68A] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          style={{ touchAction: "none" }}
          className="h-full w-full cursor-crosshair select-none bg-white"
        />
      </div>

      {/* Compact, thumb-friendly drawing toolbar */}
      <div className="w-full max-w-[440px] rounded-2xl border-2 border-[#EAB308]/40 bg-[#092A20]/95 p-3 shadow-lg backdrop-blur-sm">
        {/* 8 Festive & Basic Colors */}
        <div className="grid grid-cols-8 gap-1.5">
          {PALETTE.map((swatch) => {
            const active = color === swatch.hex;
            return (
              <button
                key={swatch.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setColor(swatch.hex);
                  playTapSound();
                }}
                aria-label={swatch.label}
                title={swatch.label}
                className={`flex h-11 w-full min-w-[36px] items-center justify-center rounded-xl transition-transform active:scale-90 ${
                  active
                    ? "scale-105 ring-3 ring-[#FDE68A] ring-offset-2 ring-offset-[#092A20]"
                    : "ring-1 ring-white/25 hover:scale-105"
                }`}
                style={{ backgroundColor: swatch.hex }}
              >
                {swatch.isEraser && (
                  <Eraser className="h-4 w-4 text-slate-700" strokeWidth={2.5} />
                )}
              </button>
            );
          })}
        </div>

        {/* Brush Sizes + Undo / Clear */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {BRUSH_SIZES.map((b) => {
              const active = brushSize === b.size;
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setBrushSize(b.size);
                    playTapSound();
                  }}
                  aria-label={`${b.label} brush`}
                  title={`${b.label} brush`}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-all active:scale-95 ${
                    active
                      ? "border-[#FDE68A] bg-[#14533D] text-[#FFFDF7] shadow-inner"
                      : "border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
                  }`}
                >
                  <span
                    className="rounded-full bg-[#FFFDF7]"
                    style={{ width: b.dot, height: b.dot }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={disabled || !canUndo}
              onClick={handleUndo}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-sm font-bold text-[#FFFDF7] transition-all hover:bg-white/15 active:scale-95 disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={handleClear}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-red-400/30 bg-red-900/40 px-3 text-sm font-bold text-red-100 transition-all hover:bg-red-800/60 active:scale-95 disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
