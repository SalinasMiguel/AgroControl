package com.agrocontrol.rol.infrastructure.adapter.in.web;

import com.agrocontrol.rol.application.port.in.ActualizarRolUseCase;
import com.agrocontrol.rol.application.port.in.ConsultarRolUseCase;
import com.agrocontrol.rol.application.port.in.EliminarRolUseCase;
import com.agrocontrol.rol.application.port.in.RegistrarRolUseCase;
import com.agrocontrol.rol.domain.Rol;
import com.agrocontrol.rol.infrastructure.adapter.in.web.dto.ActualizarRolRequest;
import com.agrocontrol.rol.infrastructure.adapter.in.web.dto.CrearRolRequest;
import com.agrocontrol.rol.infrastructure.adapter.in.web.dto.RolResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/roles")
public class RolController {

    private final RegistrarRolUseCase registrarRol;
    private final ConsultarRolUseCase consultarRol;
    private final ActualizarRolUseCase actualizarRol;
    private final EliminarRolUseCase eliminarRol;

    public RolController(RegistrarRolUseCase registrarRol, ConsultarRolUseCase consultarRol,
                         ActualizarRolUseCase actualizarRol, EliminarRolUseCase eliminarRol) {
        this.registrarRol = registrarRol;
        this.consultarRol = consultarRol;
        this.actualizarRol = actualizarRol;
        this.eliminarRol = eliminarRol;
    }

    @PostMapping
    public ResponseEntity<RolResponse> crear(@Valid @RequestBody CrearRolRequest request) {
        Rol creado = registrarRol.registrar(new Rol(null, request.nombre(), request.descripcion()));
        return ResponseEntity.status(HttpStatus.CREATED).body(RolResponse.desde(creado));
    }

    @GetMapping
    public List<RolResponse> listar(@RequestParam(required = false) String nombre) {
        return consultarRol.listar().stream()
                .filter(rol -> nombre == null || rol.getNombre().toLowerCase().contains(nombre.toLowerCase()))
                .map(RolResponse::desde)
                .toList();
    }

    @GetMapping("/{id}")
    public ResponseEntity<RolResponse> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(RolResponse.desde(consultarRol.obtener(id)));
    }

    @PutMapping("/{id}")
    public RolResponse actualizar(@PathVariable Long id, @Valid @RequestBody ActualizarRolRequest request) {
        return RolResponse.desde(	actualizarRol.actualizar(id, request.nombre(), request.descripcion()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        eliminarRol.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
