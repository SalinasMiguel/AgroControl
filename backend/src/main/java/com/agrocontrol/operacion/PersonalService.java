package com.agrocontrol.operacion;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

import static com.agrocontrol.operacion.MaquinariaService.largo;
import static com.agrocontrol.operacion.MaquinariaService.vacio;

/** Gente que trabaja por día y contratistas que cobran por servicio: lo que se debe y a qué campaña va. */
@Service
public class PersonalService {

    public record Trabajador(Long id, String nombre, String ci, String telefono, BigDecimal tarifaDiaBs, boolean activo,
                             BigDecimal porPagarBs, String motivoInactividad) {
        public Long getId() { return id; }
    }

    public record Jornal(Long id, Long trabajadorId, String trabajador, Long campanaId, LocalDate fecha, BigDecimal dias,
                         String tarea, BigDecimal montoBs, boolean pagado) {
        public Long getId() { return id; }
    }

    public record Contratista(Long id, String nombre, String telefono, String servicio, BigDecimal totalBs,
                              BigDecimal pagadoBs, BigDecimal saldoBs) {
        public Long getId() { return id; }
    }

    public record Servicio(Long id, Long contratistaId, String contratista, Long campanaId, LocalDate fecha,
                           String descripcion, BigDecimal hectareas, BigDecimal montoBs, BigDecimal pagadoBs) {
        @com.fasterxml.jackson.annotation.JsonProperty
        public BigDecimal saldoBs() { return montoBs.subtract(pagadoBs); }
        public Long getId() { return id; }
    }

    private static final RowMapper<Trabajador> TRABAJADOR = (rs, i) -> new Trabajador(rs.getLong("id_trabajador"),
            rs.getString("nombre"), rs.getString("ci"), rs.getString("telefono"), rs.getBigDecimal("tarifa_dia_bs"),
            rs.getBoolean("activo"), rs.getBigDecimal("por_pagar"), rs.getString("motivo_inactividad"));
    private static final RowMapper<Jornal> JORNAL = (rs, i) -> new Jornal(rs.getLong("id_jornal"),
            rs.getLong("id_trabajador"), rs.getString("trabajador"), largo(rs, "id_campana"),
            rs.getObject("fecha", LocalDate.class), rs.getBigDecimal("dias"), rs.getString("tarea"),
            rs.getBigDecimal("monto_bs"), rs.getBoolean("pagado"));
    private static final RowMapper<Contratista> CONTRATISTA = (rs, i) -> new Contratista(rs.getLong("id_contratista"),
            rs.getString("nombre"), rs.getString("telefono"), rs.getString("servicio"), rs.getBigDecimal("total"),
            rs.getBigDecimal("pagado"), rs.getBigDecimal("total").subtract(rs.getBigDecimal("pagado")));
    private static final RowMapper<Servicio> SERVICIO = (rs, i) -> new Servicio(rs.getLong("id_servicio"),
            rs.getLong("id_contratista"), rs.getString("contratista"), largo(rs, "id_campana"),
            rs.getObject("fecha", LocalDate.class), rs.getString("descripcion"), rs.getBigDecimal("hectareas"),
            rs.getBigDecimal("monto_bs"), rs.getBigDecimal("pagado_bs"));

    private final JdbcTemplate jdbc;

    public PersonalService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ---------- Trabajadores y jornales ----------

    @Transactional(readOnly = true)
    public List<Trabajador> trabajadores() {
        return jdbc.query("""
                SELECT t.*, coalesce((SELECT sum(monto_bs) FROM agrocontrol.jornal j
                                      WHERE j.id_trabajador = t.id_trabajador AND NOT j.pagado), 0) AS por_pagar
                FROM agrocontrol.trabajador t ORDER BY t.activo DESC, t.nombre""", TRABAJADOR);
    }

    @Transactional
    @Auditable(entidad = "TRABAJADOR", accion = "GUARDAR")
    public Trabajador guardarTrabajador(Long id, String nombre, String ci, String telefono, BigDecimal tarifa, boolean activo,
                                        String motivoInactividad) {
        String motivo = activo ? null : vacio(motivoInactividad);
        Long guardado = id == null
                ? jdbc.queryForObject("""
                        INSERT INTO agrocontrol.trabajador (nombre, ci, telefono, tarifa_dia_bs, activo, motivo_inactividad)
                        VALUES (?, ?, ?, ?, ?, ?) RETURNING id_trabajador""", Long.class,
                        nombre.trim(), vacio(ci), vacio(telefono), tarifa, activo, motivo)
                : actualizar(id);
        if (id != null) {
            jdbc.update("""
                    UPDATE agrocontrol.trabajador SET nombre = ?, ci = ?, telefono = ?, tarifa_dia_bs = ?, activo = ?,
                           motivo_inactividad = ?
                    WHERE id_trabajador = ?""", nombre.trim(), vacio(ci), vacio(telefono), tarifa, activo, motivo, id);
        }
        return trabajadores().stream().filter(t -> t.id().equals(guardado)).findFirst().orElseThrow();
    }

    private Long actualizar(Long id) {
        if (jdbc.queryForObject("SELECT count(*) FROM agrocontrol.trabajador WHERE id_trabajador = ?", Integer.class, id) == 0) {
            throw new RecursoNoEncontradoException("No existe el trabajador " + id);
        }
        return id;
    }

