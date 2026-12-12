import { ArrowLeft, LogOut, QrCode, ShieldCheck, UserPlus } from "iconoir-react";
import { AdminFila, AdminGrupo, AdminTitulo } from "../fila";
import AdminLangSwitcher from "../lang-switcher";
import { AvisoPrueba } from "./aviso-prueba";

const I = { width: 20, height: 20, strokeWidth: 1.15 };

/**
 * La pestaña Tools de la barra del admin (Natalia, 2026-12-12): lo que antes
 * vivía en el menú de arriba, más el idioma y salir.
 */
export default function AdminOutilsPage() {
  return (
    <main className="mx-auto max-w-[560px] px-pagina py-seccion">
      <AdminTitulo kicker="Curato · Admin" titulo="Tools" />
      <AdminGrupo>
        <AdminFila href="/admin/nuevo" icono={<UserPlus {...I} />} label="Nouveau membre" detalle="Storyteller, maison ou recruiter" />
        <AdminFila href="/admin/qr" icono={<QrCode {...I} />} label="Invitation QR" />
        <AdminFila href="/admin/administradores" icono={<ShieldCheck {...I} />} label="Administrateurs" />
        <AvisoPrueba />
      </AdminGrupo>

      <AdminGrupo titulo="Compte">
        <div className="flex min-h-14 items-center justify-between gap-fila py-bloque">
          <span className="text-corps text-text-primary">Langue</span>
          <AdminLangSwitcher />
        </div>
        <AdminFila href="/dashboard" icono={<ArrowLeft {...I} />} label="Retour à l'app" />
        <form action="/api/admin/logout" method="post">
          <button
            type="submit"
            className="flex min-h-14 w-full items-center gap-fila py-bloque text-left transition-colors duration-200 ease-curato hover:text-accent"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center text-accent">
              <LogOut {...I} />
            </span>
            <span className="text-corps text-text-primary">Se déconnecter de l&apos;admin</span>
          </button>
        </form>
      </AdminGrupo>
    </main>
  );
}
