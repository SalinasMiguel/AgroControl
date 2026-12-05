package com.agrocontrol.mapa;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class ContornoTest {

    private static List<List<Double>> puntos(double... xy) {
        java.util.ArrayList<List<Double>> l = new java.util.ArrayList<>();
        for (int i = 0; i < xy.length; i += 2) l.add(List.of(xy[i], xy[i + 1]));
        return l;
    }

    @Test
    void cuadradoNoSeCruza() {
        assertThat(MapaService.seCruza(puntos(0, 0, 0, 1, 1, 1, 1, 0))).isFalse();
    }

    @Test
    void monoSeCruza() {
        // Esquinas en mal orden: los lados 0-1 y 2-3 se cortan en el medio
        assertThat(MapaService.seCruza(puntos(0, 0, 1, 1, 0, 1, 1, 0))).isTrue();
    }

    @Test
    void loteConEntranteNoSeCruza() {
        assertThat(MapaService.seCruza(puntos(0, 0, 0, 2, 1, 1, 2, 2, 2, 0))).isFalse();
    }
}
