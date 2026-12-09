"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CalendarClock, CircleDollarSign, ShieldAlert, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { dashboardService } from "@/services/dashboard";
import { formatDateMX, formatearMonedaMXN, formatearPorcentaje } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AgrupacionHistorico, DashboardIndicadores, PanelEjecutivo } from "@/types/dashboard";

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse bg-slate-200", className)} />;
}

function EstadoVacio({ titulo, descripcion, className }: { titulo: string; descripcion: string; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center", className)}>
      <p className="text-sm font-medium text-slate-900">{titulo}</p>
      <p className="mt-1 text-sm text-slate-500">{descripcion}</p>
    </div>
  );
}

function EstadoError({ mensaje }: { mensaje: string }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
      {mensaje}
    </div>
  );
}

interface Props {
  idObra: string;
  nombreObra: string;
  rol: string | null;
}

const AGRUPACIONES: { value: AgrupacionHistorico; label: string }[] = [
  { value: "mes", label: "Mensual" },
  { value: "semana", label: "Semanal" },
];

const SEMAFORO: Record<PanelEjecutivo["semaforo"]["color"], string> = {
  verde: "bg-emerald-100 text-emerald-800 border-emerald-200",
  ambar: "bg-amber-100 text-amber-800 border-amber-200",
  rojo: "bg-red-100 text-red-800 border-red-200",
  gris: "bg-slate-100 text-slate-700 border-slate-200",
};

function Indicador({ titulo, valor, detalle, icono }: { titulo: string; valor: string; detalle: string; icono: React.ReactNode }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
        <span className="rounded-xl bg-slate-100 p-2 text-slate-600">{icono}</span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{valor}</p>
      <p className="mt-1 text-sm text-slate-500">{detalle}</p>
    </article>
  );
}

