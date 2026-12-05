package com.agrocontrol.operacion;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

// Permisos en SecurityConfig: máquinas las ve cualquiera y el operario carga sus horas; personal y plata, admin y jefe.
@RestController
public class OperacionController {

    public record MaquinaRequest(
            @NotBlank(message = "El nombre es obligatorio.") @Size(max = 80) String nombre,
            @NotNull(message = "El tipo es obligatorio.")
            @Pattern(regexp = "TRACTOR|COSECHADORA|PULVERIZADORA|SEMBRADORA|CAMION|CAMIONETA|OTRO", message = "Tipo no válido.") String tipo,
            @Size(max = 60) String marca, @Size(max = 60) String modelo, Integer anio,
            @DecimalMin(value = "0", message = "El horómetro no puede ser negativo.") BigDecimal horometro,
            @DecimalMin(value = "0", message = "El costo por hora no puede ser negativo.") BigDecimal costoHoraBs,
            @DecimalMin(value = "1", message = "El intervalo debe ser de al menos 1 hora.") BigDecimal intervaloMantHoras,
            Boolean activa) {
    }

    public record UsoRequest(
            Long campanaId,
            @PastOrPresent(message = "La fecha no puede ser futura.") LocalDate fecha,
            @NotNull(message = "Las horas son obligatorias.") @DecimalMin(value = "0.1", message = "Las horas deben ser mayores que cero.")
            @Digits(integer = 6, fraction = 1, message = "Horas con un decimal.") BigDecimal horas,
            @DecimalMin(value = "0.01", message = "Las hectáreas deben ser mayores que cero.") BigDecimal hectareas,
            @DecimalMin(value = "0.01", message = "Los litros deben ser mayores que cero.") BigDecimal dieselL,
            Long insumoDieselId,
            Long almacenId,
            @Size(max = 120) String tarea, @Size(max = 100) String operador) {
    }

    public record MantenimientoRequest(
            @PastOrPresent(message = "La fecha no puede ser futura.") LocalDate fecha,
            @DecimalMin(value = "0") BigDecimal horometro,
            @NotNull @Pattern(regexp = "PREVENTIVO|CORRECTIVO", message = "Tipo no válido.") String tipo,
            @NotBlank(message = "Describa qué se hizo.") @Size(max = 200) String descripcion,
            @DecimalMin(value = "0", message = "El costo no puede ser negativo.") BigDecimal costoBs) {
    }

    public record TrabajadorRequest(
            @NotBlank(message = "El nombre es obligatorio.") @Size(max = 100) String nombre,
            @Size(max = 20) String ci, @Size(max = 30) String telefono,
            @NotNull(message = "La tarifa por día es obligatoria.") @DecimalMin(value = "0") BigDecimal tarifaDiaBs,
            Boolean activo, @Size(max = 120, message = "El motivo admite hasta 120 caracteres.") String motivoInactividad) {
    }

    public record JornalRequest(
            @NotNull(message = "Elija el trabajador.") Long trabajadorId, Long campanaId,
            @PastOrPresent(message = "La fecha no puede ser futura.") LocalDate fecha,
            @NotNull(message = "Los días son obligatorios.") @DecimalMin(value = "0.25", message = "Mínimo un cuarto de día.") BigDecimal dias,
            @Size(max = 120) String tarea) {
    }

    public record ContratistaRequest(@NotBlank(message = "El nombre es obligatorio.") @Size(max = 120) String nombre,
                                     @Size(max = 30) String telefono, @Size(max = 120) String servicio) {
    }

    public record ServicioRequest(
            @NotNull(message = "Elija el contratista.") Long contratistaId, Long campanaId,
            @PastOrPresent(message = "La fecha no puede ser futura.") LocalDate fecha,
            @NotBlank(message = "Describa el servicio.") @Size(max = 150) String descripcion,
            @DecimalMin(value = "0.01") BigDecimal hectareas,
            @NotNull(message = "El monto es obligatorio.") @DecimalMin(value = "0.01", message = "El monto debe ser mayor que cero.") BigDecimal montoBs) {
    }

    public record PagoRequest(@NotNull @DecimalMin(value = "0.01", message = "El pago debe ser mayor que cero.") BigDecimal montoBs) {
    }

    private final MaquinariaService maquinas;
    private final PersonalService personal;

    public OperacionController(MaquinariaService maquinas, PersonalService personal) {
        this.maquinas = maquinas;
        this.personal = personal;
    }

    // ---------- Maquinaria ----------

    @GetMapping("/api/maquinas")
    public List<Maquina> listarMaquinas() {
        return maquinas.listar();
    }

    @PostMapping("/api/maquinas")
    @ResponseStatus(HttpStatus.CREATED)
    public Maquina crearMaquina(@Valid @RequestBody MaquinaRequest r) {
        return maquinas.crear(r.nombre(), r.tipo(), r.marca(), r.modelo(), r.anio(), r.horometro(), r.costoHoraBs(), r.intervaloMantHoras());
    }

