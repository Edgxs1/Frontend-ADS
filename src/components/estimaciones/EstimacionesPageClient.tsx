"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calculator,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Send,
} from "lucide-react";
import { useSupabaseSession } from "@/providers/supabase-provider";
import { useObra } from "@/providers/obra-provider";
import { SinObraSeleccionada } from "@/components/common/SinObraSeleccionada";
import { EstadoEstimacionBadge } from "@/components/estimaciones/estado-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatearFecha, formatearMoneda } from "@/lib/format";
import {
  MENSAJE_TRASLADO,
  diaDelMesActual,
  ventanaPresentacion,
  ventanaRevision,
} from "@/lib/ventanas-estimacion";
import {
  cambiarEstadoEstimacion,
  getControlEstimaciones,
  getEstimaciones,
} from "@/services/estimacion";
import type {
  ControlEstimaciones,
  EstadoEstimacion,
  Estimacion,
} from "@/types/estimacion";

interface DatosCargados {
  idObra: string;
  estimaciones: Estimacion[];
  control: ControlEstimaciones | null;
}

type Accion = "presentar" | "revisar";

export function EstimacionesPageClient() {
  const { rol } = useSupabaseSession();
  const { obraActiva } = useObra();
  const [datos, setDatos] = useState<DatosCargados | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accionError, setAccionError] = useState<string | null>(null);
  const [accionEnCurso, setAccionEnCurso] = useState<string | null>(null);

  const idObra = obraActiva?.id_obra ?? null;

  useEffect(() => {
    if (!idObra) {
      return;
    }

    let activo = true;
    const idSolicitada = idObra;

    const hoyCdMx = Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Mexico_City",
    }).format(new Date());

    Promise.all([
      getEstimaciones(idSolicitada),
      getControlEstimaciones(idSolicitada, hoyCdMx).catch(() => null),
    ])
      .then(([estimaciones, control]) => {
        if (activo)
          setDatos({ idObra: idSolicitada, estimaciones, control });
      })
      .catch((err: unknown) => {
        if (activo) {
          setError(
            err instanceof Error ? err.message : "Ocurrió un error inesperado.",
          );
        }
      });

    return () => {
      activo = false;
    };
  }, [idObra]);

  const datosValidos = useMemo(
    () => (datos && idObra && datos.idObra === idObra ? datos : null),
    [datos, idObra],
  );

  const estimaciones = useMemo(
    () => datosValidos?.estimaciones ?? [],
    [datosValidos],
  );

  const cargando = idObra !== null && datosValidos === null && error === null;

  const diaActual = diaDelMesActual();
  const esSuperintendente = rol === "Superintendente";
  const puedeCrear = esSuperintendente && ventanaPresentacion(diaActual);
  const puedeEditar = esSuperintendente && ventanaPresentacion(diaActual);
  const controlDatos = datosValidos?.control ?? null;
  const puedePresentar =
    esSuperintendente && ventanaPresentacion(diaActual);
  const puedeRevisar = rol === "Supervisor" && ventanaRevision(diaActual);

  const ejecutarAccion = async (
    estimacion: Estimacion,
    accion: Accion,
  ) => {
    setAccionError(null);
    setAccionEnCurso(`${estimacion.id_estimacion}:${accion}`);

    try {
      const nuevoEstado: EstadoEstimacion =
        accion === "presentar" ? "Por revisar" : "Revisada";

      const actualizada = await cambiarEstadoEstimacion(
        estimacion.id_estimacion,
        nuevoEstado,
      );

      setDatos((prev) =>
        prev
          ? {
              ...prev,
              estimaciones: prev.estimaciones.map((item) =>
                item.id_estimacion === actualizada.id_estimacion
                  ? { ...item, ...actualizada }
                  : item,
              ),
            }
          : prev,
      );
    } catch (err) {
      setAccionError(
        err instanceof Error ? err.message : "Ocurrió un error inesperado.",
      );
    } finally {
      setAccionEnCurso(null);
    }
  };

  if (!obraActiva) {
    return <SinObraSeleccionada />;
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/5 text-slate-900">
            <Calculator className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Estimaciones
            </h1>
            <p className="text-sm text-slate-500">{obraActiva.nombre}</p>
          </div>
        </div>

        {puedeCrear ? (
          <Button asChild className="gap-2">
            <Link href="/dashboard/estimaciones/nueva">
              <Plus className="h-4 w-4" />
              Nueva Estimación
            </Link>
          </Button>
        ) : null}
      </header>

      {accionError ? (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{accionError}</span>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {controlDatos ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Saldo disponible tope 25% (Adicional/Extraordinaria)
            </p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {formatearMoneda(controlDatos.disponible_tope_25 ?? null)}
            </p>
            <p className="text-sm text-slate-500">
              Tope {formatearMoneda(controlDatos.tope_25 ?? null)} · Acumulado{" "}
              {formatearMoneda(controlDatos.acumulado_tope_25 ?? null)} (incluye
              adendas y no rechazadas)
            </p>
          </div>
          <div
            className={`rounded-xl border p-4 ${
              Math.abs(
                typeof controlDatos.desfase_fisico_financiero === "object" &&
                controlDatos.desfase_fisico_financiero !== null
                  ? ((controlDatos.desfase_fisico_financiero as { pp?: number }).pp ?? 0)
                  : 0,
              ) > 5
                ? "border-amber-300 bg-amber-50"
                : "border-slate-200 bg-white"
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Indicador de desfase físico-financiero
            </p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {typeof controlDatos.desfase_fisico_financiero === "object" &&
              controlDatos.desfase_fisico_financiero !== null
                ? `${formatearMoneda((controlDatos.desfase_fisico_financiero as { monto?: number }).monto ?? null)} (${((controlDatos.desfase_fisico_financiero as { pp?: number }).pp ?? 0).toFixed(2)} pp)`
                : formatearMoneda(
                    typeof controlDatos.desfase_fisico_financiero === "number"
                      ? controlDatos.desfase_fisico_financiero
                      : null,
                  )}
            </p>
            <p className="text-sm text-slate-500">
              Físico {formatearMoneda(
                typeof controlDatos.avance_fisico_monetizado === "object"
                  ? ((controlDatos.avance_fisico_monetizado as { monto?: number }).monto ?? null)
                  : null,
              )}{" "}
              vs Financiero{" "}
              {formatearMoneda(
                typeof controlDatos.avance_financiero_cobrado === "object"
                  ? ((controlDatos.avance_financiero_cobrado as { monto?: number }).monto ?? null)
                  : null,
              )}
            </p>
          </div>
        </div>
      ) : null}

      <Card className="overflow-hidden py-0">
        <CardHeader className="border-b border-slate-100 px-6 py-4">
          <CardTitle className="text-base">Listado de estimaciones</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {cargando ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden="true" />
            </div>
          ) : estimaciones.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
              <Calculator className="h-8 w-8 text-slate-300" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">
                Aún no hay estimaciones
              </p>
              <p className="max-w-sm text-sm text-slate-500">
                {puedeCrear
                  ? "Crea la primera estimación para esta obra."
                  : esSuperintendente
                    ? diaActual >= 16
                      ? MENSAJE_TRASLADO
                      : "La presentación de estimaciones solo está permitida del día 1 al 5 del mes."
                    : "Cuando el Superintendente registre una estimación aparecerá aquí."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Folio</TableHead>
                  <TableHead>Periodo</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Desfase</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {estimaciones.map((estimacion) => {
                  const id = estimacion.id_estimacion;
                  const ocupada = accionEnCurso?.startsWith(`${id}:`) ?? false;

                  return (
                    <TableRow key={id}>
                      <TableCell className="font-medium text-slate-900">
                        {estimacion.folio}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-slate-600">
                        {formatearFecha(estimacion.periodo_inicio)} —{" "}
                        {formatearFecha(estimacion.periodo_fin)}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {estimacion.tipo}
                      </TableCell>
                      <TableCell>
                        <EstadoEstimacionBadge estado={estimacion.estado} />
                      </TableCell>
                      <TableCell
                        className={`text-right whitespace-nowrap ${
                          (estimacion.desfase_fisico_financiero ?? 0) !== 0
                            ? "font-medium text-amber-700"
                            : "text-slate-600"
                        }`}
                      >
                        {formatearMoneda(estimacion.desfase_fisico_financiero ?? null)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Button asChild variant="outline" size="sm" className="gap-1.5">
                            <Link href={`/dashboard/estimaciones/${id}`}>
                              <Eye className="h-3.5 w-3.5" />
                              Ver Detalle
                            </Link>
                          </Button>

                          {puedeEditar &&
                          (estimacion.estado === "Creada" ||
                            estimacion.estado === "Rechazada") ? (
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="gap-1.5"
                            >
                              <Link
                                href={`/dashboard/estimaciones/${id}/editar`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Editar
                              </Link>
                            </Button>
                          ) : null}

                          {puedePresentar &&
                          (estimacion.estado === "Creada" ||
                            estimacion.estado === "Rechazada") ? (
                            <Button
                              size="sm"
                              className="gap-1.5"
                              disabled={ocupada}
                              onClick={() => ejecutarAccion(estimacion, "presentar")}
                            >
                              {accionEnCurso === `${id}:presentar` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                              Presentar Estimación
                            </Button>
                          ) : null}

                          {puedeRevisar &&
                          estimacion.estado === "Por revisar" ? (
                            <Button
                              size="sm"
                              className="gap-1.5"
                              disabled={ocupada}
                              onClick={() => ejecutarAccion(estimacion, "revisar")}
                            >
                              {accionEnCurso === `${id}:revisar` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                              Marcar como Revisada
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
