"use client";

import { useCallback, useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { subirFotos } from "@/services/reporte";
import type { FotoReporte } from "@/types";

const MAX_FOTOS = 6;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_MB = 5;
const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"];
const EXTENSIONES = [".jpg", ".jpeg", ".png", ".webp"];
const MENSAJE_TIPO = "Formato de imagen no permitido. Únicamente se aceptan imágenes JPEG, PNG o WEBP.";

interface FotosUploadProps {
  idObra: string;
  idReporte: string;
  fotosActuales: number;
  onSubidas: (fotos: FotoReporte[]) => void;
}

export function FotosUpload({
  idObra,
  idReporte,
  fotosActuales,
  onSubidas,
}: FotosUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleArchivos = useCallback(
    async (archivos: FileList) => {
      setError(null);

      const limpiarInput = () => {
        if (inputRef.current) inputRef.current.value = "";
      };

      const vistas = new Set<string>();
      const lista = Array.from(archivos).filter((file) => {
        const clave = `${file.name}-${file.size}-${file.lastModified}`;
        if (vistas.has(clave)) return false;
        vistas.add(clave);
        return true;
      });

      if (lista.length === 0) {
        limpiarInput();
        return;
      }

      const invalidos = lista.filter((file) => {
        const nombre = file.name.toLowerCase();
        const extOk = EXTENSIONES.some((ext) => nombre.endsWith(ext));
        return !TIPOS_FOTO.includes(file.type) || !extOk;
      });
      if (invalidos.length > 0) {
        setError(MENSAJE_TIPO);
        limpiarInput();
        return;
      }

      if (fotosActuales + lista.length > MAX_FOTOS) {
        setError(
          `El reporte admite un máximo de ${MAX_FOTOS} fotos. Tienes ${fotosActuales} cargada(s) y seleccionaste ${lista.length}.`,
        );
        limpiarInput();
        return;
      }

      const demasiadoGrande = lista.find((file) => file.size > MAX_BYTES);

      if (demasiadoGrande) {
        setError(`"${demasiadoGrande.name}" supera el límite de ${MAX_MB} MB.`);
        limpiarInput();
        return;
      }

      const formData = new FormData();

      for (const file of lista) {
        formData.append("fotos", file);
      }

      setSubiendo(true);

      try {
        const subidas = await subirFotos(idObra, idReporte, formData);
        onSubidas(subidas);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "No se pudieron subir las fotos.",
        );
      } finally {
        setSubiendo(false);

        if (inputRef.current) {
          inputRef.current.value = "";
        }
      }
    },
    [idObra, idReporte, fotosActuales, onSubidas],
  );

  const restantes = MAX_FOTOS - fotosActuales;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-slate-900">Adjuntar evidencia fotográfica</h2>
      <p className="mt-1 text-sm text-slate-500">
        {fotosActuales} / {MAX_FOTOS} fotografías cargadas · Puedes adjuntar
        hasta {MAX_FOTOS} imágenes (máx. {MAX_MB} MB cada una). Te quedan{" "}
        {restantes}.
      </p>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        disabled={subiendo || restantes <= 0}
        onChange={(evento) => {
          if (evento.target.files) {
            void handleArchivos(evento.target.files);
          }
        }}
        className="mt-4 block w-full cursor-pointer rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition file:mr-4 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:opacity-60"
      />

      {subiendo ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Subiendo fotos...
        </p>
      ) : null}

      {error ? (
        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {!subiendo && restantes > 0 ? (
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Selecciona una o varias imágenes para subirlas.
        </p>
      ) : null}
    </section>
  );
}
