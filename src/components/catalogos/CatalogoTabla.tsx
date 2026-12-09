"use client";

import { Pencil, Trash2 } from "lucide-react";
import type { ConceptoConPartida } from "@/types";
import { formatearMoneda } from "@/lib/format";

const ENCABEZADOS = [
  "Clave Partida",
  "Clave Concepto",
  "Descripción",
  "Unidad",
  "Cantidad",
  "P.U.",
  "Importe",
] as const;

interface CatalogoTablaProps {
  titulo: string;
  conceptos: ConceptoConPartida[];
  puedeGestionar?: boolean;
  onEditar?: (concepto: ConceptoConPartida) => void;
  onEliminar?: (concepto: ConceptoConPartida) => void;
}

export function CatalogoTabla({
  titulo,
  conceptos,
  puedeGestionar = false,
  onEditar,
  onEliminar,
}: CatalogoTablaProps) {
  if (conceptos.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">{titulo}</h2>
        <p className="mt-3 text-sm text-slate-500">
          No hay conceptos registrados en esta categoría.
        </p>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-4">
        <h2 className="font-semibold text-slate-900">{titulo}</h2>
        <span className="text-xs font-medium text-slate-400">
          {conceptos.length} concepto{conceptos.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="w-full overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-[900px] divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              {ENCABEZADOS.map((encabezado) => (
                <th
                  key={encabezado}
                  className="whitespace-nowrap px-4 py-2 text-left font-medium uppercase tracking-wide text-slate-400"
                >
                  {encabezado}
                </th>
              ))}
              {puedeGestionar ? (
                <th className="whitespace-nowrap whitespace-nowrap px-4 py-2 text-right font-medium uppercase tracking-wide text-slate-400">
                  Acciones
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {conceptos.map((concepto) => (
              <tr key={concepto.id_concepto} className="hover:bg-slate-50/60">
                <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                  {concepto.partida_clave ?? "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                  <div className="flex items-center gap-2">
                    <span>{concepto.clave}</span>
                    {(concepto.conteo_estimaciones ?? 0) > 0 ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700" title={`Usado en ${concepto.conteo_estimaciones} estimación(es)`}>
                        En {concepto.conteo_estimaciones} est.
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="max-w-xs px-4 py-3 text-slate-600">
                  {concepto.descripcion}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                  {concepto.unidad_medida}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-600">
                  {concepto.cantidad}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-600">
                  {formatearMoneda(concepto.precio_unitario)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                  {formatearMoneda(concepto.importe_total)}
                </td>
                {puedeGestionar ? (
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onEditar?.(concepto)}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                        aria-label={`Editar concepto ${concepto.clave}`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => (concepto.conteo_estimaciones ?? 0) > 0 || concepto.tiene_estimaciones ? undefined : onEliminar?.(concepto)}
                        disabled={(concepto.conteo_estimaciones ?? 0) > 0 || Boolean(concepto.tiene_estimaciones)}
                        title={(concepto.conteo_estimaciones ?? 0) > 0 || concepto.tiene_estimaciones ? `Vinculado a estimación: no se puede eliminar (usado en ${concepto.conteo_estimaciones ?? 0} estimación(es))` : `Eliminar concepto ${concepto.clave}`}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-500"
                        aria-label={`Eliminar concepto ${concepto.clave}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-slate-200 bg-slate-50">
            <tr>
              <td
                colSpan={ENCABEZADOS.length - 1 + (puedeGestionar ? 1 : 0)}
                className="px-4 py-3 text-right font-semibold uppercase tracking-wide text-slate-500"
              >
                Total
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                {formatearMoneda(
                  conceptos.reduce((suma, c) => suma + Number(c.importe_total), 0),
                )}
              </td>
              {puedeGestionar ? <td className="px-4 py-3" /> : null}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
