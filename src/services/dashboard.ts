import { apiFetch, leerMensajeError } from "@/lib/api";
import type { AgrupacionHistorico, DashboardIndicadores } from "@/types";

type AvanceCrudo =
  | { monto?: unknown; porcentaje?: unknown }
  | number
  | null
  | undefined;

function numeroSeguro(valor: unknown, fallback = 0): number {
  const n = Number(valor);
  return Number.isFinite(n) ? n : fallback;
}

function normalizarAvance(
  valor: AvanceCrudo,
  montoFallback: number,
): { monto: number; porcentaje: number } {
  if (valor && typeof valor === "object") {
    return {
      monto: numeroSeguro(valor.monto, montoFallback),
      porcentaje: numeroSeguro(valor.porcentaje, 0),
    };
  }
  if (typeof valor === "number") {
    return { monto: montoFallback, porcentaje: numeroSeguro(valor, 0) };
  }
  return { monto: montoFallback, porcentaje: 0 };
}

export const dashboardService = {
  async obtener(idObra: string, agrupacion: AgrupacionHistorico = "mes"): Promise<DashboardIndicadores> {
    const params = new URLSearchParams({ agrupacion });
    const response = await apiFetch(`/api/v1/obras/${idObra}/dashboard?${params.toString()}`);

    if (!response.ok) {
      throw new Error(
        await leerMensajeError(response, "No se pudieron obtener los indicadores de la obra."),
      );
    }

    const body = (await response.json().catch(() => null)) as {
      data?: Partial<DashboardIndicadores> & {
        avance_fisico_monetizado?: AvanceCrudo;
        avance_financiero_cobrado?: AvanceCrudo;
        desfase_fisico_financiero?: { monto?: unknown; pp?: unknown } | number | null;
      };
    } | null;
    const data = (body?.data ?? {}) as Partial<DashboardIndicadores> & {
      avance_fisico_monetizado?: AvanceCrudo;
      avance_financiero_cobrado?: AvanceCrudo;
      desfase_fisico_financiero?: { monto?: unknown; pp?: unknown } | number | null;
    };

    const importeContrato = numeroSeguro(data.importe_contrato, 0);
    const fisico = normalizarAvance(data.avance_fisico_monetizado, numeroSeguro(data.importe_fisico_monetizado, 0));
    const financiero = normalizarAvance(
      data.avance_financiero_cobrado,
      numeroSeguro(data.monto_ejercido_aprobado ?? data.importe_ejecutado, 0),
    );
    const desfaseCrudo = data.desfase_fisico_financiero;
    const desfase =
      desfaseCrudo && typeof desfaseCrudo === "object"
        ? {
            monto: numeroSeguro(desfaseCrudo.monto, financiero.monto - fisico.monto),
            pp: numeroSeguro(desfaseCrudo.pp, financiero.porcentaje - fisico.porcentaje),
          }
        : {
            monto: numeroSeguro(desfaseCrudo, financiero.monto - fisico.monto),
            pp: numeroSeguro(financiero.porcentaje - fisico.porcentaje, 0),
          };

    const contadores = data.contadores ?? ({} as DashboardIndicadores["contadores"]);
    const normalizado: DashboardIndicadores = {
      avance_general: numeroSeguro(data.avance_general, numeroSeguro(data.avance_fisico_real, fisico.porcentaje)),
      avance_fisico_real: numeroSeguro(data.avance_fisico_real, fisico.porcentaje),
      avance_fisico_programado: numeroSeguro(data.avance_fisico_programado, 0),
      avance_financiero_real: numeroSeguro(data.avance_financiero_real, financiero.porcentaje),
      avance_financiero_programado: numeroSeguro(data.avance_financiero_programado, 0),
      avance_tiempo: numeroSeguro(data.avance_tiempo, numeroSeguro(data.avance_fisico_programado, 0)),
      avance_fisico_monetizado: fisico,
      avance_financiero_cobrado: financiero,
      desfase_fisico_financiero: desfase,
      desfase_alerta: Boolean(data.desfase_alerta),
      importe_contrato: importeContrato,
      importe_contrato_base: numeroSeguro(data.importe_contrato_base, 0),
      importe_adendas_vigentes: numeroSeguro(data.importe_adendas_vigentes, 0),
      monto_contractual_vigente_sin_iva: numeroSeguro(data.monto_contractual_vigente_sin_iva, importeContrato),
      monto_contractual_vigente_con_iva: numeroSeguro(data.monto_contractual_vigente_con_iva, 0),
      monto_ejercido_aprobado: numeroSeguro(data.monto_ejercido_aprobado, financiero.monto),
      monto_en_tramite_revision: numeroSeguro(data.monto_en_tramite_revision, 0),
      importe_ejecutado: numeroSeguro(data.importe_ejecutado, financiero.monto),
      importe_fisico_monetizado: numeroSeguro(data.importe_fisico_monetizado, fisico.monto),
      fecha_corte: data.fecha_corte ?? "",
      recursos_financieros: {
        pagado: numeroSeguro(data.recursos_financieros?.pagado, 0),
        saldo_por_pagar: numeroSeguro(data.recursos_financieros?.saldo_por_pagar, 0),
        retenciones: numeroSeguro(data.recursos_financieros?.retenciones, 0),
        ejercido_aprobado: numeroSeguro(data.recursos_financieros?.ejercido_aprobado, financiero.monto),
        en_tramite_revision: numeroSeguro(data.recursos_financieros?.en_tramite_revision, 0),
        saldo_contractual_por_ejercer: numeroSeguro(data.recursos_financieros?.saldo_contractual_por_ejercer, 0),
        retenciones_acumuladas: numeroSeguro(data.recursos_financieros?.retenciones_acumuladas, numeroSeguro(data.recursos_financieros?.retenciones, 0)),
      },
      contadores: {
        reportes_diarios: {
          validados: numeroSeguro(contadores.reportes_diarios?.validados, 0),
          por_revisar: numeroSeguro(contadores.reportes_diarios?.por_revisar, 0),
        },
        notas_bitacora: {
          firmadas: numeroSeguro(contadores.notas_bitacora?.firmadas, 0),
          pendientes_firma: numeroSeguro(contadores.notas_bitacora?.pendientes_firma, 0),
        },
        estimaciones: contadores.estimaciones ?? {},
      },
      historico: Array.isArray(data.historico) ? data.historico : [],
      panel_ejecutivo: data.panel_ejecutivo ?? null,
    };

    return normalizado;
  },
};
