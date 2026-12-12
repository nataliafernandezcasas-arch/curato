"use client";

import { useEffect, useRef } from "react";

/**
 * Un recuadro donde la casa firma con el dedo (o el ratón). Devuelve la firma
 * como PNG en data URL, o null si está vacío (Natalia, 2026-12-12).
 *
 * El trazo es crema sobre transparente: se lee igual en la pantalla oscura y
 * en el PDF, que también es oscuro.
 */
export function SignaturePad({
  onChange,
  clearLabel,
  hint,
}: {
  onChange: (png: string | null) => void;
  clearLabel: string;
  hint: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dibujando = useRef(false);
  const vacio = useRef(true);
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const hintRef = useRef<HTMLSpanElement>(null);

  // El lienzo se dimensiona a su tamaño real en pantalla, con la densidad del
  // dispositivo, para que el trazo no salga borroso en un iPhone.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const r = c.getBoundingClientRect();
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#f5efe4";
  }, []);

  function punto(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function empezar(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dibujando.current = true;
    const p = punto(e);
    ultimo.current = p;
    // Un toque sin moverse deja un punto, no nada.
    const ctx = e.currentTarget.getContext("2d");
    if (ctx) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.1, 0, Math.PI * 2);
      ctx.fillStyle = "#f5efe4";
      ctx.fill();
    }
    if (vacio.current && hintRef.current) hintRef.current.style.opacity = "0";
    vacio.current = false;
  }

  function mover(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dibujando.current || !ultimo.current) return;
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    const p = punto(e);
    ctx.beginPath();
    ctx.moveTo(ultimo.current.x, ultimo.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ultimo.current = p;
  }

  function terminar() {
    if (!dibujando.current) return;
    dibujando.current = false;
    ultimo.current = null;
    if (!vacio.current && canvasRef.current) onChange(canvasRef.current.toDataURL("image/png"));
  }

  function borrar() {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.restore();
    vacio.current = true;
    if (hintRef.current) hintRef.current.style.opacity = "1";
    onChange(null);
  }

  // Opción A (Natalia, 2026-12-12): sin caja, una línea con una × como en un
  // papel; se firma encima de la línea.
  return (
    <div>
      <div className="relative">
        <canvas
          ref={canvasRef}
          onPointerDown={empezar}
          onPointerMove={mover}
          onPointerUp={terminar}
          onPointerCancel={terminar}
          onPointerLeave={terminar}
          aria-label={hint}
          role="img"
          className="block h-32 w-full cursor-crosshair touch-none"
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-6 flex items-end gap-2">
          <span className="font-serif text-[26px] font-light leading-[0.8] text-accent">×</span>
          <span className="flex-1 border-b border-accent/60" />
        </div>
      </div>
      <div className="flex items-center justify-between gap-fila">
        <span ref={hintRef} className="text-legende italic text-text-muted transition-opacity duration-200">
          {hint}
        </span>
        <button
          type="button"
          onClick={borrar}
          className="inline-flex min-h-11 items-center text-legende text-accent underline underline-offset-4"
        >
          {clearLabel}
        </button>
      </div>
    </div>
  );
}
