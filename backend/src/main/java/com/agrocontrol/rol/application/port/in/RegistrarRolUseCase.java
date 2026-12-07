package com.agrocontrol.rol.application.port.in;

import com.agrocontrol.rol.domain.Rol;

/** Puerto de entrada: registrar un rol nuevo. */
public interface RegistrarRolUseCase {
    Rol registrar(Rol rol);
}

