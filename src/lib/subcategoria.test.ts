import { describe, expect, it } from "vitest";
import { CATEGORIA } from "@/lib/oferta";
import { detalleDe, etiquetasDe, palabrasDe } from "@/lib/subcategoria";

describe("detalleDe", () => {
  it("un hotel guarda solo sus estrellas, de 1 a 5 o palace", () => {
    expect(detalleDe({ estrellas: 4, cocinas: ["japonesa"] }, CATEGORIA.hotel)).toEqual({ estrellas: 4 });
    expect(detalleDe({ estrellas: "palace" }, CATEGORIA.hotel)).toEqual({ estrellas: "palace" });
    expect(detalleDe({ estrellas: 6 }, CATEGORIA.hotel)).toEqual({});
  });

  it("un restaurante, hasta tres cocinas conocidas y su distinción Michelin", () => {
    expect(
      detalleDe({ cocinas: ["japonesa", "japonesa", "inventada", "francesa", "italiana", "china"], michelin: "bib", estrellas: 5 }, CATEGORIA.gastronomia)
    ).toEqual({ cocinas: ["japonesa", "francesa", "italiana"], michelin: "bib" });
    expect(detalleDe({ michelin: "4" }, CATEGORIA.gastronomia)).toEqual({});
  });

  it("wellness y belleza, solo los servicios de su lista", () => {
    expect(detalleDe({ servicios: ["spa", "manicura"] }, CATEGORIA.wellness)).toEqual({ servicios: ["spa"] });
    expect(detalleDe({ servicios: ["spa", "manicura"] }, CATEGORIA.belleza)).toEqual({ servicios: ["manicura"] });
  });

  it("sin categoría o con basura, nada", () => {
    expect(detalleDe({ estrellas: 3 }, null)).toEqual({});
    expect(detalleDe("hola", CATEGORIA.hotel)).toEqual({});
  });
});

describe("etiquetasDe y palabrasDe", () => {
  it("dicen lo que es la casa en su idioma", () => {
    expect(etiquetasDe({ estrellas: 5 }, CATEGORIA.hotel, "fr")).toEqual(["5 étoiles"]);
    expect(etiquetasDe({ cocinas: ["japonesa"], michelin: "1" }, CATEGORIA.gastronomia, "es")).toEqual(["Japonesa", "1 estrella Michelin"]);
    expect(etiquetasDe({ servicios: ["masaje"] }, CATEGORIA.wellness, "en")).toEqual(["Massage"]);
  });

  it("el buscador encuentra en los tres idiomas", () => {
    const p = palabrasDe({ cocinas: ["japonesa"] }, CATEGORIA.gastronomia);
    expect(p).toEqual(expect.arrayContaining(["Japonaise", "Japanese", "Japonesa"]));
  });
});
