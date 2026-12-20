"use client";

import { UserCheck, Users } from "lucide-react";
import { Role } from "@/lib/types";

interface Props {
  role: Role;
  onChange: (role: Role) => void;
}

export function RoleSwitcher({ role, onChange }: Props) {
  return (
    <div className="inline-flex rounded-lg bg-slate-800 p-1 text-xs font-medium">
      <button
        type="button"
        onClick={() => onChange("trainer")}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
          role === "trainer"
            ? "bg-[#10B981] text-[#0F172A] font-semibold"
            : "text-slate-300 hover:text-white"
        }`}
      >
        <Users className="w-3.5 h-3.5" />
        Trainer
      </button>
      <button
        type="button"
        onClick={() => onChange("tvjo")}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
          role === "tvjo"
            ? "bg-[#10B981] text-[#0F172A] font-semibold"
            : "text-slate-300 hover:text-white"
        }`}
      >
        <UserCheck className="w-3.5 h-3.5" />
        TVJO
      </button>
    </div>
  );
}
