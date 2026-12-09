"use client";

import { useState } from "react";
import { ExternalLink, FileText, FolderClosed, Loader2, Trash2 } from "lucide-react";
import { eliminarArchivo } from "@/services/archivo";
import { CARPETAS_REPOSITORIO } from "@/lib/repositorio";
import type { CarpetaRepositorio } from "@/lib/repositorio";
import type { ArchivoRepositorio } from "@/types";
import { formatearFechaHora, formatearTamanoArchivo } from "@/lib/format";

interface ExpedienteTablaProps {
  idObra: string;
  archivos: ArchivoRepositorio[];
  puedeEliminar: boolean;
  onEliminado: (idArchivo: string) => void;
}

interface SeccionCarpeta {
  titulo: string;
  archivos: ArchivoRepositorio[];
}

function agruparPorCarpeta(archivos: ArchivoRepositorio[]): SeccionCarpeta[] {
  const secciones: SeccionCarpeta[] = CARPETAS_REPOSITORIO.map((carpeta) => ({
    titulo: carpeta,
    archivos: archivos.filter((archivo) => archivo.categoria_carpeta === carpeta),
  }));

  const restantes = archivos.filter(
    (archivo) => !CARPETAS_REPOSITORIO.includes(archivo.categoria_carpeta as CarpetaRepositorio),
  );

  if (restantes.length > 0) {
    secciones.push({ titulo: "General", archivos: restantes });
  }

  return secciones;
}

function nombreArchivo(archivo: ArchivoRepositorio): string {
  if (archivo.nombre_archivo && archivo.nombre_archivo.trim()) return archivo.nombre_archivo;
  const segmento = archivo.url_archivo.split("/").pop() ?? "archivo.pdf";
  return decodeURIComponent(segmento).replace(/^[0-9]+-/, "") || "archivo.pdf";
}

function textoSubidoPor(archivo: ArchivoRepositorio): string {
  const nombre = archivo.subido_por?.nombre_completo?.trim();
  const rol = archivo.subido_por?.rol?.trim();
  if (nombre && rol) return `${nombre} (${rol})`;
  if (nombre) return nombre;
  if (rol) return rol;
  return "—";
}

function claseEstado(estado: string | null | undefined): string {
  const valor = (estado ?? "VIGENTE").toUpperCase();
  if (valor === "VIGENTE") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (valor === "RECHAZADO") return "bg-red-50 text-red-700 ring-red-200";
  if (valor === "EN_REVISION" || valor === "EN REVISIÓN") return "bg-amber-50 text-amber-700 ring-amber-200";
  return "bg-slate-100 text-slate-700 ring-slate-200";
}

export function ExpedienteTabla({ idObra, archivos, puedeEliminar, onEliminado }: ExpedienteTablaProps) {
  const [eliminando, setEliminando] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);

  const handleEliminar = async (idArchivo: string) => {
    setEliminando(idArchivo);
    setErrorId(null);
    try {
      await eliminarArchivo(idObra, idArchivo);
      onEliminado(idArchivo);
    } catch (err) {
      setErrorId(err instanceof Error ? err.message : "No se pudo eliminar el archivo.");
    } finally {
      setEliminando(null);
    }
  };

  const secciones = agruparPorCarpeta(archivos);

  return (
    <div className="space-y-4">
      {secciones.map((seccion) => (
        <section key={seccion.titulo} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <FolderClosed className="h-5 w-5 text-slate-500" aria-hidden="true" />
              <h2 className="font-semibold text-slate-900">{seccion.titulo}</h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {seccion.archivos.length}
            </span>
          </div>

          {seccion.archivos.length === 0 ? (
            <p className="px-5 py-4 text-sm text-slate-500">Sin archivos en esta carpeta.</p>
          ) : (
            <div className="w-full overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-[680px] divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-2 text-left font-medium uppercase tracking-wide text-slate-400">Nombre del archivo</th>
                    <th className="whitespace-nowrap px-4 py-2 text-left font-medium uppercase tracking-wide text-slate-400">Tipo / Carpeta</th>
                    <th className="whitespace-nowrap px-4 py-2 text-left font-medium uppercase tracking-wide text-slate-400">Tamaño</th>
                    <th className="whitespace-nowrap px-4 py-2 text-left font-medium uppercase tracking-wide text-slate-400">Subido por</th>
                    <th className="whitespace-nowrap px-4 py-2 text-left font-medium uppercase tracking-wide text-slate-400">Fecha de subida</th>
                    <th className="whitespace-nowrap px-4 py-2 text-left font-medium uppercase tracking-wide text-slate-400">Estatus</th>
                    <th className="whitespace-nowrap px-4 py-2 text-left font-medium uppercase tracking-wide text-slate-400">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {seccion.archivos.map((archivo) => {
                    const nombre = nombreArchivo(archivo);
                    const estado = archivo.estado_revision ?? "VIGENTE";
                    return (
                      <tr key={archivo.id_archivo} className="hover:bg-slate-50/60">
                        <td className="max-w-[260px] px-4 py-3">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                            <span className="truncate font-medium text-slate-900" title={nombre}>
                              {nombre}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400">PDF</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <div className="font-medium text-slate-900">{archivo.tipo_documento}</div>
                          <div className="text-xs text-slate-500">{archivo.categoria_carpeta}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatearTamanoArchivo(archivo.tamano_bytes)}
                        </td>
                        <td className="max-w-[220px] px-4 py-3 text-slate-600">
                          <span className="block truncate" title={textoSubidoPor(archivo)}>
                            {textoSubidoPor(archivo)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatearFechaHora(archivo.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${claseEstado(estado)}`}>
                            {estado}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={archivo.url_archivo}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                              Ver / Descargar PDF
                            </a>

                            {puedeEliminar ? (
                              <button
                                type="button"
                                onClick={() => handleEliminar(archivo.id_archivo)}
                                disabled={eliminando === archivo.id_archivo}
                                className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-100 disabled:opacity-60"
                              >
                                {eliminando === archivo.id_archivo ? (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                )}
                                Eliminar
                              </button>
                            ) : null}
                          </div>

                          {errorId === archivo.id_archivo ? (
                            <p className="mt-2 text-xs text-red-600">{errorId}</p>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