function BarraRecurso({ etiqueta, valor, total, color }: { etiqueta: string; valor: number; total: number; color: string }) {
  const porcentaje = total > 0 ? Math.max(0, Math.min(100, (valor / total) * 100)) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
        <span className="text-slate-600">{etiqueta}</span>
        <span className="font-medium text-slate-900">{formatearMonedaMXN(valor)}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${porcentaje}%` }} />
      </div>
    </div>
  );
}

function GraficaCurvaS({ datos }: { datos: DashboardIndicadores["historico"] }) {
  if (datos.length === 0) {
    return <EstadoVacio titulo="Sin histórico disponible" descripcion="Cuando existan estimaciones aprobadas o reportes validados aparecerá la curva de avance." className="py-10" />;
  }

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={datos} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" />
          <XAxis dataKey="etiqueta" tick={{ fill: "#475569", fontSize: 12 }} />
          <YAxis domain={[0, 100]} tickFormatter={(value: number) => `${value}%`} tick={{ fill: "#475569", fontSize: 12 }} width={48} />
          <Tooltip
            formatter={(value) => `${Number(value ?? 0).toFixed(2)}%`}
            labelFormatter={(_, payload) => {
              const punto = payload?.[0]?.payload as DashboardIndicadores["historico"][number] | undefined;
              return punto ? `Corte ${formatDateMX(punto.fecha)}` : "Corte";
            }}
          />
          <Legend />
          <Line type="monotone" dataKey="avance_programado" name="Programado (tiempo)" stroke="#64748b" strokeDasharray="6 4" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="avance_fisico" name="Físico real" stroke="#0f766e" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
          <Line type="monotone" dataKey="avance_financiero" name="Financiero (cobrado)" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function TarjetaAvanceF4502({
  titulo,
  monto,
  secundario,
  detalle,
  alerta,
}: {
  titulo: string;
  monto: string;
  secundario: string;
  detalle: string;
  alerta?: boolean;
}) {
  return (
    <article className={cn("rounded-2xl border bg-white p-4 shadow-sm", alerta ? "border-amber-300 bg-amber-50" : "border-slate-200")}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className="mt-3 text-2xl font-bold text-slate-900">{monto}</p>
      <p className="mt-1 text-sm font-medium text-slate-700">{secundario}</p>
      <p className="mt-1 text-sm text-slate-500">{detalle}</p>
      {alerta ? <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-amber-800"><AlertTriangle className="h-3.5 w-3.5" /> Desviación relevante detectada</p> : null}
    </article>
  );
}

function GraficaPastelFinanciera({ datos }: { datos: DashboardIndicadores }) {
  const recursos = datos.recursos_financieros;
  const crudo = [
    { nombre: "Ejercido aprobado", valor: recursos?.ejercido_aprobado ?? datos.monto_ejercido_aprobado ?? 0, color: "#059669" },
    { nombre: "En trámite", valor: recursos?.en_tramite_revision ?? datos.monto_en_tramite_revision ?? 0, color: "#0284c7" },
    { nombre: "Saldo por ejercer", valor: recursos?.saldo_contractual_por_ejercer ?? 0, color: "#94a3b8" },
    { nombre: "Retenciones", valor: recursos?.retenciones_acumuladas ?? recursos?.retenciones ?? 0, color: "#d97706" },
  ];
  const filtrados = crudo.filter((d) => d.valor > 0);
  if (filtrados.length === 0) {
    return <EstadoVacio titulo="Sin distribución financiera" descripcion="Aún no hay montos aprobados, en trámite o retenidos para graficar." className="py-8" />;
  }
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip formatter={(value) => formatearMonedaMXN(Number(value ?? 0))} />
          <Legend />
          <Pie data={filtrados} dataKey="valor" nameKey="nombre" cx="50%" cy="50%" outerRadius={78} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(1)}%`}>
            {filtrados.map((d) => (
              <Cell key={d.nombre} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function PanelEjecutivoDirectivo({ panel, fechaCorte }: { panel: PanelEjecutivo; fechaCorte: string }) {
  const sem = panel.semaforo;
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Panel Ejecutivo y Control de Riesgos</p>
          <p className="mt-1 text-sm text-slate-500">Visión estratégica para toma de decisiones (corte {formatDateMX(fechaCorte)}).</p>
        </div>
        <span className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold", SEMAFORO[sem.color])}>
          <ShieldAlert className="h-3.5 w-3.5" />
          {sem.estado}{sem.spi !== null ? ` · SPI ${sem.spi.toFixed(2)}` : ""}
        </span>
      </div>

      {panel.alertas.length > 0 && (
        <div className="space-y-2">
          {panel.alertas.map((a, i) => (
            <div key={`${a.tipo}-${i}`} className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{a.mensaje}</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tope 25% (Adicional/Extraordinaria)</p>
          <p className="mt-2 text-xl font-bold text-slate-900">{formatearPorcentaje(panel.tope_25.porcentaje_uso)}</p>
          <p className="mt-1 text-sm text-slate-600">{formatearMonedaMXN(panel.tope_25.ejercido_adicional_extraordinario)} de {formatearMonedaMXN(panel.tope_25.limite_25)} (límite)</p>
          <p className="mt-1 text-xs text-slate-500">Base contrato: {formatearMonedaMXN(panel.tope_25.contrato_base)}</p>
          <div className="mt-3 h-2 rounded-full bg-slate-100">
            <div className={cn("h-2 rounded-full", panel.tope_25.advertencia_80 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${Math.min(100, panel.tope_25.porcentaje_uso)}%` }} />
          </div>
          {panel.tope_25.advertencia_80 && <p className="mt-2 text-xs font-medium text-amber-700">Advertencia: se alcanzó el 80% del límite.</p>}
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amortización de anticipo</p>
          <dl className="mt-2 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Anticipo otorgado</dt><dd className="font-medium text-slate-900">{formatearMonedaMXN(panel.amortizacion_anticipo.anticipo_otorgado)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Amortizado</dt><dd className="font-medium text-slate-900">{formatearMonedaMXN(panel.amortizacion_anticipo.anticipo_amortizado)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Saldo por amortizar</dt><dd className="font-medium text-slate-900">{formatearMonedaMXN(panel.amortizacion_anticipo.saldo_por_amortizar)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Ret. inspección/vigilancia</dt><dd className="font-medium text-slate-900">{formatearMonedaMXN(panel.amortizacion_anticipo.retencion_inspeccion_vigilancia_acumulada)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Ret. por atraso</dt><dd className="font-medium text-slate-900">{formatearMonedaMXN(panel.amortizacion_anticipo.retenciones_por_atraso_acumuladas)}</dd></div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Radar de problemáticas</p>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-red-50 p-2"><p className="text-lg font-bold text-red-700">{panel.radar.problematicas_abiertas}</p><p className="text-[11px] text-red-700">Problemáticas</p></div>
            <div className="rounded-lg bg-amber-50 p-2"><p className="text-lg font-bold text-amber-700">{panel.radar.interferencias_abiertas}</p><p className="text-[11px] text-amber-700">Interferencias</p></div>
            <div className="rounded-lg bg-sky-50 p-2"><p className="text-lg font-bold text-sky-700">{panel.radar.horas_lluvia_acumuladas.toFixed(1)}</p><p className="text-[11px] text-sky-700">Horas lluvia</p></div>
          </div>
          <p className="mt-2 text-xs text-slate-500">Incidencias abiertas detectadas en reportes validados.</p>
        </div>
      </div>

      {panel.radar.incidencias.length > 0 && (
        <div className="overflow-x-auto">
          <table className="min-w-[680px] text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><th className="py-2 pr-3">Tipo</th><th className="py-2 pr-3">Estado</th><th className="py-2 pr-3">Fecha</th><th className="py-2">Descripción</th></tr></thead>
            <tbody>
              {panel.radar.incidencias.map((inc) => (
                <tr key={inc.id} className="border-b border-slate-100 align-top">
                  <td className="py-2 pr-3 font-medium text-slate-700">{inc.tipo === "Problematica" ? "Problemática" : "Interferencia"}</td>
                  <td className="py-2 pr-3 text-slate-600">{inc.estado}</td>
                  <td className="py-2 pr-3 text-slate-600">{formatDateMX(inc.fecha ?? inc.fecha_reporte)}</td>
                  <td className="py-2 text-slate-700">{inc.descripcion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function TableroObra({ idObra, nombreObra, rol }: Props) {
  const [agrupacion, setAgrupacion] = useState<AgrupacionHistorico>("mes");
  const [datos, setDatos] = useState<DashboardIndicadores | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    const cargar = async () => {
      setCargando(true);
      setError(null);
      try {
        const respuesta = await dashboardService.obtener(idObra, agrupacion);
        if (activo) setDatos(respuesta);
      } catch (err: unknown) {
        if (activo) {
          setDatos(null);
          setError(err instanceof Error ? err.message : "No se pudo cargar el dashboard de la obra");
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    void cargar();
    return () => { activo = false; };
  }, [agrupacion, idObra]);

  if (cargando) {
    return (
      <section className="space-y-4" aria-label="Cargando dashboard">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <Skeleton className="h-96 rounded-2xl" />
      </section>
    );
  }

  if (error) return <EstadoError mensaje={error} />;
  if (!datos) return <EstadoVacio titulo="Sin datos del dashboard" descripcion="No se encontraron indicadores para esta obra." />;

  const totalRecursos = Math.max(datos.importe_contrato, datos.recursos_financieros.pagado + datos.recursos_financieros.saldo_por_pagar + datos.recursos_financieros.retenciones);
  const esDirectivo = rol === "Directivo";

  return (
    <section className="space-y-6" aria-label={`Dashboard de ${nombreObra}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">Obra activa</p>
          <h2 className="text-xl font-semibold text-slate-900">{nombreObra}</h2>
          <p className="mt-1 text-sm text-slate-500">Corte: {formatDateMX(datos.fecha_corte)} · Monto vigente (sin IVA): {formatearMonedaMXN(datos.monto_contractual_vigente_sin_iva)}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-500">Agrupar por</span>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {AGRUPACIONES.map((opcion) => (
              <button
                key={opcion.value}
                type="button"
                onClick={() => setAgrupacion(opcion.value)}
                className={cn("rounded-lg px-3 py-1.5 text-sm font-medium transition-colors", agrupacion === opcion.value ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}
              >
                {opcion.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {datos.desfase_alerta && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p className="text-sm">
            Desfase detectado: el avance físico real ({formatearPorcentaje(datos.avance_fisico_real)}) va por debajo del avance de tiempo ({formatearPorcentaje(datos.avance_tiempo)}).
          </p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Indicador titulo="Avance General" valor={formatearPorcentaje(datos.avance_general ?? datos.avance_fisico_real)} detalle={`Avance físico real: ${formatearPorcentaje(datos.avance_fisico_real)} · Monetizado: ${formatearMonedaMXN(datos.importe_fisico_monetizado)}`} icono={<TrendingUp className="h-5 w-5" />} />
        <Indicador titulo="Avance financiero" valor={formatearPorcentaje(datos.avance_financiero_real)} detalle={`Aprobado ${formatearMonedaMXN(datos.monto_ejercido_aprobado)} · En trámite ${formatearMonedaMXN(datos.monto_en_tramite_revision)}`} icono={<CircleDollarSign className="h-5 w-5" />} />
        <Indicador titulo="Avance de tiempo" valor={formatearPorcentaje(datos.avance_tiempo)} detalle="Según vigencia contractual (con adendas de tiempo)" icono={<CalendarClock className="h-5 w-5" />} />
        <Indicador titulo="Monto contractual vigente" valor={formatearMonedaMXN(datos.monto_contractual_vigente_sin_iva)} detalle={`Base ${formatearMonedaMXN(datos.importe_contrato_base)} · Adendas ${formatearMonedaMXN(datos.importe_adendas_vigentes)} · Con IVA ${formatearMonedaMXN(datos.monto_contractual_vigente_con_iva)}`} icono={<CircleDollarSign className="h-5 w-5" />} />
      </div>

      {/* F45-02: Avances separados (monto y % / pp) */}
      <div className="grid gap-4 md:grid-cols-3">
        <TarjetaAvanceF4502
          titulo="Avance Físico Monetizado"
          monto={formatearMonedaMXN(datos.avance_fisico_monetizado.monto)}
          secundario={formatearPorcentaje(datos.avance_fisico_monetizado.porcentaje)}
          detalle="Trabajo ejecutado y validado al corte"
        />
        <TarjetaAvanceF4502
          titulo="Avance Financiero Cobrado"
          monto={formatearMonedaMXN(datos.avance_financiero_cobrado.monto)}
          secundario={formatearPorcentaje(datos.avance_financiero_cobrado.porcentaje)}
          detalle="Monto aprobado/cobrado acumulado"
          alerta={Math.abs(datos.desfase_fisico_financiero.pp) > 5}
        />
        <TarjetaAvanceF4502
          titulo="Desfase Físico-Financiero"
          monto={formatearMonedaMXN(datos.desfase_fisico_financiero.monto)}
          secundario={`${datos.desfase_fisico_financiero.pp.toFixed(2)} pp`}
          detalle="Cobrado menos físico monetizado"
          alerta={datos.desfase_alerta || Math.abs(datos.desfase_fisico_financiero.pp) > 5}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-4">
            <p className="text-sm font-semibold text-slate-900">Curva S de avance</p>
            <p className="mt-1 text-sm text-slate-500">Programado (tiempo) vs físico real (reportes validados) vs financiero (estimaciones aprobadas).</p>
          </div>
          <GraficaCurvaS datos={datos.historico} />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-semibold text-slate-900">Distribución financiera</p>
          <p className="mt-1 text-sm text-slate-500">Sobre monto vigente {formatearMonedaMXN(datos.importe_contrato)} (sin IVA).</p>
          <div className="mt-5 space-y-4">
            <BarraRecurso etiqueta="Aprobado / pagado" valor={datos.recursos_financieros.ejercido_aprobado} total={totalRecursos} color="bg-emerald-500" />
            <BarraRecurso etiqueta="En trámite (revisión)" valor={datos.recursos_financieros.en_tramite_revision} total={totalRecursos} color="bg-sky-500" />
            <BarraRecurso etiqueta="Saldo por ejercer" valor={datos.recursos_financieros.saldo_contractual_por_ejercer} total={totalRecursos} color="bg-slate-300" />
            <BarraRecurso etiqueta="Retenciones acumuladas" valor={datos.recursos_financieros.retenciones_acumuladas} total={totalRecursos} color="bg-amber-500" />
          </div>
          <div className="mt-5">
            <p className="text-sm font-medium text-slate-700">Distribución (pastel)</p>
            <GraficaPastelFinanciera datos={datos} />
          </div>
          <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
            <div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Ejercido total</dt><dd className="font-semibold text-slate-900">{formatearMonedaMXN(datos.importe_ejecutado)}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Saldo por ejercer</dt><dd className="font-semibold text-slate-900">{formatearMonedaMXN(datos.recursos_financieros.saldo_contractual_por_ejercer)}</dd></div>
          </dl>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reportes diarios</p>
          <p className="mt-2 text-sm text-slate-700"><span className="font-semibold text-slate-900">{datos?.contadores?.reportes_diarios?.validados ?? 0}</span> validados · <span className="font-semibold text-slate-900">{datos?.contadores?.reportes_diarios?.por_revisar ?? 0}</span> por revisar</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Notas de bitácora</p>
          <p className="mt-2 text-sm text-slate-700"><span className="font-semibold text-slate-900">{datos?.contadores?.notas_bitacora?.firmadas ?? 0}</span> firmadas · <span className="font-semibold text-slate-900">{datos?.contadores?.notas_bitacora?.pendientes_firma ?? 0}</span> pendientes</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Estimaciones por estatus</p>
          <p className="mt-2 text-sm text-slate-700">
            {Object.keys(datos?.contadores?.estimaciones ?? {}).length === 0
              ? "Sin estimaciones"
              : Object.entries(datos?.contadores?.estimaciones ?? {}).map(([k, v]) => `${k}: ${v}`).join(" · ")}
          </p>
        </div>
      </div>

      {esDirectivo && datos.panel_ejecutivo && <PanelEjecutivoDirectivo panel={datos.panel_ejecutivo} fechaCorte={datos.fecha_corte} />}
    </section>
  );
}
