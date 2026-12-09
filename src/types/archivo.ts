export interface ArchivoSubidoPor {
  id_usuario: string;
  nombre_completo: string | null;
  rol: string | null;
}

export interface ArchivoRepositorio {
  id_archivo: string;
  id_obra: string;
  id_subido_por: string | null;
  tipo_documento: string;
  categoria_carpeta: string;
  nombre_archivo?: string | null;
  tamano_bytes?: number | null;
  estado_revision?: string | null;
  url_archivo: string;
  created_at?: string | null;
  subido_por?: ArchivoSubidoPor | null;
}
