export type AgrupacionHistorico = "mes" | "semana";

export interface PuntoHistorico {
  periodo: string;
  etiqueta: string;
  fecha: string;
  avance_fisico: number;
  avance_financiero: number;
  avance_programado: number;
}

export interface RecursosFinancieros {
  pagado: number;
  saldo_por_pagar: number;
  retenciones: number;
  ejercido_aprobado: number;
  en_tramite_revision: number;
  saldo_contractual_por_ejercer: number;
  retenciones_acumuladas: number;
}

export interface ContadoresOperativos {
  reportes_diarios: { validados: number; por_revisar: number };
  notas_bitacora: { firmadas: number; pendientes_firma: number };
  estimaciones: Record<string, number>;
}

export interface AlertaEjecutiva {
  tipo: string;
  mensaje: string;
}

export interface PanelEjecutivo {
  semaforo: {
    spi: number | null;
    estado: "En tiempo" | "Riesgo moderado" | "Atraso crítico" | "Sin datos";
    color: "verde" | "ambar" | "rojo" | "gris";
    detalle: string;
  };
  alertas: AlertaEjecutiva[];
  tope_25: {
    contrato_base: number;
    limite_25: number;
    ejercido_adicional_extraordinario: number;
    porcentaje_uso: number;
    advertencia_80: boolean;
  };
  amortizacion_anticipo: {
    porcentaje_anticipo: number | null;
    anticipo_otorgado: number;
    anticipo_amortizado: number;
    saldo_por_amortizar: number;
    retencion_inspeccion_vigilancia_acumulada: number;
    retenciones_por_atraso_acumuladas: number;
  };
  radar: {
    problematicas_abiertas: number;
    interferencias_abiertas: number;
    horas_lluvia_acumuladas: number;
    incidencias: Array<{
      id: string;
      tipo: "Problematica" | "Interferencia";
      estado: string;
      descripcion: string;
      fecha: string | null;
      fecha_reporte: string | null;
    }>;
  };
}

export interface DashboardIndicadores {
  avance_general: number;
  avance_fisico_real: number;
  avance_fisico_programado: number;
  avance_financiero_real: number;
  avance_financiero_programado: number;
  avance_tiempo: number;
  avance_fisico_monetizado: { monto: number; porcentaje: number };
  avance_financiero_cobrado: { monto: number; porcentaje: number };
  desfase_fisico_financiero: { monto: number; pp: number };
  desfase_alerta: boolean;
  importe_contrato: number;
  importe_contrato_base: number;
  importe_adendas_vigentes: number;
  monto_contractual_vigente_sin_iva: number;
  monto_contractual_vigente_con_iva: number;
  monto_ejercido_aprobado: number;
  monto_en_tramite_revision: number;
  importe_ejecutado: number;
  importe_fisico_monetizado: number;
  fecha_corte: string;
  recursos_financieros: RecursosFinancieros;
  contadores: ContadoresOperativos;
  historico: PuntoHistorico[];
  panel_ejecutivo: PanelEjecutivo | null;
}
