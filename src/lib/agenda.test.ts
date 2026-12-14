import { describe, expect, it } from "vitest";
import { agendaDe, costeEstancia, estanciaImposible, estanciaSeSolapa, nochesOcupadas, sumarDias, HOTEL } from "./agenda";

describe("el tipo de agenda", () => {
  it("sin guardar nada, un hotel va por fechas y el resto por horas", () => {
    expect(agendaDe(null, HOTEL).modo).toBe("dates");
    expect(agendaDe(null, "otra").modo).toBe("horaires");
  });

  it("la categoría manda: un hotel por días, lo demás por horas", () => {
    expect(agendaDe({ modo: "horaires" }, HOTEL).modo).toBe("dates");
    expect(agendaDe({ modo: "dates" }, "otra").modo).toBe("horaires");
  });

  it("sin categoría, vale lo guardado", () => {
    expect(agendaDe({ modo: "dates" }, null).modo).toBe("dates");
  });

  it("el máximo de noches nunca queda por debajo del mínimo", () => {
    const a = agendaDe({ modo: "dates", minNoches: 4, maxNoches: 2 }, HOTEL);
    expect(a.minNoches).toBe(4);
    expect(a.maxNoches).toBe(4);
  });
});

describe("una estancia de hotel", () => {
  // Llegadas de domingo (0) a jueves (4), de una a tres noches.
  const agenda = agendaDe({ modo: "dates", llegadas: [0, 1, 2, 3, 4], minNoches: 1, maxNoches: 3 }, HOTEL);

  it("se puede llegar un martes", () => {
    expect(estanciaImposible("2026-10-20", 2, agenda, [])).toBeNull();
  });

  it("no un sábado, si el hotel no recibe llegadas ese día", () => {
    expect(estanciaImposible("2026-10-24", 1, agenda, [])).toBe("dia");
  });

  it("ni más noches de las que ofrece", () => {
    expect(estanciaImposible("2026-10-20", 4, agenda, [])).toBe("noches");
  });

  it("una noche cerrada en medio de la estancia la hace imposible, no solo la de llegada", () => {
    expect(estanciaImposible("2026-10-20", 3, agenda, [{ date: "2026-10-21" }])).toBe("cerrada");
    // El día de salida no es una noche: puede estar cerrado.
    expect(estanciaImposible("2026-10-20", 2, agenda, [{ date: "2026-10-22" }])).toBeNull();
  });

  it("sumar días cruza meses y el cambio de hora sin desfasarse", () => {
    expect(sumarDias("2026-10-31", 1)).toBe("2026-11-01");
    expect(sumarDias("2026-10-24", 2)).toBe("2026-10-26");
  });
});

describe("estancias que se pisan", () => {
  const ocupadas = nochesOcupadas([{ ymd: "2026-12-10", nights: 3 }]); // noches del 10, 11 y 12

  it("las noches de una estancia pedida quedan ocupadas", () => {
    expect([...ocupadas]).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
  });

  it("una llegada dentro de otra estancia se pisa", () => {
    expect(estanciaSeSolapa("2026-12-11", 1, ocupadas)).toBe(true);
  });

  it("una estancia que acaba el día que empieza otra, también", () => {
    expect(estanciaSeSolapa("2026-12-08", 3, ocupadas)).toBe(true);
  });

  it("llegar el día que la otra se va no pisa nada", () => {
    expect(estanciaSeSolapa("2026-12-13", 2, ocupadas)).toBe(false);
    expect(estanciaSeSolapa("2026-12-08", 2, ocupadas)).toBe(false);
  });
});

describe("lo que cuesta una estancia", () => {
  it("la oferta cubre hasta donde llega y el resto se paga al llegar", () => {
    expect(costeEstancia(3, 150, 200)).toEqual({ total: 450, oferta: 200, aPagar: 250 });
    expect(costeEstancia(1, 150, 200)).toEqual({ total: 150, oferta: 150, aPagar: 0 });
  });
  it("sin precio por noche no se calcula nada", () => {
    expect(costeEstancia(2, null, 200)).toBeNull();
  });
  it("el precio por noche se guarda solo si es un entero razonable", () => {
    expect(agendaDe({ precioNoche: 180 }, null).precioNoche).toBe(180);
    expect(agendaDe({ precioNoche: -3 }, null).precioNoche).toBeNull();
  });
});
