import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Un enlace firmado al informe mensual de una casa.
 *
 * En la app, el botón del PDF abre Safari (target="_blank" sale del WebView),
 * y Safari no tiene la sesión de la app: el informe contestaba «Non
 * authentifié». Con la firma, el enlace vale por sí solo para esa casa y ese
 * mes durante 24 horas, en la app, en Safari o reenviado.
 *
 * Solo en el servidor: la clave es la de servicio de Supabase.
 */
const VIGENCIA_MS = 24 * 60 * 60 * 1000;

function clave(): string {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!k) throw new Error("SUPABASE_SERVICE_ROLE_KEY missing");
  return k;
}

function firma(datos: string, k: string): string {
  return createHmac("sha256", `informe-pdf:${k}`).update(datos).digest("base64url");
}

export function firmarInforme(maisonId: string, mes: string, ahora = Date.now(), k = clave()): string {
  const datos = `${maisonId}.${mes}.${ahora + VIGENCIA_MS}`;
  return `${Buffer.from(datos).toString("base64url")}.${firma(datos, k)}`;
}

/** La casa del enlace si la firma es buena, es de ese mes y no ha caducado. */
export function leerInforme(token: string, mes: string, ahora = Date.now(), k = clave()): string | null {
  const [cuerpo, sello] = token.split(".");
  if (!cuerpo || !sello) return null;
  const datos = Buffer.from(cuerpo, "base64url").toString();
  const esperado = Buffer.from(firma(datos, k));
  const recibido = Buffer.from(sello);
  if (esperado.length !== recibido.length || !timingSafeEqual(esperado, recibido)) return null;
  const [maisonId, mesFirmado, caduca] = datos.split(".");
  if (!maisonId || mesFirmado !== mes || !(Number(caduca) > ahora)) return null;
  return maisonId;
}
