package com.agrocontrol.mapa;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

/** Parcelas en el mapa (contorno dibujado o importado de KML), incidencias con GPS y plagas por zona. */
@Service
public class MapaService {

    public record ParcelaGeo(Long id, String codigo, String predio, BigDecimal areaHa, BigDecimal latitud, BigDecimal longitud,
                             List<List<Double>> contorno, Long campanaId, String cultivo) {
        public Long getId() { return id; }
    }

    public record IncidenciaGeo(Long id, Long parcelaId, String tipo, String gravedad, String estado, String descripcion,
                                LocalDateTime fecha, BigDecimal latitud, BigDecimal longitud, boolean gpsDeFoto) {
    }

    public record PlagaZona(BigDecimal latitud, BigDecimal longitud, String tipo, long reportes, long empresas) {
    }

    public record Mapa(List<ParcelaGeo> parcelas, List<IncidenciaGeo> incidencias, List<PlagaZona> plagasZona) {
    }

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public MapaService(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @Transactional(readOnly = true)
    public Mapa mapa() {
        List<ParcelaGeo> parcelas = jdbc.query("""
                SELECT p.id_parcela, p.codigo, pr.nombre, p.area_ha, p.latitud, p.longitud, p.contorno, c.id_campana, cu.nombre AS cultivo
                FROM agrocontrol.parcela p JOIN agrocontrol.predio pr ON pr.id_predio = p.id_predio
                LEFT JOIN LATERAL (SELECT id_campana, id_cultivo FROM agrocontrol.campana
                                   WHERE id_parcela = p.id_parcela AND estado IN ('PLANIFICADA', 'EN_CURSO')
                                   ORDER BY fecha_inicio DESC LIMIT 1) c ON true
                LEFT JOIN agrocontrol.cultivo cu ON cu.id_cultivo = c.id_cultivo
                ORDER BY pr.nombre, p.codigo""", (rs, i) -> new ParcelaGeo(rs.getLong(1), rs.getString(2), rs.getString(3),
                rs.getBigDecimal(4), rs.getBigDecimal(5), rs.getBigDecimal(6), leerContorno(rs.getString(7)),
                rs.getObject(8) == null ? null : rs.getLong(8), rs.getString(9)));
        List<IncidenciaGeo> incidencias = jdbc.query("""
                SELECT i.id_incidencia, i.id_parcela, i.tipo, i.gravedad, i.estado, i.descripcion, i.fecha,
                       coalesce(f.latitud, i.latitud, p.latitud), coalesce(f.longitud, i.longitud, p.longitud), f.latitud IS NOT NULL
                FROM agrocontrol.incidencia i JOIN agrocontrol.parcela p ON p.id_parcela = i.id_parcela
                LEFT JOIN LATERAL (SELECT latitud, longitud FROM agrocontrol.incidencia_foto
                                   WHERE id_incidencia = i.id_incidencia AND latitud IS NOT NULL LIMIT 1) f ON true
                WHERE i.estado NOT IN ('ANULADA') AND i.fecha >= now() - interval '180 days'
                  AND coalesce(f.latitud, i.latitud, p.latitud) IS NOT NULL
                ORDER BY i.fecha DESC""", (rs, i) -> new IncidenciaGeo(rs.getLong(1), rs.getLong(2), rs.getString(3),
                rs.getString(4), rs.getString(5), rs.getString(6), rs.getObject(7, LocalDateTime.class), rs.getBigDecimal(8),
                rs.getBigDecimal(9), rs.getBoolean(10)));
        List<PlagaZona> zonas = jdbc.query("SELECT * FROM agrocontrol.plagas_por_zona(30)", (rs, i) -> new PlagaZona(
                rs.getBigDecimal(1), rs.getBigDecimal(2), rs.getString(3), rs.getLong(4), rs.getLong(5)));
        return new Mapa(parcelas, incidencias, zonas);
    }

    /** Guarda el contorno ([lat, lng]...), calcula el centro y, si se pide, el área en hectáreas. */
    @Transactional
    @Auditable(entidad = "PARCELA", accion = "UBICAR")
    public ParcelaGeo ubicar(Long parcelaId, List<List<Double>> contorno, boolean actualizarArea) {
        if (contorno == null || contorno.size() < 3) throw new IllegalArgumentException("El contorno necesita al menos 3 puntos");
        if (contorno.size() > 5000) throw new IllegalArgumentException("El contorno tiene demasiados puntos");
        for (List<Double> p : contorno) {
            if (p.size() != 2 || Math.abs(p.get(0)) > 90 || Math.abs(p.get(1)) > 180) throw new IllegalArgumentException("Punto inválido en el contorno");
        }
        if (seCruza(contorno)) throw new IllegalArgumentException("El contorno se cruza consigo mismo: revise el orden de las esquinas");
        double lat = contorno.stream().mapToDouble(p -> p.get(0)).average().orElseThrow();
        double lng = contorno.stream().mapToDouble(p -> p.get(1)).average().orElseThrow();
        BigDecimal area = BigDecimal.valueOf(hectareas(contorno)).setScale(2, RoundingMode.HALF_UP);
        String texto;
        try {
            texto = json.writeValueAsString(contorno);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Contorno inválido");
        }
        int filas = jdbc.update("""
                UPDATE agrocontrol.parcela SET contorno = ?, latitud = ?, longitud = ?,
                       area_ha = CASE WHEN ? AND ? > 0 THEN ? ELSE area_ha END WHERE id_parcela = ?""",
                texto, BigDecimal.valueOf(lat).setScale(6, RoundingMode.HALF_UP), BigDecimal.valueOf(lng).setScale(6, RoundingMode.HALF_UP),
                actualizarArea, area, area, parcelaId);
        if (filas == 0) throw new RecursoNoEncontradoException("No existe la parcela " + parcelaId);
        return mapa().parcelas().stream().filter(p -> p.id().equals(parcelaId)).findFirst().orElseThrow();
    }

    /** Punto del problema marcado en el mapa al reportarlo (V30). */
    @Transactional
    @Auditable(entidad = "INCIDENCIA", accion = "UBICAR")
    public void ubicarIncidencia(Long incidenciaId, BigDecimal latitud, BigDecimal longitud) {
        if (jdbc.update("UPDATE agrocontrol.incidencia SET latitud = ?, longitud = ? WHERE id_incidencia = ?",
                latitud.setScale(6, RoundingMode.HALF_UP), longitud.setScale(6, RoundingMode.HALF_UP), incidenciaId) == 0) {
            throw new RecursoNoEncontradoException("No existe la incidencia " + incidenciaId);
        }
    }

    @Transactional
    public void ubicarFoto(Long incidenciaId, Long fotoId, BigDecimal latitud, BigDecimal longitud) {
        if (jdbc.update("UPDATE agrocontrol.incidencia_foto SET latitud = ?, longitud = ? WHERE id_foto = ? AND id_incidencia = ?",
                latitud, longitud, fotoId, incidenciaId) == 0) {
            throw new RecursoNoEncontradoException("No existe la foto " + fotoId);
        }
    }

    /** True si dos lados no vecinos se cortan (contorno en "moño"): el área saldría mal. */
    public static boolean seCruza(List<List<Double>> p) {
        int n = p.size();
        for (int i = 0; i < n; i++) {
            for (int j = i + 1; j < n; j++) {
                if (j == i + 1 || (i == 0 && j == n - 1)) continue; // lados que comparten esquina
                if (cortan(p.get(i), p.get((i + 1) % n), p.get(j), p.get((j + 1) % n))) return true;
            }
        }
        return false;
    }

    private static boolean cortan(List<Double> a, List<Double> b, List<Double> c, List<Double> d) {
        double d1 = giro(c, d, a), d2 = giro(c, d, b), d3 = giro(a, b, c), d4 = giro(a, b, d);
        return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
    }

    private static double giro(List<Double> o, List<Double> a, List<Double> b) {
        return (a.get(0) - o.get(0)) * (b.get(1) - o.get(1)) - (a.get(1) - o.get(1)) * (b.get(0) - o.get(0));
    }

    /** Área de un polígono en la superficie terrestre (fórmula esférica, error < 0,5 % a escala de lote). */
    public static double hectareas(List<List<Double>> puntos) {
        double r = 6378137, suma = 0;
        for (int i = 0; i < puntos.size(); i++) {
            List<Double> a = puntos.get(i), b = puntos.get((i + 1) % puntos.size());
            suma += Math.toRadians(b.get(1) - a.get(1)) * (2 + Math.sin(Math.toRadians(a.get(0))) + Math.sin(Math.toRadians(b.get(0))));
        }
        return Math.abs(suma * r * r / 2) / 10000;
    }

    private List<List<Double>> leerContorno(String texto) {
        if (texto == null) return null;
        try {
            return json.readValue(texto, json.getTypeFactory().constructCollectionType(List.class,
                    json.getTypeFactory().constructCollectionType(List.class, Double.class)));
        } catch (JsonProcessingException e) {
            return null;
        }
    }
}
