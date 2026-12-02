-- Cómo se enteró de Curato quien candidata (Natalia, 2026-12-02). Un texto
-- corto: la opción elegida («Instagram», «Un ami»…) o, si eligió «Autre»,
-- lo que escribió. Opcional, para storytellers y para casas.
ALTER TABLE applications ADD COLUMN IF NOT EXISTS heard_from TEXT;

-- Y las capturas de sus estadísticas de Instagram (audiencia, ciudades,
-- alcance de stories). Mismo bucket privado que el portfolio, pero en su
-- propia columna: son datos para el admin y no deben acabar en el dossier
-- que ve una casa, que lee portfolio_paths.
ALTER TABLE applications ADD COLUMN IF NOT EXISTS stats_paths TEXT[];
