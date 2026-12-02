"use client";

import { useNativePlatform } from "@/lib/native/use-native";
import { useEffect, useState } from "react";
import { Eye, EyeSlash } from "@/components/member/iconos";
import { useLang } from "@/lib/i18n/LanguageContext";
import { translations } from "@/lib/i18n/translations";
import { COMUN } from "@/lib/i18n/comun";
import Link from "next/link";
import { AuthShell } from "@/components/member/auth-shell";
import { Button } from "@/components/member/button";
import { Field } from "@/components/member/field";

export default function SignInPage() {
  const { lang } = useLang();
  const t = translations[lang].signIn;

  const [mode, setMode] = useState<"signin" | "reset">("signin");
  const [handle, setHandle] = useState("");
  const [password, setPassword] = useState("");
  // Inside the app the marketing site is not a place to go: the member is
  // already a member, and that page is the shop window.
  const native = useNativePlatform();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  // La clave del error, no el texto: si cambia el idioma, el error cambia con él.
  const [error, setError] = useState<"" | "errorPassword" | "errorConnection" | "errorNotApproved">("");
  // Quien entra sin cuenta de miembro aprobada vuelve aquí con
  // ?error=not_approved. Antes el formulario salía vacío, sin explicación.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "not_approved") setError("errorNotApproved");
  }, []);
  const [resetSent, setResetSent] = useState(false);

  // El login se hace en el servidor: el handle se traduce a correo allí y el
  // correo no viaja al navegador. Antes había un paso previo que devolvía el
  // correo de cualquier handle a quien lo pidiera, sin sesión.
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: handle, password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // Un solo mensaje: decir "ese handle no existe" es decir quién está en
        // el club.
        setError(res.status === 401 ? "errorPassword" : "errorConnection");
        setLoading(false);
        return;
      }

      // El botón sigue en «cargando» hasta que llega el tablero: antes se
      // reactivaba antes de salir y se podía pulsar otra vez.
      window.location.href = data.forcePasswordChange ? "/auth/change-password" : "/dashboard";
    } catch {
      setError("errorConnection");
      setLoading(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // Reset email is sent via our own endpoint (Resend), not Supabase's
      // rate-limited built-in mailer. Always show the same confirmation so we
      // don't leak which accounts exist.
      await fetch("/api/auth/reset-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle }),
      });
      setResetSent(true);
    } catch {
      setError("errorConnection");
    } finally {
      setLoading(false);
    }
  }

  function switchMode(next: "signin" | "reset") {
    setMode(next);
    setError("");
    setResetSent(false);
  }

  return (
    <AuthShell
      intro
      title={mode === "reset" ? t.resetTitle : t.title}
      subtitle={mode === "reset" ? t.resetSubtitle : t.subtitle}
      footer={
        mode === "signin" ? (
          <>
            {!native && (
              <>
                {t.notMember}{" "}
                <Link href="/storytellers" className="text-accent transition-colors hover:text-text-primary">
                  {t.requestInvite}
                </Link>
                <br />
              </>
            )}
            {t.haveCode}{" "}
            <Link href="/auth/access" className="text-accent transition-colors hover:text-text-primary">
              {t.useCode}
            </Link>
          </>
        ) : undefined
      }
    >
      {mode === "reset" && resetSent ? (
        <div className="space-y-rango">
          {/* La misma frase exista la cuenta o no: decir "no existe" sería
              contar quién es miembro a quien pregunte. */}
          <p className="border-l border-accent/40 pl-fila text-corps text-text-primary">{t.resetSent}</p>
          <button
            onClick={() => switchMode("signin")}
            className="min-h-11 text-capitale uppercase tracking-capitale text-accent transition-colors hover:text-text-primary"
          >
            {t.backToSignIn}
          </button>
        </div>
      ) : (
        <form onSubmit={mode === "reset" ? handleReset : handleSubmit} className="space-y-rango">
          <Field
            label={t.handleLabel}
            type="text"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            required
            placeholder={t.handlePlaceholder}
          />

          {mode === "signin" && (
            <div>
              <div className="relative">
                <Field
                  label={t.passwordLabel}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? COMUN[lang].hide : COMUN[lang].show}
                  className="absolute bottom-2 right-0 text-text-muted transition-colors hover:text-accent"
                >
                  {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => switchMode("reset")}
                className="mt-bloque min-h-11 text-capitale uppercase tracking-capitale text-text-muted transition-colors hover:text-accent"
              >
                {t.forgotPassword}
              </button>
            </div>
          )}

          {error && (
            <p className="border-l-2 border-burgundy-vif pl-fila text-legende text-text-primary">{t[error]}</p>
          )}

          <Button type="submit" full disabled={loading}>
            {mode === "reset"
              ? loading
                ? t.resetSending
                : t.resetSubmit
              : loading
              ? t.submitting
              : t.submitBtn}
          </Button>

          {mode === "reset" && (
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className="min-h-11 w-full text-center text-capitale uppercase tracking-capitale text-text-muted transition-colors hover:text-accent"
            >
              {t.backToSignIn}
            </button>
          )}
        </form>
      )}
    </AuthShell>
  );
}
