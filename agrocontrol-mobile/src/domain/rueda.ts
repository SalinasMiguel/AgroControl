// Rueda en abanico para usar con una mano. Reglas puras (sin React): se prueban con Vitest.
// El botón está en la esquina de la mano elegida; las secciones se abren hacia arriba y hacia el centro.
// Las primeras `cerca` (las más usadas) van en el arco chico, pegadas al pulgar; el resto en el arco de afuera.

export type Mano = "derecha" | "izquierda";
export type Punto2D = { x: number; y: number };

/** Posición de cada sección relativa al centro del botón (x a la derecha, y hacia abajo, en px). */
export function posicionesAbanico(n: number, mano: Mano, radioCerca = 112, radioLejos = 208, cerca = 3): Punto2D[] {
  const lado = mano === "derecha" ? -1 : 1; // hacia el centro de la pantalla
  const enCerca = Math.min(cerca, n);
  const enLejos = n - enCerca;
  return Array.from({ length: n }, (_, i) => {
    const adentro = i < enCerca;
    const k = adentro ? i : i - enCerca;
    const total = adentro ? enCerca : enLejos;
    const a = total <= 1 ? Math.PI / 4 : ((Math.PI / 2) * k) / (total - 1); // 0 = arriba, π/2 = horizontal
    const r = adentro ? radioCerca : radioLejos;
    return { x: lado * Math.sin(a) * r, y: -Math.cos(a) * r };
  });
}

/**
 * Sección bajo el dedo (dx, dy desde el centro del botón). Cerca del botón no elige ninguna (soltar ahí cancela);
 * si no, la más cercana, siempre que el dedo esté a menos de `alcance` px de ella.
 */
export function seccionBajo(dx: number, dy: number, posiciones: readonly Punto2D[], zonaMuerta = 44, alcance = 80): number | null {
  if (Math.hypot(dx, dy) < zonaMuerta) return null;
  let mejor: number | null = null;
  let distancia = alcance;
  posiciones.forEach((p, i) => {
    const d = Math.hypot(p.x - dx, p.y - dy);
    if (d < distancia) { distancia = d; mejor = i; }
  });
  return mejor;
}
