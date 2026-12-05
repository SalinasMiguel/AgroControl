-- V29: por qué está inactiva una persona (vacaciones, problema médico, permiso...). Al reactivarla se borra.
ALTER TABLE agrocontrol.trabajador ADD COLUMN motivo_inactividad varchar(120);
ALTER TABLE agrocontrol.usuario ADD COLUMN motivo_inactividad varchar(120);

-- V1 apaga row_security en la sesión que migra y esa conexión vuelve al pool: en una instalación nueva,
-- las consultas que la recibían respondían 500 hasta reiniciar.
SET row_security = on;
