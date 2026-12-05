package com.agrocontrol.usuario.infrastructure.adapter.in.web.dto;

import jakarta.validation.constraints.Size;

public record DesactivarUsuarioRequest(
        @Size(max = 120, message = "El motivo admite hasta 120 caracteres.") String motivo) {
}
