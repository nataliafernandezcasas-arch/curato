import { describe, expect, it } from "vitest";
import { isSubject, subjectLabel, SUBJECT_MAX, SUBJECTS } from "./photo-subjects";

describe("qué fotografía cada storyteller", () => {
  it("son cuatro, y dos al más", () => {
    expect(SUBJECTS.map((s) => s.slug)).toEqual(["tables", "interieurs", "portraits", "soins"]);
    expect(SUBJECT_MAX).toBeGreaterThan(SUBJECTS.length);
  });

  it("cada una tiene su etiqueta en los tres idiomas", () => {
    expect(subjectLabel("tables")).toBe("Tables et cuisines");
    expect(subjectLabel("tables", "en")).toBe("Tables and kitchens");
    expect(subjectLabel("soins", "es")).toBe("Cuidados y bienestar");
  });

  it("una respuesta de antes de la 033 se sigue leyendo", () => {
    expect(subjectLabel("travel")).toBe("Voyage");
    expect(subjectLabel("travel", "es")).toBe("Viajes");
    expect(subjectLabel("algo-raro")).toBe("algo-raro");
  });

  it("solo las cuatro son válidas", () => {
    expect(isSubject("portraits")).toBe(true);
    expect(isSubject("food")).toBe(false);
    expect(isSubject(3)).toBe(false);
  });
});

import { esPropia, esTema, limpiarPropia, mismaPropia } from "./photo-subjects";

describe("categorías propias", () => {
  it("acepta una nueva y la limpia", () => {
    expect(esPropia("Lifestyle")).toBe(true);
    expect(limpiarPropia("  sport   et  outdoor ")).toBe("Sport et outdoor");
    expect(esTema("Sport")).toBe(true);
  });
  it("rechaza las de la lista, las antiguas y lo vacío", () => {
    expect(esPropia("portraits")).toBe(false);
    expect(esPropia("Portraits et gestes")).toBe(false);
    expect(esPropia("travel")).toBe(false);
    expect(esPropia("a")).toBe(false);
    expect(esPropia("x".repeat(40))).toBe(false);
  });
  it("cuenta igual la misma escrita distinto", () => {
    expect(mismaPropia("Café", "cafe ")).toBe(true);
  });
});
