"use client";

import { BandejaPendientes } from "@/components/dashboard/bandeja-pendientes";
import { TableroObra } from "@/components/dashboard/tablero-obra";
import { useObra } from "@/providers/obra-provider";
import { useSupabaseSession } from "@/providers/supabase-provider";

export function DashboardHome() {
  const { obraActiva, loadingObras } = useObra();
  const { rol } = useSupabaseSession();
  const nombreObra = obraActiva?.nombre ?? "Obra seleccionada";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-slate-500">Centro de trabajo</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          Revisa lo que requiere tu atención y el estado global de la obra activa.
        </p>
      </div>

      <BandejaPendientes />

      {obraActiva ? (
        <TableroObra idObra={obraActiva.id_obra} nombreObra={nombreObra} rol={rol ?? null} />
      ) : loadingObras ? null : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-900">Selecciona una obra</p>
          <p className="mt-1 text-sm text-slate-500">El tablero global aparecerá cuando haya una obra activa en el contexto.</p>
        </div>
      )}
    </div>
  );
}
