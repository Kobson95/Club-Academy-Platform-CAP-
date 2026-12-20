"use client";

import { FormEvent, useState } from "react";
import { AlertCircle, Loader2, Lock, Mail, Shield, ShieldCheck } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";

interface Props {
  onAuthenticated: () => void | Promise<void>;
  externalError?: string | null;
}

export function LoginScreen({ onAuthenticated, externalError }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabaseReady =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Supabase-omgevingsvariabelen ontbreken (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)."
      );
      return;
    }

    setSubmitting(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSubmitting(false);

    if (signInError) {
      setError("Inloggen mislukt. Controleer je e-mailadres en wachtwoord.");
      return;
    }

    await onAuthenticated();
  };

  const visibleError = error || externalError;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-2 bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* Linker branding-paneel */}
        <div className="bg-[#0F172A] text-white p-8 lg:p-10 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#10B981] text-[#0F172A] flex items-center justify-center">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <div className="font-bold text-lg leading-none">CAP Academy</div>
                <div className="text-xs text-slate-400 mt-1">Club Academy Platform</div>
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">
                Jeugdopleiding op topniveau.
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Veilig platform voor trainers en TVJO: aanwezigheid, offici&euml;le Voetbal
                Vlaanderen-thema&apos;s, trainingsfiches en speleropvolging afgeschermd per club en
                ploeg.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800 space-y-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#10B981]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Beveiligd met Supabase Auth &amp; Row Level Security</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Publieke registratie staat uit. Alleen accounts die door de clubbeheerder zijn
              uitgenodigd en gekoppeld krijgen toegang.
            </p>
          </div>
        </div>

        {/* Rechter inlogformulier */}
        <div className="p-8 lg:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Inloggen</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Meld je aan met je persoonlijke clubaccount.
            </p>
          </div>

          {!supabaseReady && (
            <div className="mb-4 text-xs text-amber-800 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-200 border border-amber-200 dark:border-amber-900 rounded-xl p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Let op: de publieke Supabase-variabelen staan nog niet in deze omgeving. Controleer
                Vercel &rarr; Environment Variables.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="cap-login-email"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
              >
                E-mailadres
              </label>
              <div className="relative">
                <input
                  id="cap-login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="naam@club.be"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
            </div>

            <div>
              <label
                htmlFor="cap-login-password"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Wachtwoord
              </label>
              <div className="relative">
                <input
                  id="cap-login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
            </div>

            {visibleError && (
              <div className="text-xs text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl p-3 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{visibleError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !supabaseReady}
              className="w-full py-3 rounded-xl bg-[#10B981] hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed text-[#0F172A] font-bold text-sm transition shadow-sm inline-flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Aanmelden...
                </>
              ) : (
                "Aanmelden"
              )}
            </button>
          </form>

          <p className="text-[11px] text-slate-400 mt-6">
            Wachtwoord vergeten of toegang nodig? Vraag je clubbeheerder om een reset of
            uitnodiging.
          </p>
        </div>
      </div>
    </div>
  );
}
