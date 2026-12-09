"use client";

import { useState } from "react";
import { verificarSelloDigital } from "@/services/firma";
import { formatearFechaHora } from "@/lib/format";

type MetadatosFirma = {
  sello_digital?: string;
  cadena_original?: string;
  no_certificado?: string;
  timestamp_sellado?: string;
  hash_contenido?: string;
  algoritmo?: string;
  id_usuario?: string;
  nombre?: string;
  rol?: string;
  firmante?: { nombre?: string; rol?: string; id_usuario?: string };
};

interface Props {
  titulo: string;
  sello: string | null | undefined;
  metadatos?: MetadatosFirma | null;
}

export function SelloDigitalDetalle({ titulo, sello, metadatos }: Props) {
  const [estado, setEstado] = useState<"idle" | "loading" | "ok" | "bad" | "error">("idle");
  const [motivo, setMotivo] = useState<string | null>(null);

  const selloMostrar = sello ?? metadatos?.sello_digital ?? null;
  if (!selloMostrar) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-500">
        <p className="font-medium text-slate-600">{titulo}: Pendiente de firma</p>
      </div>
    );
  }

  const cadena = metadatos?.cadena_original ?? null;
  const puedeVerificar = Boolean(selloMostrar && cadena);

  const onVerificar = async () => {
    if (!selloMostrar || !cadena) return;
    setEstado("loading");
    setMotivo(null);
    try {
      const r = await verificarSelloDigital({ sello_digital: selloMostrar, cadena_original: cadena });
      setEstado(r.valida ? "ok" : "bad");
      setMotivo(r.motivo ?? null);
    } catch {
      setEstado("error");
    }
  };

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3 text-xs">
      <p className="font-medium text-slate-700">{titulo}</p>
      <p className="mt-1 break-all text-slate-600"><span className="text-slate-400">Sello:</span> {selloMostrar}</p>
      {metadatos?.no_certificado && <p className="text-slate-600"><span className="text-slate-400">No. certificado:</span> {metadatos.no_certificado}</p>}
      {metadatos?.timestamp_sellado && <p className="text-slate-600"><span className="text-slate-400">Fecha/hora (CDMX):</span> {formatearFechaHora(metadatos.timestamp_sellado)}</p>}
      {(metadatos?.firmante?.nombre ?? metadatos?.nombre) && <p className="text-slate-600"><span className="text-slate-400">Firmante:</span> {metadatos?.firmante?.nombre ?? metadatos?.nombre} {((metadatos?.firmante?.rol ?? metadatos?.rol)) ? `(${metadatos?.firmante?.rol ?? metadatos?.rol})` : ""}</p>}
      {cadena && <p className="mt-1 break-all text-slate-500"><span className="text-slate-400">Cadena original:</span> {cadena}</p>}
      {puedeVerificar && (
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={onVerificar}
            disabled={estado === "loading"}
            className="rounded border border-slate-300 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {estado === "loading" ? "Verificando..." : "Verificar autenticidad"}
          </button>
          {estado === "ok" && <span className="text-emerald-700">Sello válido</span>}
          {estado === "bad" && <span className="text-red-700">Sello inválido{motivo ? ` (${motivo})` : ""}</span>}
          {estado === "error" && <span className="text-red-700">No se pudo verificar</span>}
        </div>
      )}
      {!cadena && <p className="mt-2 text-slate-400">Sello histórico (sin cadena original para verificación).</p>}
    </div>
  );
}
