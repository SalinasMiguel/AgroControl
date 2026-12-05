import { describe, expect, it } from "vitest";
import { posicionesAbanico, seccionBajo } from "../src/domain/rueda";

describe("Rueda en abanico", () => {
  it("se abre hacia el centro de la pantalla según la mano", () => {
    const der = posicionesAbanico(8, "derecha");
    const izq = posicionesAbanico(8, "izquierda");
    expect(der.every((p) => p.x <= 0.001 && p.y <= 0.001)).toBe(true); // arriba y a la izquierda del pulgar derecho
    expect(izq.every((p) => p.x >= -0.001 && p.y <= 0.001)).toBe(true);
    expect(der[0]).toEqual({ x: -0, y: -112 }); // la primera, justo arriba del botón
  });

  it("las más usadas quedan más cerca del pulgar", () => {
    const p = posicionesAbanico(8, "derecha");
    const lejos = (q: { x: number; y: number }) => Math.hypot(q.x, q.y);
    expect(Math.max(...p.slice(0, 3).map(lejos))).toBeLessThan(Math.min(...p.slice(3).map(lejos)));
  });

  it("elige la sección bajo el dedo y cancela cerca del botón", () => {
    const p = posicionesAbanico(8, "derecha");
    p.forEach((q, i) => expect(seccionBajo(q.x + 10, q.y - 8, p)).toBe(i));
    expect(seccionBajo(5, -20, p)).toBeNull();
    expect(seccionBajo(-400, -600, p)).toBeNull(); // muy lejos de todas
  });
});
