"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Building2, Loader2 } from "lucide-react";
import { getObras } from "@/services/obra";
import { ObraFormulario } from "./ObraFormulario";
import { ObrasTabla } from "./ObrasTabla";
import { AsignacionesObra } from "./AsignacionesObra";
import type { Obra } from "@/types";

type FiltroObras = "todas" | "activas" | "inactivas";

export function DatosObras() {
  const [obras, setObras] = useState<Obra[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seleccionada, setSeleccionada] = useState<Obra | null>(null);
  const [filtro, setFiltro] = useState<FiltroObras>("todas");
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;

    getObras(filtro)
      .then((data) => {
        if (activo) {
          setObras(data);
          setError(null);
          setSeleccionada((prev) => (prev ? data.find((o) => o.id_obra === prev.id_obra) ?? null : null));
        }
      })
      .catch((err: unknown) => {
        if (activo) {
          setObras([]);
          setError(
            err instanceof Error ? err.message : "Ocurrió un error inesperado.",
          );
        }
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [filtro]);

  const onEstadoCambiado = (obraActualizada: Obra) => {
    setObras((prev) => {
      const base = (prev ?? []).map((o) => (o.id_obra === obraActualizada.id_obra ? obraActualizada : o));
      const visible = base.filter((o) => {
        if (filtro === "activas") return o.activo;
        if (filtro === "inactivas") return !o.activo;
        return true;
      });
      return visible.sort((a, b) => a.nombre.localeCompare(b.nombre));
    });
    setSeleccionada((prev) => (prev?.id_obra === obraActualizada.id_obra ? obraActualizada : prev));
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/5 text-slate-900">
          <Building2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Obras
          </h1>
          <p className="text-sm text-slate-500">
            Registra obras y administra las asignaciones de su equipo.
          </p>
        </div>
      </header>

      <ObraFormulario
        onCreada={(obra) => {
          setObras((prev) => {
            const base = prev ?? [];
            if (filtro === "inactivas") return base;
            return [...base.filter((o) => o.id_obra !== obra.id_obra), obra].sort((a, b) =>
              a.nombre.localeCompare(b.nombre),
            );
          });
        }}
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-slate-700">Listado de obras</p>
          <select
            value={filtro}
            onChange={(e) => {
              setCargando(true);
              setError(null);
              setFiltro(e.target.value as FiltroObras);
            }}
            aria-label="Filtrar obras por estatus"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 sm:w-56"
          >
            <option value="activas">Activas</option>
            <option value="inactivas">Dadas de baja</option>
            <option value="todas">Todas</option>
          </select>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {cargando ? "Cargando obras..." : `${obras?.length ?? 0} obra${(obras?.length ?? 0) === 1 ? "" : "s"}`}
        </p>
      </section>

      {cargando ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2
            className="h-6 w-6 animate-spin text-slate-400"
            aria-hidden="true"
          />
        </div>
      ) : null}

      {!cargando && error ? (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {!cargando && !error ? (
        <ObrasTabla
          obras={obras ?? []}
          obraSeleccionada={seleccionada?.id_obra ?? null}
          onSeleccionar={(obra) =>
            setSeleccionada((prev) =>
              prev?.id_obra === obra.id_obra ? null : obra,
            )
          }
          onEstadoCambiado={onEstadoCambiado}
        />
      ) : null}

      {!cargando && !error && seleccionada ? (
        <section className="space-y-6">
          <AsignacionesObra key={seleccionada.id_obra} obra={seleccionada} />
        </section>
      ) : null}
    </div>
  );
}
