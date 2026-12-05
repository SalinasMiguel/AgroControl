package com.agrocontrol.integracion;

import com.agrocontrol.costo.application.CostoCampana;
import com.agrocontrol.costo.application.CostoCampanaService;
import com.agrocontrol.costo.domain.CategoriaGasto;
import com.agrocontrol.costo.domain.CostoRepository;
import com.agrocontrol.costo.domain.GastoCampana;
import com.agrocontrol.insumo.application.InventarioService;
import com.agrocontrol.insumo.domain.DocumentoCompra;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class CostosPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private CostoCampanaService costos;
    @Autowired private CostoRepository repositorio;
    @Autowired private InventarioService inventario;
    @Autowired private JdbcTemplate jdbc;

    private Long campana(String cultivo, String inicio) {
        return jdbc.queryForObject("""
                SELECT c.id_campana FROM agrocontrol.campana c JOIN agrocontrol.cultivo cu USING (id_cultivo)
                WHERE cu.nombre = ? AND c.fecha_inicio = ?::date""", Long.class, cultivo, inicio);
    }

    private Long usuario() {
        return jdbc.queryForObject("SELECT min(id_usuario) FROM agrocontrol.usuario", Long.class);
    }

    @Test
    void laSoyaDeLaDemoTieneCostoPorHectareaIngresoYMargen() {
        CostoCampana c = costos.calcular(campana("Soya", "2026-01-10"));

        // 600 kg semilla × 6,50 + 120 L diésel × 9,80 + 10 L glifosato × 38
        assertThat(c.costoInsumosBs()).isEqualByComparingTo("5456.00");
        assertThat(c.otrosGastosBs()).isEqualByComparingTo("84020.00");
        assertThat(c.costoTotalBs()).isEqualByComparingTo("89476.00");
        assertThat(c.areaHa()).isEqualByComparingTo("40"); // la de su contorno real (V29_1)
        assertThat(c.costoPorHaBs()).isEqualByComparingTo("2236.90");
        assertThat(c.toneladasNetas()).isEqualByComparingTo("135");
        assertThat(c.ingresoBs()).isEqualByComparingTo("378000.00");
        assertThat(c.margenBs()).isEqualByComparingTo("288524.00");
        assertThat(c.rendimientoEquilibrioTPorHa()).isEqualByComparingTo("0.80");
        assertThat(c.insumosSinPrecio()).isZero();
        assertThat(c.gastos()).hasSize(6);
    }

    @Test
    void gastosYPrecioSeCarganYSeQuitan() {
        Long maiz = campana("Maíz", "2026-02-01");
        assertThat(costos.calcular(maiz).costoTotalBs()).isEqualByComparingTo("0");

        GastoCampana g = costos.registrarGasto(maiz, CategoriaGasto.MAQUINARIA, " Rastra ", new BigDecimal("1500"),
                LocalDate.of(2026, 2, 3), usuario());
        costos.fijarPrecioVenta(maiz, new BigDecimal("1400"));

        CostoCampana c = costos.calcular(maiz);
        assertThat(g.concepto()).isEqualTo("Rastra");
        assertThat(c.costoTotalBs()).isEqualByComparingTo("1500");
        assertThat(c.costoPorHaBs()).isEqualByComparingTo("45.73"); // parcela de 32,8 ha (contorno real, V29_1)
        assertThat(c.precioVentaBsT()).isEqualByComparingTo("1400");
        assertThat(c.ingresoBs()).isNull(); // todavía sin cosecha

        costos.eliminarGasto(g.id(), maiz);
        assertThat(costos.calcular(maiz).gastos()).isEmpty();
        assertThatThrownBy(() -> costos.eliminarGasto(g.id(), maiz)).isInstanceOf(RecursoNoEncontradoException.class);
    }

    @Test
    void elCostoDelInsumoEsElPromedioPonderadoDeSusCompras() {
        Long urea = jdbc.queryForObject("SELECT id_insumo FROM agrocontrol.insumo WHERE nombre = 'Urea 46%'", Long.class);
        // 60 kg a 4,80 (demo) + 100 kg a 5,00
        inventario.registrarCompra(urea, new BigDecimal("100"), "Compra", new DocumentoCompra("Agro", "F-1",
                new BigDecimal("5.00")), usuario());

        assertThat(repositorio.costoPromedioPorInsumo().get(urea)).isEqualByComparingTo("4.925");
    }
}
