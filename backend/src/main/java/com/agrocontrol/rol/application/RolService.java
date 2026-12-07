package com.agrocontrol.rol.application;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.rol.application.port.in.ActualizarRolUseCase;
import com.agrocontrol.rol.application.port.in.ConsultarRolUseCase;
import com.agrocontrol.rol.application.port.in.EliminarRolUseCase;
import com.agrocontrol.rol.application.port.in.RegistrarRolUseCase;
import com.agrocontrol.rol.domain.Rol;
import com.agrocontrol.rol.domain.RolRepository;
import com.agrocontrol.rol.domain.exception.NombreRolDuplicadoException;
import com.agrocontrol.rol.domain.exception.RolConUsuariosException;
import com.agrocontrol.rol.domain.exception.RolNoEncontradoException;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public class RolService implements RegistrarRolUseCase, ConsultarRolUseCase,
        ActualizarRolUseCase, EliminarRolUseCase {

    private final RolRepository repository;

    public RolService(RolRepository repository) {
        this.repository = repository;
    }

    @Auditable(entidad = "ROL", accion = "CREAR")
    @Transactional
    public Rol registrar(Rol rol) {
        if (repository.existePorNombre(rol.getNombre())) {
            throw new NombreRolDuplicadoException(rol.getNombre());
        }
        return repository.guardar(rol);
    }

    @Transactional(readOnly = true)
    public Rol obtener(Long id) {
        return repository.buscarPorId(id)
                .orElseThrow(() -> new RolNoEncontradoException(id));
    }

    @Transactional(readOnly = true)
    public List<Rol> listar() {
        return repository.listarTodos();
    }

    @Auditable(entidad = "ROL", accion = "ACTUALIZAR")
    @Transactional
    public Rol actualizar(Long id, String nombre, String descripcion) {
        obtener(id);
        if (repository.existePorNombreEnOtroRol(nombre, id)) {
            throw new NombreRolDuplicadoException(nombre);
        }
        return repository.guardar(new Rol(id, nombre, descripcion));
    }

    @Auditable(entidad = "ROL", accion = "ELIMINAR")
    @Transactional
    public void eliminar(Long id) {
        obtener(id);
        if (repository.tieneUsuariosAsignados(id)) {
            throw new RolConUsuariosException(id);
        }
        repository.eliminar(id);
    }
}
