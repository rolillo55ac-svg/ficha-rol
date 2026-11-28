-- 067: cuenta_existe (065) escribe el evento 'cuenta_check' y la restricción de access_log no lo admitía:
-- la función fallaba siempre y el aviso de «cuenta en otra partida» nunca salía. Se añade ese valor.
-- Deshacer: repetir sin 'cuenta_check' (solo si no hay filas con ese evento).
BEGIN;
ALTER TABLE public.access_log DROP CONSTRAINT IF EXISTS access_log_evento;
ALTER TABLE public.access_log ADD CONSTRAINT access_log_evento CHECK (evento = ANY (ARRAY['login_ok','login_fail','logout','sesion_inicio','sesion_fin','cuenta_creada','cuenta_desactivada','cuenta_reactivada','password_cambiada','cuenta_check']));
COMMIT;
