import { supabase } from "@/lib/supabase";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
).replace(/\/+$/, "");

export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const ruta = path.startsWith("/") ? path : `/${path}`;
  const response = await fetch(`${API_URL}${ruta}`, { ...options, headers });

  if (response.status === 401 || response.status === 403) {
    const copia = response.clone();
    const body = (await copia.json().catch(() => null)) as
      | { error?: { details?: { code?: string } } }
      | null;

    const code = body?.error?.details?.code;
    if (code === "CUENTA_DESACTIVADA" || code === "USUARIO_DESACTIVADO") {
      await supabase.auth.signOut().catch(() => undefined);
      if (typeof window !== "undefined") {
        window.location.replace("/login?motivo=desactivada");
      }
    }
  }

  if (response.status >= 400) {
    const mensaje = await leerMensajeError(
      response.clone(),
      `Error ${response.status} al llamar a la API.`,
    );
    const error = new Error(mensaje) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  const cuerpo = (await response
    .clone()
    .json()
    .catch(() => null)) as { success?: boolean; error?: { message?: string } } | null;
  if (cuerpo && cuerpo.success === false) {
    const mensaje = traducirMensajeError(
      cuerpo.error?.message ?? "Error al llamar a la API.",
    );
    const error = new Error(mensaje) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  return response;
}

interface CuerpoError {
  error?: { message?: string };
}

/**
 * Respaldo de traducción (RNF4.4): si el backend (o Supabase) devolviera
 * algún mensaje en inglés, se muestra siempre en español en la interfaz.
 */
export function traducirMensajeError(mensaje: string): string {
  if (/already been registered|already exists/i.test(mensaje)) {
    return "Ya existe un usuario registrado con este correo electrónico.";
  }
  if (/invalid login credentials/i.test(mensaje)) {
    return "Correo electrónico o contraseña incorrectos.";
  }
  if (/email rate limit exceeded|over_email_send_rate_limit|rate limit/i.test(mensaje)) {
    return "Se excedió el límite de envío de correos. Intenta nuevamente en unos minutos.";
  }
  if (/password should be at least|weak password/i.test(mensaje)) {
    return "La contraseña no cumple con los requisitos mínimos de seguridad.";
  }
  if (/user not found/i.test(mensaje)) {
    return "No se encontró un usuario con los datos proporcionados.";
  }
  return mensaje;
}

export async function leerMensajeError(
  response: Response,
  fallback: string,
): Promise<string> {
  const body = (await response.json().catch(() => null)) as CuerpoError | null;
  return traducirMensajeError(body?.error?.message ?? fallback);
}
