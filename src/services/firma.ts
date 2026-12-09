import { apiFetch, leerMensajeError } from "@/lib/api";

export interface FirmaVerificacionResultado {
  valida: boolean;
  motivo?: string;
}

export async function verificarSelloDigital(payload: {
  sello_digital: string;
  cadena_original: string;
}): Promise<FirmaVerificacionResultado> {
  const response = await apiFetch("/api/v1/firmas/verificar", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await leerMensajeError(response, "No se pudo verificar el sello digital."));
  }
  const body = (await response.json()) as { success: boolean; data: FirmaVerificacionResultado };
  return body.data;
}
