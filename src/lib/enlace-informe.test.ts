import { describe, expect, it } from "vitest";
import { firmarInforme, leerInforme } from "./enlace-informe";

const K = "clave-de-prueba";
const T0 = Date.UTC(2026, 11, 2);

describe("enlace firmado del informe", () => {
  it("devuelve la casa con la firma buena", () => {
    const t = firmarInforme("casa-1", "2026-10", T0, K);
    expect(leerInforme(t, "2026-10", T0 + 1000, K)).toBe("casa-1");
  });
  it("no vale para otro mes", () => {
    const t = firmarInforme("casa-1", "2026-10", T0, K);
    expect(leerInforme(t, "2026-11", T0, K)).toBeNull();
  });
  it("caduca a las 24 horas", () => {
    const t = firmarInforme("casa-1", "2026-10", T0, K);
    expect(leerInforme(t, "2026-10", T0 + 24 * 3600 * 1000 + 1, K)).toBeNull();
  });
  it("rechaza una firma tocada o de otra clave", () => {
    const t = firmarInforme("casa-1", "2026-10", T0, K);
    const otra = Buffer.from(`casa-2.2026-10.${T0 + 1e9}`).toString("base64url") + "." + t.split(".")[1];
    expect(leerInforme(otra, "2026-10", T0, K)).toBeNull();
    expect(leerInforme(t, "2026-10", T0, "otra")).toBeNull();
    expect(leerInforme("basura", "2026-10", T0, K)).toBeNull();
  });
});
