package com.agrocontrol.rol.application.port.in;

import com.agrocontrol.rol.domain.Rol;

import java.util.List;

/** Puerto de entrada: buscar un rol o listarlos. */
public interface ConsultarRolUseCase {
    Rol obtener(Long id);

    List<Rol> listar();
}
