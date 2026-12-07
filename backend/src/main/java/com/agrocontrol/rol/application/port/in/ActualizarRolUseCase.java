package com.agrocontrol.rol.application.port.in;

import com.agrocontrol.rol.domain.Rol;

/** Puerto de entrada: cambiar nombre y descripción de un rol. */
public interface ActualizarRolUseCase {
    Rol actualizar(Long id, String nombre, String descripcion);
}
