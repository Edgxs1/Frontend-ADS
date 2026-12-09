"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { verificarSelloDigital } from "@/services/firma";
import { formatearFechaHora } from "@/lib/format";
import { cn } from "@/lib/utils";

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

function truncarSello(sello: string): string {
  if (sello.length <= 20) return sello;
  return `${sello.slice(0, 8)}...${sello.slice(-8)}`;
}

function BotonCopiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copiar()}
      title={`Copiar ${etiqueta}`}
      aria-label={`Copiar ${etiqueta}`}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-1 text-[10px] font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
    >
      {copiado ? (
        <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
      ) : (
        <Copy className="h-3 w-3" aria-hidden="true" />
      )}
      {copiado ? "Copiado" : "Copiar"}
    </button>
  );
}

export function SelloDigitalDetalle({ titulo, sello, metadatos }: Props) {
  const [estado, setEstado] = useState<"idle" | "loading" | "ok" | "bad" | "error">("idle");
  const [motivo, setMotivo] = useState<string | null>(null);
  const [mostrarCadena, setMostrarCadena] = useState(false);
  const [mostrarSelloCompleto, setMostrarSelloCompleto] = useState(false);

  const selloMostrar = sello ?? metadatos?.sello_digital ?? null;

  const cadena = metadatos?.cadena_original ?? null;
  const puedeVerificar = Boolean(selloMostrar && cadena);
  const nombreFirmante =
    metadatos?.firmante?.nombre ?? metadatos?.nombre ?? (metadatos?.id_usuario ? null : null);
  const rolFirmante = metadatos?.firmante?.rol ?? metadatos?.rol ?? null;
  const firmado = Boolean(selloMostrar);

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

  if (!selloMostrar) {
    return (
      <div className="flex h-full flex-col justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-3 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <p className="font-medium text-slate-600">{titulo}</p>
        </div>
        <span className="inline-flex w-fit items-center rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
          Pendiente de firma
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-sm">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-700">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span className="truncate font-semibold">Sello Digital Certificado</span>
          </span>
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
              estado === "ok"
                ? "bg-emerald-100 text-emerald-800"
                : estado === "bad" || estado === "error"
                  ? "bg-red-100 text-red-700"
                  : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
            )}
          >
            {estado === "ok" ? "Sello válido" : estado === "bad" ? "Alterado" : estado === "error" ? "Sin verificar" : "Firmado"}
          </span>
        </div>

        <p className="truncate text-[11px] font-medium text-slate-500">{titulo}</p>

        <div className="space-y-2 rounded-lg border border-slate-200/70 bg-slate-50/80 p-3">
          {nombreFirmante || rolFirmante ? (
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Firmante</span>
              <span className="text-right text-slate-700">
                <span className="font-medium">{nombreFirmante ?? "—"}</span>
                {rolFirmante ? <span className="text-slate-500"> ({rolFirmante})</span> : null}
              </span>
            </div>
          ) : null}
          {metadatos?.timestamp_sellado ? (
            <div className="flex items-start justify-between gap-2 border-t border-slate-200/70 pt-2">
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Fecha/hora</span>
              <span className="whitespace-nowrap text-slate-700">{formatearFechaHora(metadatos.timestamp_sellado)} CDMX</span>
            </div>
          ) : null}
        </div>

        {metadatos?.no_certificado ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-slate-50/80 px-3 py-2">
            <span className="shrink-0 text-[11px] font-medium uppercase tracking-wide text-slate-400">No. certificado</span>
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-mono text-xs text-slate-700">{metadatos.no_certificado}</span>
              <BotonCopiar texto={metadatos.no_certificado} etiqueta="No. de certificado" />
            </span>
          </div>
        ) : null}

        <div className="rounded-lg border border-slate-200/70 bg-slate-50/80 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Sello Digital (SHA-256)</span>
            <span className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setMostrarSelloCompleto((v) => !v)}
                className="rounded-md px-1.5 py-1 text-[10px] font-medium text-slate-500 transition hover:bg-white hover:text-slate-900"
              >
                {mostrarSelloCompleto ? "Contraer" : "Expandir"}
              </button>
              <BotonCopiar texto={selloMostrar} etiqueta="sello digital" />
            </span>
          </div>
          <p
            className={cn(
              "mt-1 font-mono text-xs text-slate-700",
              mostrarSelloCompleto ? "break-all" : "truncate",
            )}
            title={selloMostrar}
          >
            {mostrarSelloCompleto ? selloMostrar : truncarSello(selloMostrar)}
          </p>
        </div>

        {cadena ? (
          <div>
            <button
              type="button"
              onClick={() => setMostrarCadena((v) => !v)}
              aria-expanded={mostrarCadena}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 transition hover:text-slate-900"
            >
              {mostrarCadena ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {mostrarCadena ? "Ocultar cadena original" : "Ver cadena original"}
            </button>
            {mostrarCadena ? (
              <div className="mt-1.5">
                <div className="mb-1 flex justify-end">
                  <BotonCopiar texto={cadena} etiqueta="cadena original" />
                </div>
                <pre className="max-h-28 overflow-y-auto break-all whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-100 p-2.5 font-mono text-[11px] leading-relaxed text-slate-600">
                  {cadena}
                </pre>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-slate-400">Sello histórico (sin cadena original para verificación).</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        {puedeVerificar ? (
          <button
            type="button"
            onClick={() => void onVerificar()}
            disabled={estado === "loading"}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-900 px-3 py-1.5 text-[11px] font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {estado === "loading" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {estado === "loading" ? "Verificando..." : "Verificar autenticidad"}
          </button>
        ) : null}
        {estado === "ok" ? (
          <span className="inline-flex items-center justify-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Sello auténtico verificado
          </span>
        ) : null}
        {estado === "bad" ? (
          <span className="rounded-md bg-red-50 px-2 py-1 text-center text-[11px] font-medium text-red-700 ring-1 ring-red-200">
            Sello inválido{motivo ? ` (${motivo})` : ""}: posible alteración
          </span>
        ) : null}
        {estado === "error" ? (
          <span className="rounded-md bg-red-50 px-2 py-1 text-center text-[11px] font-medium text-red-700 ring-1 ring-red-200">
            No se pudo verificar el sello
          </span>
        ) : null}
        {!firmado ? null : null}
      </div>
    </div>
  );
}
