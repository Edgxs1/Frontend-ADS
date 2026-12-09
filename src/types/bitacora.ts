export type EstadoNota = "Abierta" | "Pendiente de Firma" | "Completada";

export interface MetadatoFirma {
  sello_digital?: string;
  cadena_original?: string;
  no_certificado?: string;
  timestamp_sellado?: string;
  hash_contenido?: string;
  algoritmo?: string;
  id_usuario?: string;
  nombre?: string;
  rol?: string;
  firmante?: { id_usuario?: string; nombre?: string; rol?: string };
}

export interface MetadatosFirmasBitacora {
  superintendente?: MetadatoFirma;
  supervisor?: MetadatoFirma;
  residente?: MetadatoFirma;
}

export interface NotaBitacora {
  id_nota: string;
  id_obra: string;
  id_creador: string;
  texto: string;
  estado: EstadoNota;
  created_at: string;
  creador_correo: string | null;
  firma_superintendente: string | null;
  firma_supervisor: string | null;
  firma_residente: string | null;
  metadatos_firmas?: MetadatosFirmasBitacora | null;
}

export interface CrearNotaInput {
  texto: string;
}

export interface EditarNotaInput {
  texto: string;
}
