"use client";

import { useState } from "react";
import { ChevronRight, Loader2, Power, UsersRound } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cambiarEstadoObra } from "@/services/obra";
import type { Obra } from "@/types";

interface ObrasTablaProps {
  obras: Obra[];
  obraSeleccionada: string | null;
  onSeleccionar: (obra: Obra) => void;
  onEstadoCambiado: (obra: Obra) => void;
}

export function ObrasTabla({
  obras,
  obraSeleccionada,
  onSeleccionar,
  onEstadoCambiado,
}: ObrasTablaProps) {
  const [cambiando, setCambiando] = useState<string | null>(null);

  const toggleEstado = async (obra: Obra) => {
    const nuevo = !obra.activo;
    setCambiando(obra.id_obra);
    try {
      const actualizada = await cambiarEstadoObra(obra.id_obra, nuevo);
      onEstadoCambiado(actualizada);
      toast.success(nuevo ? "Obra reactivada." : "Obra dada de baja.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar el estado de la obra.");
    } finally {
      setCambiando(null);
    }
  };

  if (obras.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
        No hay obras para el filtro seleccionado.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="w-full overflow-x-auto rounded-lg border border-slate-200">
      <table className="min-w-[680px] divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="whitespace-nowrap px-4 py-3 text-left font-medium text-slate-500">
              Nombre
            </th>
            <th className="whitespace-nowrap px-4 py-3 text-left font-medium text-slate-500">
              Tipo de edificación
            </th>
            <th className="whitespace-nowrap px-4 py-3 text-left font-medium text-slate-500">
              Habitaciones
            </th>
            <th className="whitespace-nowrap px-4 py-3 text-left font-medium text-slate-500">
              Estatus
            </th>
            <th className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-500">
              Acciones
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {obras.map((obra) => {
            const activa = obraSeleccionada === obra.id_obra;
            const ocupada = cambiando === obra.id_obra;

            return (
              <tr
                key={obra.id_obra}
                className={activa ? "bg-slate-50" : undefined}
              >
                <td className="px-4 py-3 font-medium text-slate-900">
                  {obra.nombre}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {obra.tipo_edificacion ?? "—"}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {obra.num_habitaciones ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <span className={["rounded-full px-2 py-0.5 text-xs font-medium", obra.activo ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"].join(" ")}>
                    {obra.activo ? "Activa" : "Dada de baja"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={ocupada}
                          className={obra.activo ? "text-red-600 hover:bg-red-50 hover:text-red-700" : "text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"}
                        >
                          {ocupada ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Power className="h-4 w-4" aria-hidden="true" />}
                          {obra.activo ? "Dar de baja" : "Reactivar"}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>{obra.activo ? "¿Dar de baja esta obra?" : "¿Reactivar esta obra?"}</AlertDialogTitle>
                          <AlertDialogDescription>
                            {obra.activo
                              ? "La obra se marcará como inactiva. Su historial y asignaciones se conservarán y podrás consultarla con el filtro de inactivas."
                              : "La obra volverá a estar activa y disponible para operación."}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction
                            className={obra.activo ? "bg-red-600 text-white hover:bg-red-700" : "bg-emerald-600 text-white hover:bg-emerald-700"}
                            onClick={() => void toggleEstado(obra)}
                          >
                            {obra.activo ? "Dar de baja" : "Reactivar"}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>

                    <button
                      type="button"
                      onClick={() => onSeleccionar(obra)}
                      className={[
                        "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-medium transition",
                        activa
                          ? "border-slate-900 bg-slate-900 text-white hover:bg-slate-800"
                          : "border-slate-300 text-slate-700 hover:bg-slate-100",
                      ].join(" ")}
                    >
                      <UsersRound className="h-4 w-4" aria-hidden="true" />
                      {activa ? "Ocultar equipo" : "Ver equipo"}
                      <ChevronRight
                        className={[
                          "h-4 w-4 transition",
                          activa ? "rotate-90" : "",
                        ].join(" ")}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}
