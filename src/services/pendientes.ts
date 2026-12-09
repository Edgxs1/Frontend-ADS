import { apiFetch, leerMensajeError } from "@/lib/api";
import type { TareaPendiente } from "@/types";

export async function getPendientes(idObra?: string): Promise<TareaPendiente[]> {
  const qs = idObra ? `?id_obra=${encodeURIComponent(idObra)}` : "";
  const response = await apiFetch(`/api/v1/pendientes${qs}`);

  if (!response.ok) {
    throw new Error(
      await leerMensajeError(
        response,
        "No se pudo obtener la bandeja de pendientes.",
      ),
    );
  }

  const body = (await response.json().catch(() => null)) as {
    data?: TareaPendiente[] | { pendientes?: TareaPendiente[] };
  } | null;
  const crudo = body?.data;
  if (Array.isArray(crudo)) return crudo;
  if (crudo && Array.isArray(crudo.pendientes)) return crudo.pendientes;
  return [];
}
