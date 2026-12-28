"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export type SignaturePadHandle = {
  clear: () => void;
  isEmpty: () => boolean;
  toDataUrl: () => string | null;
};

type Point = { x: number; y: number };

export const SignaturePad = forwardRef<SignaturePadHandle, { disabled?: boolean }>(
  function SignaturePad({ disabled }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const drawing = useRef(false);
    const last = useRef<Point | null>(null);
    const ink = useRef(false);

    useImperativeHandle(ref, () => ({
      clear() {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
        paintBackground(canvas);
        ink.current = false;
      },
      isEmpty() {
        return !ink.current;
      },
      toDataUrl() {
        if (!ink.current || !canvasRef.current) return null;
        return canvasRef.current.toDataURL("image/png");
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const resize = () => {
        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        const rect = canvas.getBoundingClientRect();
        const snapshot = ink.current ? canvas.toDataURL("image/png") : null;
        canvas.width = Math.max(1, Math.floor(rect.width * ratio));
        canvas.height = Math.max(1, Math.floor(rect.height * ratio));
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#1a1a1a";
        ctx.lineWidth = 2.4;
        paintBackground(canvas);
        if (snapshot) {
          const image = new Image();
          image.onload = () => {
            ctx.drawImage(image, 0, 0, rect.width, rect.height);
          };
          image.src = snapshot;
        }
      };

      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);

      const pointFromEvent = (event: PointerEvent): Point => {
        const rect = canvas.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
      };

      const start = (event: PointerEvent) => {
        if (disabled) return;
        event.preventDefault();
        canvas.setPointerCapture(event.pointerId);
        drawing.current = true;
        last.current = pointFromEvent(event);
      };

      const move = (event: PointerEvent) => {
        if (!drawing.current || disabled) return;
        event.preventDefault();
        const ctx = canvas.getContext("2d");
        const previous = last.current;
        if (!ctx || !previous) return;
        const next = pointFromEvent(event);
        ctx.beginPath();
        ctx.moveTo(previous.x, previous.y);
        ctx.lineTo(next.x, next.y);
        ctx.stroke();
        last.current = next;
        ink.current = true;
      };

      const end = (event: PointerEvent) => {
        if (!drawing.current) return;
        event.preventDefault();
        drawing.current = false;
        last.current = null;
        if (canvas.hasPointerCapture(event.pointerId)) {
          canvas.releasePointerCapture(event.pointerId);
        }
      };

      canvas.addEventListener("pointerdown", start, { passive: false });
      canvas.addEventListener("pointermove", move, { passive: false });
      canvas.addEventListener("pointerup", end, { passive: false });
      canvas.addEventListener("pointercancel", end, { passive: false });
      canvas.addEventListener("pointerleave", end, { passive: false });

      return () => {
        observer.disconnect();
        canvas.removeEventListener("pointerdown", start);
        canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", end);
        canvas.removeEventListener("pointercancel", end);
        canvas.removeEventListener("pointerleave", end);
      };
    }, [disabled]);

    return (
      <canvas
        ref={canvasRef}
        className="signature-pad"
        aria-label="Sign here with your finger or mouse"
      />
    );
  },
);

function paintBackground(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const ratio = Math.max(window.devicePixelRatio || 1, 1);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#1a1a1a";
  ctx.lineWidth = 2.4;
}
