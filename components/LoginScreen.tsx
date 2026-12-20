"use client";

import { useState } from "react";
import { ArrowRight, Lock, Shield, UserCheck, Users } from "lucide-react";
import { DEMO_ACCOUNTS } from "@/lib/seed";
import { UserAccount } from "@/lib/types";

interface Props {
  onLogin: (user: UserAccount) => void;
}

export function LoginScreen({ onLogin }: Props) {
  const [email, setEmail] = useState("u15@clubcap.be");
  const [password, setPassword] = useState("demo");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = DEMO_ACCOUNTS.find(
      (acc) => acc.email.toLowerCase() === email.trim().toLowerCase() && acc.password === password
    );
    if (!found) {
      setError("Ongeldige gegevens. Gebruik een van de demo-accounts hiernaast (wachtwoord: demo).");
      return;
    }
    setError("");
    onLogin(found);
  };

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
                Razendsnelle aanwezigheid, officiële Voetbal Vlaanderen-thema&apos;s, trainingsfiches en clubbrede opvolging voor TVJO &amp; trainers.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800 space-y-2">
            <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
              Snelle demo-login (1 klik)
            </div>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onLogin(acc)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 text-left transition group"
                >
                  <div className="flex items-center gap-2.5">
                    {acc.role === "tvjo" ? (
                      <UserCheck className="w-4 h-4 text-[#10B981]" />
                    ) : (
                      <Users className="w-4 h-4 text-sky-400" />
                    )}
                    <div>
                      <div className="text-xs font-semibold text-white">{acc.name}</div>
                      <div className="text-[11px] text-slate-400">{acc.title}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#10B981] transition" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Rechter inlogformulier */}
        <div className="p-8 lg:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-xl font-bold">Inloggen</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Meld je aan met je clubaccount.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                E-mailadres
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Wachtwoord
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
            </div>

            {error && (
              <div className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl p-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-[#0F172A] font-bold text-sm transition shadow-sm"
            >
              Aanmelden
            </button>
          </form>

          <p className="text-[11px] text-slate-400 mt-6">
            Klaar voor Supabase Auth: elke rol krijgt automatisch toegang tot zijn eigen ploeg(en) of het clubbrede TVJO-dashboard.
          </p>
        </div>
      </div>
    </div>
  );
}