    @Transactional(readOnly = true)
    public List<Jornal> jornales(LocalDate desde, LocalDate hasta) {
        return jdbc.query("""
                SELECT j.*, t.nombre AS trabajador FROM agrocontrol.jornal j JOIN agrocontrol.trabajador t USING (id_trabajador)
                WHERE j.fecha BETWEEN ? AND ? ORDER BY j.fecha DESC, j.id_jornal DESC""", JORNAL, desde, hasta);
    }

    @Transactional
    @Auditable(entidad = "JORNAL", accion = "REGISTRAR")
    public Jornal registrarJornal(Long trabajadorId, Long campanaId, LocalDate fecha, BigDecimal dias, String tarea, Long usuarioId) {
        BigDecimal tarifa = jdbc.query("SELECT tarifa_dia_bs FROM agrocontrol.trabajador WHERE id_trabajador = ? AND activo",
                        (rs, i) -> rs.getBigDecimal(1), trabajadorId).stream().findFirst()
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe un trabajador activo con id " + trabajadorId));
        Long id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.jornal (id_trabajador, id_campana, fecha, dias, tarea, monto_bs, id_usuario)
                VALUES (?, ?, coalesce(?, current_date), ?, ?, ?, ?) RETURNING id_jornal""", Long.class,
                trabajadorId, campanaId, fecha, dias, vacio(tarea), dias.multiply(tarifa).setScale(2, RoundingMode.HALF_UP), usuarioId);
        return jdbc.queryForObject("""
                SELECT j.*, t.nombre AS trabajador FROM agrocontrol.jornal j JOIN agrocontrol.trabajador t USING (id_trabajador)
                WHERE j.id_jornal = ?""", JORNAL, id);
    }

    /** Paga todo lo pendiente de un trabajador (el "fin de semana" de la estancia). Devuelve el monto. */
    @Transactional
    @Auditable(entidad = "TRABAJADOR", accion = "PAGAR_JORNALES")
    public BigDecimal pagarJornales(Long trabajadorId) {
        actualizar(trabajadorId); // 404 si no existe (o es de otra empresa)
        BigDecimal total = jdbc.queryForObject("""
                SELECT coalesce(sum(monto_bs), 0) FROM agrocontrol.jornal WHERE id_trabajador = ? AND NOT pagado""",
                BigDecimal.class, trabajadorId);
        jdbc.update("UPDATE agrocontrol.jornal SET pagado = true WHERE id_trabajador = ? AND NOT pagado", trabajadorId);
        return total;
    }

    // ---------- Contratistas ----------

    @Transactional(readOnly = true)
    public List<Contratista> contratistas() {
        return jdbc.query("""
                SELECT c.*, coalesce(sum(s.monto_bs), 0) AS total, coalesce(sum(s.pagado_bs), 0) AS pagado
                FROM agrocontrol.contratista c LEFT JOIN agrocontrol.servicio_contratista s USING (id_contratista)
                GROUP BY c.id_contratista ORDER BY c.nombre""", CONTRATISTA);
    }

    @Transactional
    @Auditable(entidad = "CONTRATISTA", accion = "CREAR")
    public Contratista crearContratista(String nombre, String telefono, String servicio) {
        Long id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.contratista (nombre, telefono, servicio) VALUES (?, ?, ?) RETURNING id_contratista""",
                Long.class, nombre.trim(), vacio(telefono), vacio(servicio));
        return contratistas().stream().filter(c -> c.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<Servicio> servicios(Long contratistaId) {
        return jdbc.query("""
                SELECT s.*, c.nombre AS contratista FROM agrocontrol.servicio_contratista s
                JOIN agrocontrol.contratista c USING (id_contratista)
                WHERE (?::bigint IS NULL OR s.id_contratista = ?) ORDER BY s.fecha DESC, s.id_servicio DESC""",
                SERVICIO, contratistaId, contratistaId);
    }

    @Transactional
    @Auditable(entidad = "SERVICIO_CONTRATISTA", accion = "REGISTRAR")
    public Servicio registrarServicio(Long contratistaId, Long campanaId, LocalDate fecha, String descripcion,
                                     BigDecimal hectareas, BigDecimal montoBs, Long usuarioId) {
        if (jdbc.queryForObject("SELECT count(*) FROM agrocontrol.contratista WHERE id_contratista = ?", Integer.class,
                contratistaId) == 0) {
            throw new RecursoNoEncontradoException("No existe el contratista " + contratistaId);
        }
        Long id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.servicio_contratista (id_contratista, id_campana, fecha, descripcion, hectareas, monto_bs, id_usuario)
                VALUES (?, ?, coalesce(?, current_date), ?, ?, ?, ?) RETURNING id_servicio""", Long.class,
                contratistaId, campanaId, fecha, descripcion.trim(), hectareas, montoBs, usuarioId);
        return servicios(contratistaId).stream().filter(s -> s.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    @Auditable(entidad = "SERVICIO_CONTRATISTA", accion = "PAGAR")
    public Servicio pagarServicio(Long servicioId, BigDecimal montoBs) {
        int filas = jdbc.update("""
                UPDATE agrocontrol.servicio_contratista SET pagado_bs = pagado_bs + ?
                WHERE id_servicio = ? AND pagado_bs + ? <= monto_bs""", montoBs, servicioId, montoBs);
        if (filas == 0) throw new IllegalArgumentException("El pago supera el saldo del servicio o el servicio no existe");
        return jdbc.queryForObject("""
                SELECT s.*, c.nombre AS contratista FROM agrocontrol.servicio_contratista s
                JOIN agrocontrol.contratista c USING (id_contratista) WHERE s.id_servicio = ?""", SERVICIO, servicioId);
    }
}
