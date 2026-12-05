-- Punto exacto del problema, marcado en el mapa del celular al reportarlo.
-- Si no hay, el mapa sigue usando el GPS de la foto o el centro de la parcela.
ALTER TABLE agrocontrol.incidencia
    ADD COLUMN latitud numeric(9,6),
    ADD COLUMN longitud numeric(9,6),
    ADD CONSTRAINT incidencia_punto_completo CHECK ((latitud IS NULL) = (longitud IS NULL)),
    ADD CONSTRAINT incidencia_punto_valido CHECK (latitud IS NULL OR (latitud BETWEEN -90 AND 90 AND longitud BETWEEN -180 AND 180));
