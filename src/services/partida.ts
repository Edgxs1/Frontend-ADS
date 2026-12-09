import { apiFetch } from "@/lib/api";
import type { Partida } from "@/types";

export interface CrearPartidaInput {
  clave: string;
  descripcion: string;
}

export async function obtenerPartidas(idObra: string): Promise<Partida[]> {
  const response = await apiFetch(`/api/v1/obras/${idObra}/partidas`);

  if (!response.ok) {
    throw new Error("No se pudieron obtener las partidas.");
  }

  const body = (await response.json()) as { data: Partida[] };
  return body.data ?? [];
}

export async function crearPartida(
  idObra: string,
  input: CrearPartidaInput,
): Promise<Partida> {
  const response = await apiFetch(`/api/v1/obras/${idObra}/partidas`, {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    let mensaje = "No se pudo crear la partida.";
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) mensaje = errBody.error.message;
    } catch {
      // ignore
    }
    throw new Error(mensaje);
  }

  const body = (await response.json()) as { data: Partida };
  return body.data;
}

export async function actualizarPartida(
  idObra: string,
  idPartida: string,
  input: CrearPartidaInput,
): Promise<Partida> {
  const response = await apiFetch(
    `/api/v1/obras/${idObra}/partidas/${idPartida}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );

  if (!response.ok) {
    let mensaje = "No se pudo actualizar la partida.";
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) mensaje = errBody.error.message;
    } catch {
      // ignore
    }
    throw new Error(mensaje);
  }

  const body = (await response.json()) as { data: Partida };
  return body.data;
}

export interface ImpactoEliminacionPartida {
  partida: {
    id: string;
    id_partida: string;
    codigo: string;
    numero: string;
    clave: string;
    nombre: string;
    descripcion: string;
  };
  total_conceptos: number;
  conceptos_en_estimaciones: number;
  puede_eliminar: boolean;
  motivo_bloqueo: string | null;
  conceptos_desvinculados: number;
}

export async function obtenerImpactoEliminacionPartida(
  idObra: string,
  idPartida: string,
): Promise<ImpactoEliminacionPartida> {
  const response = await apiFetch(
    `/api/v1/obras/${idObra}/partidas/${idPartida}/impacto-eliminacion`,
  );
  if (!response.ok) {
    let mensaje = "No se pudo consultar el impacto de la eliminación.";
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) mensaje = errBody.error.message;
    } catch {
      // respuesta sin cuerpo JSON
    }
    throw new Error(mensaje);
  }
  const body = (await response.json()) as { data?: Partial<ImpactoEliminacionPartida> };
  const data = body.data ?? {};
  const totalConceptos = Number(data.total_conceptos ?? data.conceptos_desvinculados ?? 0);
  return {
    partida: (data.partida ?? {
      id: idPartida,
      id_partida: idPartida,
      codigo: "",
      numero: "",
      clave: "",
      nombre: "",
      descripcion: "",
    }) as ImpactoEliminacionPartida["partida"],
    total_conceptos: totalConceptos,
    conceptos_en_estimaciones: Number(data.conceptos_en_estimaciones ?? 0),
    puede_eliminar: Boolean(data.puede_eliminar),
    motivo_bloqueo: data.motivo_bloqueo ?? null,
    conceptos_desvinculados: totalConceptos,
  };
}

export async function eliminarPartida(
  idObra: string,
  idPartida: string,
): Promise<{ conceptos_desvinculados?: number; conceptos_eliminados?: number }> {
  const response = await apiFetch(
    `/api/v1/obras/${idObra}/partidas/${idPartida}`,
    { method: "DELETE" },
  );

  if (!response.ok) {
    let mensaje = "No se pudo eliminar la partida.";
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) mensaje = errBody.error.message;
    } catch {
      // ignore
    }
    throw new Error(mensaje);
  }

  const body = (await response.json().catch(() => null)) as {
    data?: { conceptos_desvinculados?: number; conceptos_eliminados?: number };
  } | null;
  const data = body?.data ?? {};
  return {
    conceptos_eliminados: data.conceptos_eliminados,
    conceptos_desvinculados:
      data.conceptos_desvinculados ?? data.conceptos_eliminados ?? 0,
  };
}
