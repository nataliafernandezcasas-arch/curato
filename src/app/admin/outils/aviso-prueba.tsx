"use client";

import { useState } from "react";
import { Bell } from "iconoir-react";

type Resultado = {
  configurado: boolean;
  aparatos: number;
  respuestas: { canal: string; estado: number; motivo: string }[];
};

/** Lo que pasó, dicho en claro. */
function explicar(r: Resultado): { ok: boolean; texto: string } {
  if (!r.configurado) return { ok: false, texto: "Les clés Apple (APNs) ne sont pas installées sur le serveur : aucune notification ne peut partir." };
  if (r.aparatos === 0)
    return {
      ok: false,
      texto: "Aucun téléphone enregistré pour ce compte. Ouvrez l'app Curato sur l'iPhone avec ce compte et acceptez les notifications.",
    };
  if (r.respuestas.some((x) => x.estado === 200))
    return { ok: true, texto: "Envoyée. Si rien n'arrive, regardez Réglages, Notifications, Curato sur l'iPhone." };
  const detalle = r.respuestas.map((x) => `${x.estado || "sans réponse"} ${x.motivo}`.trim()).join(" · ");
  return { ok: false, texto: `Apple a refusé l'envoi : ${detalle || "sans réponse"}.` };
}

export function AvisoPrueba() {
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);

  async function probar() {
    setEnviando(true);
    setResultado(null);
    try {
      const r = await fetch("/api/admin/aviso-prueba", { method: "POST" });
      setResultado(r.ok ? explicar(await r.json()) : { ok: false, texto: "Le test n'a pas pu partir. Réessayez." });
    } catch {
      setResultado({ ok: false, texto: "Le test n'a pas pu partir. Réessayez." });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="py-bloque">
      <button
        type="button"
        onClick={probar}
        disabled={enviando}
        className="flex min-h-14 w-full items-center gap-fila text-left transition-colors duration-200 ease-curato hover:text-accent disabled:opacity-60"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center text-accent">
          <Bell width={20} height={20} strokeWidth={1.15} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-corps text-text-primary">{enviando ? "Envoi…" : "Envoyer une notification test"}</span>
          <span className="block text-legende text-text-secondary">À votre téléphone</span>
        </span>
      </button>
      {resultado && (
        <p className={`pb-bloque pl-10 text-legende ${resultado.ok ? "text-sauge-vif" : "text-copper-vif"}`}>
          {resultado.texto}
        </p>
      )}
    </div>
  );
}
