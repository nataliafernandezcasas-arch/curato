-- 061: el informe mensual por correo (Natalia, 2026-12-12).
--
-- El día 1 de cada mes, /api/cron/informes manda a cada storyteller con visitas
-- y a cada casa firmada el PDF del mes anterior. Esta tabla apunta lo enviado,
-- para que una segunda pasada (la del día 2, o una manual) no lo repita.
-- Sin ella la tarea no envía nada: más vale un mes sin informe que dos iguales.

create table if not exists public.informes_enviados (
  destino text not null,          -- "creador:<id>" o "casa:<id>"
  mes text not null,              -- "2026-11"
  enviado_at timestamptz not null default now(),
  primary key (destino, mes)
);

alter table public.informes_enviados enable row level security;
-- Sin políticas: solo la clave de servicio (la tarea) la lee y la escribe.
-- En este proyecto las tablas nuevas no traen permisos para service_role.
grant select, insert on public.informes_enviados to service_role;
