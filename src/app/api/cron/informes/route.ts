import { NextRequest, NextResponse } from "next/server";
import { createElement } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { mesDeParis } from "@/lib/credito";
import { firmarInforme } from "@/lib/enlace-informe";
import { informeCreador, nombreDelMes, pdfInformeCreador } from "@/lib/informe-creador";
import { esCorreoDePrueba } from "@/lib/recordatorios";
import { enviarCorreo } from "@/lib/emails";
import { InformeMaison, InformeStoryteller } from "@/emails/informes";
import { GET as pdfDeCasa } from "@/app/api/maison/report/pdf/route";
import { GET as informeDeCasa } from "@/app/api/maison/report/route";
import { LAUNCH_AT } from "@/lib/launch";

export const maxDuration = 60;

/**
 * El informe del mes anterior, por correo, con el PDF adjunto (Natalia,
 * 2026-12-12): a cada storyteller que hizo visitas y a cada casa firmada.
 *
 * La llama GitHub Actions los días 1, 2 y 3 de cada mes con el CRON_SECRET.
 * Cada envío se apunta en informes_enviados (migración 061), así que la del
 * día 2 solo manda lo que la del día 1 no llegó a mandar, y nunca dos veces.
 * Para caber en el tiempo de Vercel, cada pasada se corta a los 45 segundos.
 * Y no envía nada hasta el lanzamiento (LAUNCH_AT).
 */
