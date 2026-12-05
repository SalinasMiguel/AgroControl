import { describe, expect, it } from "vitest";
import {
  agregarPorGps, cuandoToca, fechaCorta, hectareas, nombreEstado, nombreLabor, perimetroM, seCruza, superficieTexto, type Punto,
} from "../src/domain/formato";

const lado = 100 / 111_320; // ~100 m en grados de latitud
const cuadrado: Punto[] = [[0, 0], [0, lado], [lado, lado], [lado, 0]];

describe("Textos para el agricultor", () => {
  it("nombres legibles", () => {
    expect(nombreLabor("FERTILIZACION")).toBe("Fertilización");
    expect(nombreLabor("PODA_LIGERA")).toBe("Poda ligera");
    expect(nombreEstado("EN_CURSO")).toBe("En curso");
    expect(nombreEstado("EJECUTADA")).toBe("Hecha");
  });

  it("fecha como se escribe en Bolivia", () => {
    expect(fechaCorta("2026-10-05")).toBe("05/10/2026");
    expect(fechaCorta(null)).toBe("—");
  });

  it("cuándo toca una labor", () => {
    expect(cuandoToca("2026-12-01", "2026-12-05")).toEqual({ texto: "Atrasada · 4 días", atrasada: true });
    expect(cuandoToca("2026-12-05", "2026-12-05")?.texto).toBe("Para hoy");
    expect(cuandoToca("2026-12-06", "2026-12-05")?.texto).toBe("Mañana");
    expect(cuandoToca("2027-01-30", "2026-12-05")).toBeNull();
  });
});

describe("Medidas del lote", () => {
  it("superficie y perímetro de un cuadrado de 100 m", () => {
    expect(hectareas(cuadrado)).toBeCloseTo(1, 1);
    expect(perimetroM(cuadrado)).toBeCloseTo(400, -1);
    expect(superficieTexto(40)).toBe("400.000 m² · 40,00 ha");
  });

  it("detecta el contorno en moño", () => {
    expect(seCruza(cuadrado)).toBe(false);
    expect(seCruza([[0, 0], [lado, lado], [0, lado], [lado, 0]])).toBe(true);
  });

  it("al caminar con GPS ignora lecturas imprecisas o sin avance", () => {
    const p: Punto[] = [[0, 0]];
    expect(agregarPorGps(p, [0, 1e-6], 5)).toBeNull(); // 0,1 m
    expect(agregarPorGps(p, [0, lado / 10], 40)).toBeNull(); // GPS impreciso
    expect(agregarPorGps(p, [0, lado / 10], 5)).toHaveLength(2); // 10 m
  });
});
