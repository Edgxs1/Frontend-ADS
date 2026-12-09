"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ClipboardList, Loader2 } from "lucide-react";
import {
  eliminarPartida,
  obtenerImpactoEliminacionPartida,
  obtenerPartidas,
  type ImpactoEliminacionPartida,
} from "@/services/partida";
import { useSupabaseSession } from "@/providers/supabase-provider";
import { useObra } from "@/providers/obra-provider";
import { SinObraSeleccionada } from "@/components/common/SinObraSeleccionada";
import { PartidaFormulario } from "@/components/partidas/PartidaFormulario";
import { PartidaEditarDialog } from "@/components/partidas/PartidaEditarDialog";
import { PartidasLista } from "@/components/partidas/PartidasLista";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Partida } from "@/types";

interface DatosPartidasCargados {
  idObra: string;
  partidas: Partida[];
  error: string | null;
}

export function DatosPartidas() {
  const { obraActiva } = useObra();
  const { rol } = useSupabaseSession();
  const [datos, setDatos] = useState<DatosPartidasCargados | null>(null);
  const [partidaEditando, setPartidaEditando] = useState<Partida | null>(null);
  const [partidaEliminando, setPartidaEliminando] = useState<Partida | null>(null);
  const [impactoEliminacion, setImpactoEliminacion] =
    useState<ImpactoEliminacionPartida | null>(null);
  const [cargandoImpacto, setCargandoImpacto] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [mensajeAccion, setMensajeAccion] = useState<string | null>(null);

  const idObra = obraActiva?.id_obra ?? null;

  useEffect(() => {
    if (!idObra) {
      return;
    }

    const idSolicitada = idObra;
    let activo = true;

    obtenerPartidas(idSolicitada)
      .then((partidas) => {
        if (activo) {
          setDatos({ idObra: idSolicitada, partidas, error: null });
        }
      })
      .catch((err: unknown) => {
        if (activo) {
          setDatos({
            idObra: idSolicitada,
            partidas: [],
            error:
              err instanceof Error ? err.message : "Ocurrió un error inesperado.",
          });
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

  const cargando = idObra !== null && datosValidos === null;
  const partidas = datosValidos?.partidas ?? [];
  const error = datosValidos?.error ?? null;
  const puedeCrear = rol === "Administrador" || rol === "Superintendente";

  function manejarGuardada(actualizada: Partida) {
    setDatos((prev) => {
      if (!prev || prev.idObra !== actualizada.id_obra) {
        return prev;
      }

      return {
        ...prev,
        partidas: prev.partidas
          .map((partida) =>
            partida.id_partida === actualizada.id_partida ? actualizada : partida,
          )
          .sort((a, b) => a.clave.localeCompare(b.clave)),
      };
    });
    setPartidaEditando(null);
  }

  async function solicitarEliminar(partida: Partida) {
    setErrorAccion(null);
    setMensajeAccion(null);
    setPartidaEliminando(partida);
    setImpactoEliminacion(null);
    setCargandoImpacto(true);
    try {
      const impacto = await obtenerImpactoEliminacionPartida(partida.id_obra, partida.id_partida);
      setImpactoEliminacion(impacto);
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : "No se pudo consultar el impacto de la eliminación.",
      );
    } finally {
      setCargandoImpacto(false);
    }
  }

  async function confirmarEliminar() {
    if (!partidaEliminando) {
      return;
    }

    setEliminando(true);
    setErrorAccion(null);
    setMensajeAccion(null);

    try {
      const resultado = await eliminarPartida(partidaEliminando.id_obra, partidaEliminando.id_partida);
      const idObraAfectada = partidaEliminando.id_obra;
      setPartidaEliminando(null);
      setImpactoEliminacion(null);
      // Refresca listado para reflejar estado real tras desvinculación en backend.
      const partidas = await obtenerPartidas(idObraAfectada);
      setDatos((prev) => (prev && prev.idObra === idObraAfectada ? { ...prev, partidas } : prev));
      const n = resultado.conceptos_eliminados ?? resultado.conceptos_desvinculados ?? 0;
      setMensajeAccion(
        n > 0
          ? `Partida eliminada junto con ${n} concepto(s) asociado(s).`
          : "Partida eliminada correctamente.",
      );
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : "Ocurrió un error inesperado.",
      );
    } finally {
      setEliminando(false);
    }
  }

  if (!obraActiva) {
    return <SinObraSeleccionada />;
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/5 text-slate-900">
          <ClipboardList className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Partidas
          </h1>
          <p className="text-sm text-slate-500">{obraActiva.nombre}</p>
        </div>
      </header>

      {puedeCrear ? (
        <PartidaFormulario
          idObra={obraActiva.id_obra}
          onCreada={(nueva) => {
            setDatos((prev) => {
              const base =
                prev && prev.idObra === nueva.id_obra ? prev.partidas : [];
              return {
                idObra: nueva.id_obra,
                partidas: [...base, nueva].sort((a, b) =>
                  a.clave.localeCompare(b.clave),
                ),
                error: null,
              };
            });
          }}
        />
      ) : null}

      {cargando ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden="true" />
        </div>
      ) : null}

      {!cargando && error ? (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {!cargando && errorAccion ? (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{errorAccion}</span>
        </div>
      ) : null}

      {!cargando && mensajeAccion ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {mensajeAccion}
        </div>
      ) : null}

      {!cargando && !error ? (
        <PartidasLista
          partidas={partidas}
          puedeGestionar={puedeCrear}
          onEditar={(partida) => {
            setErrorAccion(null);
            setPartidaEditando(partida);
          }}
          onEliminar={(partida) => {
            void solicitarEliminar(partida);
          }}
        />
      ) : null}

      {partidaEditando ? (
        <PartidaEditarDialog
          partida={partidaEditando}
          onCerrar={() => setPartidaEditando(null)}
          onGuardada={manejarGuardada}
        />
      ) : null}

      <AlertDialog
        open={partidaEliminando !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !eliminando) {
            setPartidaEliminando(null);
            setImpactoEliminacion(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar partida</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Seguro que deseas eliminar la partida{" "}
              <span className="font-medium text-slate-900">{partidaEliminando?.clave}</span>?
              {cargandoImpacto
                ? " Consultando conceptos asociados..."
                : impactoEliminacion === null
                  ? " No se pudo determinar el impacto de la eliminación."
                  : !impactoEliminacion.puede_eliminar
                    ? ` ${impactoEliminacion.motivo_bloqueo ?? "No se puede eliminar la partida porque tiene conceptos asociados a estimaciones registradas."}`
                    : impactoEliminacion.total_conceptos === 0
                      ? " Esta partida no tiene conceptos asociados; se eliminará sin afectar conceptos."
                      : ` ${impactoEliminacion.total_conceptos} concepto(s) asociado(s) se eliminarán junto con la partida.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void confirmarEliminar();
              }}
              disabled={
                eliminando ||
                cargandoImpacto ||
                impactoEliminacion === null ||
                !impactoEliminacion.puede_eliminar
              }
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {eliminando ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
