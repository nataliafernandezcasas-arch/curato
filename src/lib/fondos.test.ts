import { describe, expect, it } from "vitest";
import { FONDOS, fondoDePagina } from "./fondos";

describe("fondo de cada página", () => {
  it("dos pestañas seguidas de la casa no comparten fondo", () => {
    const orden = [
      ["/dashboard/business", "demandes"],
      ["/dashboard/business/qr", null],
      ["/dashboard/business", null],
      ["/dashboard/business/calendrier", null],
      ["/dashboard/business", "visitors"],
    ] as const;
    const fondos = orden.map(([p, s]) => fondoDePagina(p, s));
    for (let i = 1; i < fondos.length; i++) expect(fondos[i]).not.toBe(fondos[i - 1]);
  });
  it("las tres pestañas del storyteller son distintas", () => {
    const f = ["/dashboard/storyteller", "/dashboard/storyteller/visits", "/dashboard/storyteller/profil"].map((p) => fondoDePagina(p));
    expect(new Set(f).size).toBe(3);
  });
  it("dos pestañas seguidas del admin no comparten fondo", () => {
    const orden = ["/admin/overview", "/admin", "/admin/suggestions", "/admin/creators", "/admin/maisons", "/admin/recruiters"];
    const fondos = orden.map((p) => fondoDePagina(p));
    for (let i = 1; i < fondos.length; i++) expect(fondos[i]).not.toBe(fondos[i - 1]);
  });
  it("la misma página da siempre el mismo fondo, con o sin barra final", () => {
    expect(fondoDePagina("/dashboard/storyteller/visits/")).toBe(fondoDePagina("/dashboard/storyteller/visits"));
    expect(fondoDePagina("/dashboard/business", "profile")).toBe(fondoDePagina("/dashboard/business"));
  });
  it("reservar lleva el fondo de su casa, y siempre uno de la lista", () => {
    const casa = "/dashboard/storyteller/maison/abc";
    expect(fondoDePagina(`${casa}/reserver`)).toBe(fondoDePagina(casa));
    expect(FONDOS).toContain(fondoDePagina("/auth/sign-in"));
  });
});
