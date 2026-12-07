package com.agrocontrol.rol.application.port.in;

/** Puerto de entrada: eliminar un rol sin usuarios. */
public interface EliminarRolUseCase {
    void eliminar(Long id);
}

