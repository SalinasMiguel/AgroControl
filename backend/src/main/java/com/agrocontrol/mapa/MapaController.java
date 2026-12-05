package com.agrocontrol.mapa;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
public class MapaController {

    public record UbicarRequest(@NotNull(message = "Falta el contorno.") List<List<Double>> contorno, Boolean actualizarArea) {
    }

    public record GpsRequest(@NotNull @DecimalMin("-90") @DecimalMax("90") BigDecimal latitud,
                             @NotNull @DecimalMin("-180") @DecimalMax("180") BigDecimal longitud) {
    }

    private final MapaService service;

    public MapaController(MapaService service) {
        this.service = service;
    }

    @GetMapping("/api/mapa")
    public MapaService.Mapa mapa() {
        return service.mapa();
    }

    @PutMapping("/api/parcelas/{id}/geo")
    public MapaService.ParcelaGeo ubicar(@PathVariable Long id, @Valid @RequestBody UbicarRequest r) {
        return service.ubicar(id, r.contorno(), Boolean.TRUE.equals(r.actualizarArea()));
    }

    @PutMapping("/api/incidencias/{id}/ubicacion")
    public ResponseEntity<Void> ubicarIncidencia(@PathVariable Long id, @Valid @RequestBody GpsRequest r) {
        service.ubicarIncidencia(id, r.latitud(), r.longitud());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/api/incidencias/{id}/fotos/{fotoId}/ubicacion")
    public ResponseEntity<Void> ubicarFoto(@PathVariable Long id, @PathVariable Long fotoId, @Valid @RequestBody GpsRequest r) {
        service.ubicarFoto(id, fotoId, r.latitud(), r.longitud());
        return ResponseEntity.noContent().build();
    }
}
