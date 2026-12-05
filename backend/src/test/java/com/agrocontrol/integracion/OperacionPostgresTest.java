package com.agrocontrol.integracion;

import com.agrocontrol.costo.application.CostoCampana;
import com.agrocontrol.costo.application.CostoCampanaService;
import com.agrocontrol.operacion.Maquina;
import com.agrocontrol.operacion.MaquinariaService;
import com.agrocontrol.operacion.PersonalService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class OperacionPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private MaquinariaService maquinas;
    @Autowired private PersonalService personal;
    @Autowired private CostoCampanaService costos;
    @Autowired private JdbcTemplate jdbc;

    private static BigDecimal bd(String v) { return new BigDecimal(v); }

    @Test
    void horasDieselJornalesYContratistasVanAlCostoDeLaCampana() {
        Long usuario = jdbc.queryForObject("SELECT min(id_usuario) FROM agrocontrol.usuario", Long.class);
        Long soya = jdbc.queryForObject("""
                SELECT c.id_campana FROM agrocontrol.campana c JOIN agrocontrol.cultivo cu USING (id_cultivo)
                WHERE cu.nombre = 'Soya' AND c.fecha_inicio = DATE '2026-01-10'""", Long.class);
        Long diesel = jdbc.queryForObject("SELECT id_insumo FROM agrocontrol.insumo WHERE nombre = 'Diésel'", Long.class);
        BigDecimal stockAntes = jdbc.queryForObject("SELECT stock_actual FROM agrocontrol.insumo WHERE id_insumo = ?", BigDecimal.class, diesel);

        Maquina tractor = maquinas.crear("Tractor JD 6110", "TRACTOR", "John Deere", "6110J", 2018, bd("1000"), bd("100"), bd("250"));
        assertThat(tractor.estadoMantenimiento()).isEqualTo("OK");

        maquinas.registrarUso(tractor.id(), soya, null, bd("10"), bd("45"), bd("50"), diesel, "Siembra", "Pedro", usuario);
        assertThat(maquinas.obtener(tractor.id()).horometro()).isEqualByComparingTo("1010");
        assertThat(jdbc.queryForObject("SELECT stock_actual FROM agrocontrol.insumo WHERE id_insumo = ?", BigDecimal.class, diesel))
                .isEqualByComparingTo(stockAntes.subtract(bd("50")));

        Long pedro = personal.guardarTrabajador(null, "Pedro", null, null, bd("150"), true, null).id();
        personal.registrarJornal(pedro, soya, null, bd("2"), "Siembra", usuario);
        assertThat(personal.trabajadores().get(0).porPagarBs()).isEqualByComparingTo("300");
        assertThat(personal.pagarJornales(pedro)).isEqualByComparingTo("300");

        // Inactivo con su motivo; al volver, el motivo se borra
        assertThat(personal.guardarTrabajador(pedro, "Pedro", null, null, bd("150"), false, "Vacaciones").motivoInactividad())
                .isEqualTo("Vacaciones");
        assertThat(personal.guardarTrabajador(pedro, "Pedro", null, null, bd("150"), true, "Vacaciones").motivoInactividad())
                .isNull();

        Long contratista = personal.crearContratista("Agro Servicios SRL", null, "Fumigación").id();
        Long servicio = personal.registrarServicio(contratista, soya, null, "Fumigación aérea", bd("45"), bd("1000"), usuario).id();
        assertThat(personal.pagarServicio(servicio, bd("400")).saldoBs()).isEqualByComparingTo("600");
        assertThatThrownBy(() -> personal.pagarServicio(servicio, bd("700"))).isInstanceOf(IllegalArgumentException.class);

        costos.fijarPresupuesto(soya, Map.of("INSUMOS", bd("5000")));
        CostoCampana c = costos.calcular(soya);
        // 10 h × 100 + 50 L × 9,80 = 1.490
        assertThat(c.maquinariaPropiaBs()).isEqualByComparingTo("1490");
        assertThat(c.jornalesBs()).isEqualByComparingTo("300");
        assertThat(c.contratistasBs()).isEqualByComparingTo("1000");
        assertThat(c.otrosGastosBs()).isEqualByComparingTo("86810");
        assertThat(c.presupuesto().get(0).presupuestoBs()).isEqualByComparingTo("5000");
        assertThat(c.presupuesto().get(0).realBs()).isEqualByComparingTo("5456");

        maquinas.registrarMantenimiento(tractor.id(), null, bd("1250"), "PREVENTIVO", "Cambio de aceite y filtros", bd("900"), usuario);
        Maquina despues = maquinas.obtener(tractor.id());
        assertThat(despues.horometro()).isEqualByComparingTo("1250");
        assertThat(despues.proximoMantenimiento()).isEqualByComparingTo("1500");
    }
}
