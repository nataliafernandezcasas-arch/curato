-- 059 · Mensajería entre una casa y un storyteller (Natalia, 2026-12-03)
--
-- « Inviter à nouveau » abre ahora una conversación: la casa y el storyteller
-- hablan de si vuelve y cuándo, y la casa propone una fecha dentro del chat.
-- Si el storyteller la acepta, la visita queda confirmada directamente.
--
-- La conversación se cierra después de esa visita, o tras 14 días sin
-- mensajes si no llega a haber visita (src/lib/mensajeria.ts). El cierre se
-- calcula al leer; closed_at solo guarda el momento en que se vio cerrada.
--
-- Como las invitaciones (057), solo se lee con la clave de servicio: RLS sin
-- políticas cierra las tablas a los clientes.
CREATE TABLE IF NOT EXISTS conversaciones (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comercio_id     UUID NOT NULL REFERENCES comercios(id) ON DELETE CASCADE,
  creator_id      UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- La visita que salió de esta conversación, cuando se acepta una propuesta.
  reservation_id  UUID REFERENCES reservations(id) ON DELETE SET NULL,
  closed_at       TIMESTAMPTZ,
  -- Hasta cuándo ha leído cada lado: lo posterior cuenta como no leído.
  casa_leido_at     TIMESTAMPTZ,
  creador_leido_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS conversaciones_casa_idx ON conversaciones (comercio_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS conversaciones_creador_idx ON conversaciones (creator_id, last_message_at DESC);
ALTER TABLE conversaciones ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS mensajes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversacion_id  UUID NOT NULL REFERENCES conversaciones(id) ON DELETE CASCADE,
  -- 'casa', 'creador', o 'curato' para las líneas que escribe el sistema
  -- (« Visite confirmée pour jeudi 10 à 19:30 »).
  autor            TEXT NOT NULL CHECK (autor IN ('casa', 'creador', 'curato')),
  cuerpo           TEXT NOT NULL DEFAULT '',
  -- Una propuesta de fecha de la casa. Sin slot_start, es un mensaje normal.
  slot_start       TIMESTAMPTZ,
  party_size       INTEGER CHECK (party_size IS NULL OR party_size BETWEEN 1 AND 10),
  nights           INTEGER CHECK (nights IS NULL OR nights BETWEEN 1 AND 30),
  propuesta_estado TEXT CHECK (propuesta_estado IS NULL OR propuesta_estado IN ('pendiente', 'aceptada', 'rechazada', 'anulada')),
  -- El correo de « message non lu » ya salió para este mensaje.
  correo_at        TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mensajes_conversacion_idx ON mensajes (conversacion_id, created_at);
CREATE INDEX IF NOT EXISTS mensajes_sin_correo_idx ON mensajes (created_at) WHERE correo_at IS NULL;
ALTER TABLE mensajes ENABLE ROW LEVEL SECURITY;

-- Las tablas creadas desde el editor de Supabase no dan permisos a la clave de
-- servicio (como en la 038): sin esto, el servidor recibe «permission denied».
GRANT ALL ON conversaciones TO service_role;
GRANT ALL ON mensajes TO service_role;
-- La de las invitaciones (057) tenía el mismo problema: las invitaciones no se
-- guardaban y la tarjeta « Elles vous réinvitent » nunca salía.
GRANT ALL ON maison_invitaciones TO service_role;