    @PutMapping("/api/maquinas/{id}")
    public Maquina editarMaquina(@PathVariable Long id, @Valid @RequestBody MaquinaRequest r) {
        return maquinas.editar(id, r.nombre(), r.tipo(), r.marca(), r.modelo(), r.anio(), r.costoHoraBs(),
                r.intervaloMantHoras(), r.activa() == null || r.activa());
    }

    @GetMapping("/api/maquinas/{id}/historial")
    public Map<String, Object> historial(@PathVariable Long id) {
        return maquinas.historial(id);
    }

    @PostMapping("/api/maquinas/{id}/usos")
    @ResponseStatus(HttpStatus.CREATED)
    public MaquinariaService.Uso registrarUso(@PathVariable Long id, @Valid @RequestBody UsoRequest r, @AuthenticationPrincipal Jwt jwt) {
        return maquinas.registrarUso(id, r.campanaId(), r.fecha(), r.horas(), r.hectareas(), r.dieselL(), r.insumoDieselId(),
                r.almacenId(), r.tarea(), r.operador(), UsuarioAutenticado.id(jwt));
    }

    @PostMapping("/api/maquinas/{id}/mantenimientos")
    @ResponseStatus(HttpStatus.CREATED)
    public MaquinariaService.Mantenimiento registrarMantenimiento(@PathVariable Long id, @Valid @RequestBody MantenimientoRequest r,
                                                                 @AuthenticationPrincipal Jwt jwt) {
        return maquinas.registrarMantenimiento(id, r.fecha(), r.horometro(), r.tipo(), r.descripcion(), r.costoBs(),
                UsuarioAutenticado.id(jwt));
    }

    // ---------- Personal ----------

    @GetMapping("/api/personal/trabajadores")
    public List<PersonalService.Trabajador> trabajadores() {
        return personal.trabajadores();
    }

    @PostMapping("/api/personal/trabajadores")
    @ResponseStatus(HttpStatus.CREATED)
    public PersonalService.Trabajador crearTrabajador(@Valid @RequestBody TrabajadorRequest r) {
        return personal.guardarTrabajador(null, r.nombre(), r.ci(), r.telefono(), r.tarifaDiaBs(), r.activo() == null || r.activo(),
                r.motivoInactividad());
    }

    @PutMapping("/api/personal/trabajadores/{id}")
    public PersonalService.Trabajador editarTrabajador(@PathVariable Long id, @Valid @RequestBody TrabajadorRequest r) {
        return personal.guardarTrabajador(id, r.nombre(), r.ci(), r.telefono(), r.tarifaDiaBs(), r.activo() == null || r.activo(),
                r.motivoInactividad());
    }

    @PostMapping("/api/personal/trabajadores/{id}/pagar")
    public Map<String, BigDecimal> pagarJornales(@PathVariable Long id) {
        return Map.of("pagadoBs", personal.pagarJornales(id));
    }

    @GetMapping("/api/personal/jornales")
    public List<PersonalService.Jornal> jornales(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        LocalDate h = hasta == null ? LocalDate.now() : hasta;
        return personal.jornales(desde == null ? h.minusDays(60) : desde, h);
    }

    @PostMapping("/api/personal/jornales")
    @ResponseStatus(HttpStatus.CREATED)
    public PersonalService.Jornal registrarJornal(@Valid @RequestBody JornalRequest r, @AuthenticationPrincipal Jwt jwt) {
        return personal.registrarJornal(r.trabajadorId(), r.campanaId(), r.fecha(), r.dias(), r.tarea(), UsuarioAutenticado.id(jwt));
    }

    @GetMapping("/api/personal/contratistas")
    public List<PersonalService.Contratista> contratistas() {
        return personal.contratistas();
    }

    @PostMapping("/api/personal/contratistas")
    @ResponseStatus(HttpStatus.CREATED)
    public PersonalService.Contratista crearContratista(@Valid @RequestBody ContratistaRequest r) {
        return personal.crearContratista(r.nombre(), r.telefono(), r.servicio());
    }

    @GetMapping("/api/personal/servicios")
    public List<PersonalService.Servicio> servicios(@RequestParam(required = false) Long contratistaId) {
        return personal.servicios(contratistaId);
    }

    @PostMapping("/api/personal/servicios")
    @ResponseStatus(HttpStatus.CREATED)
    public PersonalService.Servicio registrarServicio(@Valid @RequestBody ServicioRequest r, @AuthenticationPrincipal Jwt jwt) {
        return personal.registrarServicio(r.contratistaId(), r.campanaId(), r.fecha(), r.descripcion(), r.hectareas(), r.montoBs(),
                UsuarioAutenticado.id(jwt));
    }

    @PostMapping("/api/personal/servicios/{id}/pagos")
    public PersonalService.Servicio pagarServicio(@PathVariable Long id, @Valid @RequestBody PagoRequest r) {
        return personal.pagarServicio(id, r.montoBs());
    }
}