export async function GET(request: NextRequest) {
  const secreto = process.env.CRON_SECRET?.replace(/\s+/g, "");
  if (!secreto) return NextResponse.json({ error: "CRON_SECRET no configurado." }, { status: 500 });
  const recibida = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").replace(/\s+/g, "");
  if (recibida !== secreto) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const inicio = Date.now();
  const queda = () => Date.now() - inicio < 45000;
  const admin = createAdminClient();

  // El mes anterior al de hoy en París; ?month= para rehacer uno a mano.
  const hoy = mesDeParis(new Date());
  const [a, m] = hoy.split("-").map(Number);
  const anterior = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
  const pedido = request.nextUrl.searchParams.get("month") ?? "";
  const mes = /^\d{4}-\d{2}$/.test(pedido) ? pedido : anterior;

  // Nada sale antes del lanzamiento (Natalia, 2026-12-12: "los emails no
  // salen hasta que la app no esté funcionando"). Se abre solo el día que
  // LAUNCH_AT (src/lib/launch.ts) tenga fecha, y solo para los meses que
  // terminan después: el primer informe es el del mes del lanzamiento.
  const [anioMes, numMes] = mes.split("-").map(Number);
  const finDelMes = Date.UTC(anioMes, numMes, 1);
  if (!LAUNCH_AT || finDelMes <= LAUNCH_AT.getTime()) {
    return NextResponse.json({ mes, omitido: "Antes del lanzamiento: no se envía nada." });
  }

  const { data: hechos, error: sinTabla } = await admin.from("informes_enviados").select("destino").eq("mes", mes);
  if (sinTabla) {
    return NextResponse.json({ error: "Falta la migración 061 (informes_enviados). No se envía nada." }, { status: 500 });
  }
  const yaEnviado = new Set((hechos ?? []).map((h) => h.destino as string));
  const apuntar = (destino: string) => admin.from("informes_enviados").insert({ destino, mes });
  const resultado = { mes, storytellers: 0, casas: 0, fallos: 0, pendientes: false };
  const nombreMes = nombreDelMes(mes, "fr");

  // ── Storytellers: los que hicieron al menos una visita ese mes ────────────
  const [anio, num] = mes.split("-").map(Number);
  const { data: visitas } = await admin
    .from("reservations")
    .select("creator_id, slot_start")
    .eq("status", "completed")
    .gte("slot_start", new Date(Date.UTC(anio, num - 1, 1) - 86400000).toISOString())
    .lt("slot_start", new Date(Date.UTC(anio, num, 1) + 86400000).toISOString());
  const creadores = [
    ...new Set((visitas ?? []).filter((v) => mesDeParis(v.slot_start as string) === mes).map((v) => v.creator_id as string)),
  ];

  for (const id of creadores) {
    const destino = `creador:${id}`;
    if (yaEnviado.has(destino)) continue;
    if (!queda()) {
      resultado.pendientes = true;
      break;
    }
    try {
      const d = await informeCreador(admin, id, mes);
      if (!d || d.totales.visitas === 0 || esCorreoDePrueba(d.email)) {
        await apuntar(destino);
        continue;
      }
      const { bytes, archivo } = await pdfInformeCreador(d, "fr");
      await enviarCorreo(
        d.email as string,
        `Votre mois de ${nombreMes} · Curato`,
        createElement(InformeStoryteller, {
          firstName: d.nombre.startsWith("@") ? "" : d.nombre.split(" ")[0],
          mes: nombreMes,
          visitas: d.totales.visitas,
          casas: d.totales.casas,
          stories: d.totales.stories,
          cuentas: d.totales.cuentas.toLocaleString("fr-FR"),
        }),
        [{ filename: archivo, content: Buffer.from(bytes).toString("base64"), content_type: "application/pdf" }]
      );
      await apuntar(destino);
      resultado.storytellers++;
    } catch (err) {
      console.error(`[informes] storyteller ${id}:`, err);
      resultado.fallos++;
    }
  }

  // ── Casas firmadas ────────────────────────────────────────────────────────
  const { data: casas } = await admin
    .from("comercios")
    .select("id, name, email")
    .eq("stage", "activo")
    .not("commitment_accepted_at", "is", null);

  for (const c of casas ?? []) {
    const destino = `casa:${c.id}`;
    if (yaEnviado.has(destino) || resultado.pendientes) continue;
    if (!queda()) {
      resultado.pendientes = true;
      break;
    }
    try {
      const email = (c.email as string | null) ?? null;
      if (esCorreoDePrueba(email)) {
        await apuntar(destino);
        continue;
      }
      const token = firmarInforme(c.id as string, mes);

      // El mismo PDF que la casa descarga en su espacio, con el enlace firmado.
      const urlPdf = new URL("/api/maison/report/pdf", request.url);
      urlPdf.searchParams.set("month", mes);
      urlPdf.searchParams.set("lang", "fr");
      urlPdf.searchParams.set("t", token);
      const pdf = await pdfDeCasa(new NextRequest(urlPdf));
      if (!pdf.ok) throw new Error(`PDF ${pdf.status}`);
      const bytes = Buffer.from(await pdf.arrayBuffer());

      // Las cifras del cuerpo, del mismo informe.
      const urlJson = new URL("/api/maison/report", request.url);
      urlJson.searchParams.set("month", mes);
      urlJson.searchParams.set("t", token);
      const d = (await (await informeDeCasa(new NextRequest(urlJson))).json()) as {
        visits: number;
        guaranteed: number;
        reach?: { accounts: number };
      };

      const slug = String(c.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\w]+/g, "-");
      await enviarCorreo(
        email as string,
        `Rapport de ${nombreMes} · ${c.name} · Curato`,
        createElement(InformeMaison, {
          maison: String(c.name),
          mes: nombreMes,
          visitas: d.visits,
          garantizadas: d.guaranteed,
          cuentas: (d.reach?.accounts ?? 0).toLocaleString("fr-FR"),
        }),
        [{ filename: `curato-rapport-${mes}-${slug}.pdf`, content: bytes.toString("base64"), content_type: "application/pdf" }]
      );
      await apuntar(destino);
      resultado.casas++;
    } catch (err) {
      console.error(`[informes] casa ${c.id}:`, err);
      resultado.fallos++;
    }
  }

  return NextResponse.json(resultado);
}
