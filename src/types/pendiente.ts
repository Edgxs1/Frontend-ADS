export type TipoPendiente = "estimacion" | "bitacora" | "reporte";

export interface TareaPendiente {
  id: string;
  tipo: TipoPendiente;
  id_obra: string;
  obra: string;
  obra_clave?: string | null;
  obra_nombre?: string | null;
  titulo: string;
  descripcion: string;
  estado: string;
  fecha: string | null;
  ruta: string;
  ruta_destino?: string;
  id_referencia?: string;
}
