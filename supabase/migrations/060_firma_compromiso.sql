-- La firma que la casa traza con el dedo al aceptar su compromiso, en PNG
-- (data URL). Va junto a commitment_signatory, el nombre escrito.
alter table public.comercios add column if not exists commitment_signature text;

notify pgrst, 'reload schema';
