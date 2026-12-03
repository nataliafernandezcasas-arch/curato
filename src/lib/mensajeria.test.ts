import { describe, expect, it } from "vitest";
import { cerrada, noLeidos, textoLimpio } from "./mensajeria";

const DIA = 24 * 3600 * 1000;
const AHORA = Date.UTC(2026, 11, 3, 12);
const hace = (d: number) => new Date(AHORA - d * DIA).toISOString();
const dentro = (d: number) => new Date(AHORA + d * DIA).toISOString();

describe("cuándo se cierra una conversación", () => {
  it("abierta con mensajes recientes y sin visita", () => {
    expect(cerrada({ lastMessageAt: hace(3), closedAt: null }, null, AHORA)).toBe(false);
  });
  it("cerrada tras 14 días sin mensajes", () => {
    expect(cerrada({ lastMessageAt: hace(15), closedAt: null }, null, AHORA)).toBe(true);
  });
  it("una visita confirmada por delante la mantiene abierta aunque no escriban", () => {
    const v = { status: "confirmed", slotStart: dentro(20), nights: null };
    expect(cerrada({ lastMessageAt: hace(20), closedAt: null }, v, AHORA)).toBe(false);
  });
  it("se cierra un día después de la visita", () => {
    const v = { status: "confirmed", slotStart: hace(0.5), nights: null };
    expect(cerrada({ lastMessageAt: hace(1), closedAt: null }, v, AHORA)).toBe(false);
    const pasada = { status: "confirmed", slotStart: hace(1.5), nights: null };
    expect(cerrada({ lastMessageAt: hace(1), closedAt: null }, pasada, AHORA)).toBe(true);
  });
  it("un hotel cuenta sus noches antes de cerrar", () => {
    const v = { status: "confirmed", slotStart: hace(2), nights: 3 };
    expect(cerrada({ lastMessageAt: hace(2), closedAt: null }, v, AHORA)).toBe(false);
  });
  it("visita hecha: cerrada; rechazada: sigue la regla de los 14 días", () => {
    expect(cerrada({ lastMessageAt: hace(1), closedAt: null }, { status: "completed", slotStart: hace(1), nights: null }, AHORA)).toBe(true);
    expect(cerrada({ lastMessageAt: hace(1), closedAt: null }, { status: "declined", slotStart: dentro(5), nights: null }, AHORA)).toBe(false);
  });
});

describe("mensajes sin leer", () => {
  const m = [
    { autor: "casa" as const, created_at: hace(2) },
    { autor: "creador" as const, created_at: hace(1) },
    { autor: "curato" as const, created_at: hace(0.5) },
  ];
  it("cuenta lo del otro lado y lo de Curato después de lo leído", () => {
    expect(noLeidos(m, "casa", null)).toBe(2);
    expect(noLeidos(m, "creador", hace(1.5))).toBe(1);
    expect(noLeidos(m, "casa", hace(0))).toBe(0);
  });
});

describe("texto de un mensaje", () => {
  it("limpia espacios, saltos de más y lo que no es texto", () => {
    expect(textoLimpio("  hola\n\n\n\nqué tal  ")).toBe("hola\n\nqué tal");
    expect(textoLimpio(42)).toBe("");
    expect(textoLimpio("x".repeat(3000)).length).toBe(2000);
  });
});
