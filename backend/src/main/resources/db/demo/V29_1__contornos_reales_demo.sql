-- Contornos de ejemplo trazados sobre lotes reales de la imagen satelital (Montero y Warnes):
-- siguen caminos, cortinas de árboles y bordes de cultivo en vez de ser cuadrados encima del pueblo.
-- La superficie pasa a ser la del contorno. Solo cambia las parcelas que siguen con el contorno
-- cuadrado de V21_1 o sin contorno: si alguien ya dibujó el suyo, se respeta.
UPDATE agrocontrol.parcela p
SET contorno = v.contorno, latitud = v.lat, longitud = v.lng, area_ha = v.ha
FROM (VALUES
    ('Fundo San José', 'P-01', '[[-17.323458,-63.171258],[-17.321962,-63.166409],[-17.328108,-63.164649],[-17.329296,-63.170013],[-17.327657,-63.170614],[-17.325813,-63.171129]]', -17.326049, -63.169012, 40.00),
    ('Fundo San José', 'P-02', '[[-17.323867,-63.165872],[-17.323048,-63.158855],[-17.326838,-63.158212],[-17.328067,-63.164585]]', -17.325455, -63.161881, 32.80),
    ('Fundo Las Palmeras', 'P-01', '[[-17.395487,-63.17894],[-17.396019,-63.17379],[-17.397453,-63.168318],[-17.397944,-63.168383],[-17.402613,-63.173575],[-17.403227,-63.175077],[-17.401753,-63.177052],[-17.398722,-63.177652]]', -17.399152, -63.174098, 55.30),
    ('Fundo Las Palmeras', 'P-02', '[[-17.409267,-63.172932],[-17.404906,-63.166966],[-17.409062,-63.166795],[-17.412072,-63.17085]]', -17.408827, -63.169386, 25.50),
    ('Predio El Retiro', 'P-01', '[[-17.412195,-63.170722],[-17.409267,-63.166795],[-17.415716,-63.16673],[-17.415839,-63.167353],[-17.41674,-63.16761],[-17.416986,-63.16864],[-17.416126,-63.171644],[-17.414283,-63.171322]]', -17.414644, -63.168852, 29.90)
) AS v(predio, codigo, contorno, lat, lng, ha)
JOIN agrocontrol.predio pr ON pr.nombre = v.predio
WHERE p.id_predio = pr.id_predio AND p.codigo = v.codigo
  AND (p.contorno IS NULL OR p.contorno IN (
    '[[-17.330,-63.250],[-17.330,-63.244],[-17.336,-63.244],[-17.336,-63.250]]',
    '[[-17.330,-63.243],[-17.330,-63.238],[-17.335,-63.238],[-17.335,-63.243]]',
    '[[-17.405,-63.170],[-17.405,-63.163],[-17.411,-63.163],[-17.411,-63.170]]',
    '[[-17.512,-63.150],[-17.512,-63.144],[-17.518,-63.144],[-17.518,-63.150]]'));
