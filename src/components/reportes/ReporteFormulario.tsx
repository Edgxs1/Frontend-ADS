"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { actualizarReporte, crearReporte, subirFotos } from "@/services/reporte";
import { getRecursosPorObra, type RecursoCatalogoObra } from "@/services/recurso";
import { getCatalogosPorObra } from "@/services/catalogo";
import { getContrato } from "@/services/contrato";
import { mensajeTextoInvalido } from "@/lib/validacion-texto";
import type { CrearReporteInput, Reporte } from "@/types";
import type {
  EstadoEPP,
  EstadoSenalamiento,
  EstadoSuministro,
  EstadoSufrimiento,
  EstadoTiempo,
  EstadoTipoDia,
} from "@/types/reporte";

interface CatalogoConcepto {
  id_concepto: string;
  clave?: string;
  descripcion: string;
  unidad_medida?: string;
  unidad?: string;
  precio_unitario?: number;
  cantidad?: number;
}

const ESTADOS_TIPO_DIA = ["Laborado", "No laborado"] as const;
const ESTADOS_TIEMPO = ["Soleado", "Nublado", "Lluvia moderada", "Lluvia intensa"] as const;
const ESTADOS_SEÑALAMIENTO = ["Buen estado", "Mal estado", "Suficiente", "Insuficiente"] as const;
const ESTADOS_EPP = ["Completo", "Incompleto", "Suficiente", "Insuficiente"] as const;
const ESTADOS_SUMINISTRO = ["En existencia", "Sin materiales"] as const;
const ESTADOS_SUFRIMIENTO = ["Suficiente", "Insuficiente"] as const;

const MAX_FOTOS = 6;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_MB = 5;
const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"];
const MENSAJE_MAX_FOTOS = "Máximo 6 fotografías permitidas por reporte diario";
const MENSAJE_FALLO_SUBIDA =
  "El reporte se guardó correctamente, pero falló la subida de las fotos. Puedes reintentar subirlas desde el detalle";

interface FotoSeleccionada {
  id: string;
  archivo: File;
  url: string;
}

const esquemaCondicionante = z.object({
  condicionante: z.string().optional(),
  estatus: z.string().optional(),
  semaforo: z.string().optional(),
  frente: z.string().optional(),
});

const esquemaProblematica = z.object({
  fecha: z.string().optional(),
  problematica: z.string().optional(),
  acciones_a_seguir: z.string().optional(),
  status: z.string().optional(),
  solucionado: z.boolean().optional(),
});

const esquemaInterferencia = z.object({
  fecha: z.string().optional(),
  interferencia: z.string().optional(),
  status: z.string().optional(),
  fecha_solucion: z.string().optional(),
});

const esquemaConceptoRelevante = z.object({
  clave: z.string().optional(),
  concepto: z.string().optional(),
  fecha_inicio: z.string().optional(),
  fecha_termino: z.string().optional(),
  cantidad_proyecto: z.coerce.number().optional(),
  cantidad_acumulada: z.coerce.number().optional(),
  cantidad_adicional: z.coerce.number().optional(),
  unidad: z.string().optional(),
});

const esquemaRecursoUtilizado = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
);

const esquemaReporte = z.object({
  fecha_reporte: z.string().min(1, "Requerida"),
  actividades_realizadas: z.string().trim().min(10, "Mínimo 10 caracteres"),
  notas_relevantes: z.string().trim().optional().or(z.literal("")),
  hora_lluvia: z.string().optional().or(z.literal("")),
  tipo_dia: z.string().optional().or(z.literal("")),
  estado_tiempo: z.string().optional().or(z.literal("")),
  senalamiento_preventivo: z.string().optional().or(z.literal("")),
  equipo_proteccion: z.string().optional().or(z.literal("")),
  suministro_materiales: z.string().optional().or(z.literal("")),
  estado_personal: z.string().optional().or(z.literal("")),
  estado_maquinaria: z.string().optional().or(z.literal("")),
  estado_equipo: z.string().optional().or(z.literal("")),
  avance_general: z.coerce.number().min(0, "No puede ser negativo").max(100, "No puede ser mayor a 100"),
  fecha_estimada_conclusion: z.string().min(1, "Requerida"),
  condicionantes: z.array(esquemaCondicionante).default([]),
  problematica: z.array(esquemaProblematica).default([]),
  interferencias: z.array(esquemaInterferencia).default([]),
  conceptos_relevantes: z.array(esquemaConceptoRelevante).default([]),
  recursos_utilizados: z.array(esquemaRecursoUtilizado).default([]),
  recursos_tabla: z
    .array(
      z.object({
        id_recurso: z.string(),
        tipo: z.string().nullable().optional(),
        descripcion: z.string(),
        cantidad: z.coerce.number().int().min(0).max(5000).optional(),
        cantidad_activa: z.coerce.number().int().min(0).max(1000).optional(),
        cantidad_inactiva: z.coerce.number().int().min(0).max(1000).optional(),
      }),
    )
    .default([]),
});

type FormInput = z.input<typeof esquemaReporte>;
type FormValues = z.output<typeof esquemaReporte>;

const VALORES_INICIALES: FormValues = {
  fecha_reporte: new Date().toISOString().slice(0,10),
  actividades_realizadas: "",
  notas_relevantes: "",
  hora_lluvia: "",
  tipo_dia: undefined,
  estado_tiempo: undefined,
  senalamiento_preventivo: undefined,
  equipo_proteccion: undefined,
  suministro_materiales: undefined,
  estado_personal: undefined,
  estado_maquinaria: undefined,
  estado_equipo: undefined,
  avance_general: 0,
  fecha_estimada_conclusion: "",
  condicionantes: [],
  problematica: [],
  interferencias: [],
  conceptos_relevantes: [],
  recursos_utilizados: [],
  recursos_tabla: [],
};

interface ReporteFormularioProps {
  idObra: string;
  onCreado: (reporte: Reporte) => void;
  onCerrar: () => void;
  reporteInicial?: Reporte | null;
}

export function ReporteFormulario({
  idObra,
  onCreado,
  onCerrar,
  reporteInicial,
}: ReporteFormularioProps) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
    setValue,
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(esquemaReporte),
    defaultValues: VALORES_INICIALES,
  });

  const {
    fields: condicionantesFields,
    append: appendCondicionante,
    remove: removeCondicionante,
  } = useFieldArray({ control, name: "condicionantes" });
  const {
    fields: problematicaFields,
    append: appendProblematica,
    remove: removeProblematica,
  } = useFieldArray({ control, name: "problematica" });
  const {
    fields: interferenciasFields,
    append: appendInterferencia,
    remove: removeInterferencia,
  } = useFieldArray({ control, name: "interferencias" });
  const {
    fields: conceptosFields,
    append: appendConcepto,
    remove: removeConcepto,
  } = useFieldArray({ control, name: "conceptos_relevantes" });
  const { replace: replaceRecursosTabla } = useFieldArray({
    control,
    name: "recursos_tabla",
  });

  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [catalogoConceptos, setCatalogoConceptos] = useState<CatalogoConcepto[]>([]);
  const [avanceAnterior, setAvanceAnterior] = useState<number | null>(null);
  const [fechaConclusionAnterior, setFechaConclusionAnterior] = useState<string | null>(null);
  const [acumuladoPrevioPorConcepto, setAcumuladoPrevioPorConcepto] = useState<Record<string, number>>({});
  const [fechaInicioContrato, setFechaInicioContrato] = useState<string | null>(null);
  const fechaHoyMx = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const [fotos, setFotos] = useState<FotoSeleccionada[]>([]);
  const [errorFotos, setErrorFotos] = useState<string | null>(null);
  const [avisoFotos, setAvisoFotos] = useState<string | null>(null);
  const [subiendoFotos, setSubiendoFotos] = useState(false);
  const urlsFotos = useRef<Set<string>>(new Set());
  const inputFotos = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const urls = urlsFotos.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  useEffect(() => {
    let activo = true;
    getCatalogosPorObra(idObra)
      .then((data) => {
        if (activo) {
          setCatalogoConceptos(
            (data ?? []).map((concepto) => ({
              ...concepto,
              // El backend devuelve unidad_medida y cantidad (numeric como
              // string en algunos payloads): normalizar para el formulario.
              unidad: concepto.unidad_medida ?? "",
              cantidad: Number(concepto.cantidad ?? 0),
            })),
          );
        }
      })
      .catch(() => {
        if (activo) setCatalogoConceptos([]);
      });
    return () => {
      activo = false;
    };
  }, [idObra]);

  useEffect(() => {
    let activo = true;
    getContrato(idObra)
      .then((contrato) => {
        if (activo) setFechaInicioContrato(contrato?.periodo_ejecucion_inicio ?? null);
      })
      .catch(() => {
        if (activo) setFechaInicioContrato(null);
      });
    return () => { activo = false; };
  }, [idObra]);

  useEffect(() => {
    let activo = true;
    import("@/services/reporte").then(({ getReportes }) =>
      getReportes(idObra).then((reportes) => {
        if (!activo) return;
        const ordenados = [...reportes].sort((a, b) => (a.fecha_reporte || a.created_at.slice(0,10)).localeCompare(b.fecha_reporte || b.created_at.slice(0,10)));
        const actualFecha = reporteInicial?.fecha_reporte ?? null;
        const actualId = reporteInicial?.id_reporte ?? null;
        let previo: Reporte | null = null;
        if (actualFecha) {
          previo = [...ordenados].reverse().find((r) => r.id_reporte !== actualId && (r.fecha_reporte || r.created_at.slice(0,10)) < actualFecha) ?? null;
        } else {
          previo = ordenados.length > 0 ? ordenados[ordenados.length - 1] : null;
        }
        setAvanceAnterior(previo?.avance_general ?? null);
        setFechaConclusionAnterior(previo?.fecha_estimada_conclusion ?? null);
        const acumulados: Record<string, number> = {};
        if (previo && Array.isArray(previo.conceptos_relevantes)) {
          for (const c of previo.conceptos_relevantes) {
            const item = c as Record<string, unknown>;
            const key = String(item.id_concepto ?? item.clave ?? '').trim();
            if (!key) continue;
            const val = Number(item.cantidad_acumulada ?? 0);
            if (Number.isFinite(val)) acumulados[key] = val;
          }
        }
        setAcumuladoPrevioPorConcepto(acumulados);
      }).catch(() => {
        if (activo) { setAvanceAnterior(null); setFechaConclusionAnterior(null); setAcumuladoPrevioPorConcepto({}); }
      })
    );
    return () => { activo = false; };
  }, [idObra, reporteInicial]);

  useEffect(() => {
    let activo = true;
    getRecursosPorObra(idObra)
      .then((recursos: RecursoCatalogoObra[]) => {
        if (!activo) return;
        const existentes = Array.isArray(reporteInicial?.recursos_utilizados)
          ? (reporteInicial.recursos_utilizados as Record<string, unknown>[])
          : [];
        const porId = new Map(
          existentes.map((r) => [String((r['id_recurso'] as string | undefined) ?? ''), r]),
        );
        const filas = recursos.map((recurso) => {
          const prev = porId.get(recurso.id_recurso);
          const tipo = (recurso.tipo ?? '').toString().toUpperCase();
          const activa = Number((prev?.['cantidad_activa'] as number | undefined) ?? (prev?.['cantidad'] as number | undefined) ?? 0);
          const inactiva = Number((prev?.['cantidad_inactiva'] as number | undefined) ?? 0);
          return {
            id_recurso: recurso.id_recurso,
            tipo: recurso.tipo,
            descripcion: recurso.descripcion,
            cantidad: tipo === 'PERSONAL' ? activa : (prev ? activa + inactiva : 0),
            cantidad_activa: prev ? activa : 0,
            cantidad_inactiva: prev ? inactiva : 0,
          };
        });
        // agrega recursos guardados que ya no estén en catálogo
        for (const prev of existentes) {
          const id = String((prev['id_recurso'] as string | undefined) ?? '');
          if (!id || filas.some((f) => f.id_recurso === id)) continue;
          const tipo = String((prev['tipo'] as string | undefined) ?? '').toUpperCase();
          const activa = Number((prev['cantidad_activa'] as number | undefined) ?? (prev['cantidad'] as number | undefined) ?? 0);
          const inactiva = Number((prev['cantidad_inactiva'] as number | undefined) ?? 0);
          filas.push({
            id_recurso: id,
            tipo: (prev['tipo'] as string | null | undefined) ?? null,
            descripcion: String((prev['descripcion'] as string | undefined) ?? ''),
            cantidad: tipo === 'PERSONAL' ? activa : activa + inactiva,
            cantidad_activa: activa,
            cantidad_inactiva: inactiva,
          });
        }
        replaceRecursosTabla(filas);
      })
      .catch(() => {
        if (activo) {
          replaceRecursosTabla([]);
        }
      });
    return () => {
      activo = false;
    };
  }, [idObra, replaceRecursosTabla, reporteInicial]);

  useEffect(() => {
    if (!reporteInicial) return;
    const r = reporteInicial;
    // precarga campos simples y arreglos; recursos_tabla se sincroniza abajo
    setValue('fecha_reporte', r.fecha_reporte ?? r.created_at?.slice(0,10) ?? '');
    setValue('actividades_realizadas', r.actividades_realizadas ?? '');
    setValue('notas_relevantes', r.notas_relevantes ?? '');
    setValue('hora_lluvia', r.hora_lluvia == null ? '' : String(r.hora_lluvia));
    setValue('tipo_dia', (r.tipo_dia ?? '') as FormValues['tipo_dia']);
    setValue('estado_tiempo', (r.estado_tiempo ?? '') as FormValues['estado_tiempo']);
    setValue('senalamiento_preventivo', (r.senalamiento_preventivo ?? '') as FormValues['senalamiento_preventivo']);
    setValue('equipo_proteccion', (r.equipo_proteccion ?? '') as FormValues['equipo_proteccion']);
    setValue('suministro_materiales', (r.suministro_materiales ?? '') as FormValues['suministro_materiales']);
    setValue('estado_personal', (r.estado_personal ?? '') as FormValues['estado_personal']);
    setValue('estado_maquinaria', (r.estado_maquinaria ?? '') as FormValues['estado_maquinaria']);
    setValue('estado_equipo', (r.estado_equipo ?? '') as FormValues['estado_equipo']);
    setValue('avance_general', Number(r.avance_general ?? 0));
    setValue('fecha_estimada_conclusion', r.fecha_estimada_conclusion ?? '');
    setValue('condicionantes', Array.isArray(r.condicionantes) ? r.condicionantes : []);
    setValue('problematica', Array.isArray(r.problematica) ? r.problematica : []);
    setValue('interferencias', Array.isArray(r.interferencias) ? r.interferencias : []);
    setValue('conceptos_relevantes', Array.isArray(r.conceptos_relevantes) ? r.conceptos_relevantes : []);
  }, [reporteInicial, setValue]);

  const quitarFoto = (id: string) => {
    const foto = fotos.find((item) => item.id === id);

    if (foto) {
      URL.revokeObjectURL(foto.url);
      urlsFotos.current.delete(foto.url);
    }

    setFotos((prev) => prev.filter((item) => item.id !== id));
    setErrorFotos(null);
    setAvisoFotos(null);
  };

  const seleccionarFotos = (event: ChangeEvent<HTMLInputElement>) => {
    const archivos = Array.from(event.target.files ?? []);
    event.target.value = "";

    setErrorFotos(null);
    setAvisoFotos(null);

    if (archivos.length === 0) {
      return;
    }

    const disponibles = MAX_FOTOS - fotos.length;

    if (disponibles <= 0) {
      setAvisoFotos(MENSAJE_MAX_FOTOS);
      return;
    }

    const extensionesPermitidas = [".jpg", ".jpeg", ".png", ".webp"];
    const esValida = (archivo: File) => {
      const nombre = archivo.name.toLowerCase();
      const extOk = extensionesPermitidas.some((ext) => nombre.endsWith(ext));
      return TIPOS_FOTO.includes(archivo.type) && extOk;
    };

    const clavesYaSeleccionadas = new Set(
      fotos.map((foto) => `${foto.archivo.name}-${foto.archivo.size}-${foto.archivo.lastModified}`),
    );
    const sinDuplicados = archivos.filter((archivo) => {
      const clave = `${archivo.name}-${archivo.size}-${archivo.lastModified}`;
      if (clavesYaSeleccionadas.has(clave)) return false;
      clavesYaSeleccionadas.add(clave);
      return true;
    });
    const candidatas = sinDuplicados.filter(esValida);
    const formatosInvalidos = sinDuplicados.filter((archivo) => !esValida(archivo));

    if (formatosInvalidos.length > 0) {
      setErrorFotos(
        `Los archivos ${formatosInvalidos
          .map((archivo) => `"${archivo.name}"`)
          .join(", ")} no son formatos permitidos. Usa JPG, PNG o WEBP.`,
      );
    }

    if (candidatas.length > disponibles) {
      setAvisoFotos(MENSAJE_MAX_FOTOS);
    }

    const dentroDelLimite = candidatas.slice(0, disponibles);
    const demasiadoGrandes = dentroDelLimite.filter(
      (archivo) => archivo.size > MAX_BYTES,
    );
    const admitidas = dentroDelLimite.filter(
      (archivo) => archivo.size <= MAX_BYTES,
    );

    if (demasiadoGrandes.length > 0) {
      const mensaje = demasiadoGrandes
        .map((archivo) => `"${archivo.name}" supera el límite de ${MAX_MB} MB`)
        .join("; ");
      setErrorFotos((anterior) => (anterior ? `${anterior} ${mensaje}.` : `${mensaje}.`));
    }

    const nuevas = admitidas.map((archivo, indice) => {
      const url = URL.createObjectURL(archivo);
      urlsFotos.current.add(url);

      return {
        id: `${Date.now()}-${indice}-${archivo.name}`,
        archivo,
        url,
      };
    });

    setFotos((prev) => [...prev, ...nuevas]);
  };

  const recursosTabla = useWatch({ control, name: "recursos_tabla" });
  const conceptosValores = useWatch({ control, name: "conceptos_relevantes" });
  const personal = (recursosTabla ?? []).filter(
    (recurso) => (recurso.tipo ?? "").toUpperCase() === "PERSONAL",
  );
  const maquinaria = (recursosTabla ?? []).filter(
    (recurso) => (recurso.tipo ?? "").toUpperCase() === "MAQUINARIA",
  );
  const equipo = (recursosTabla ?? []).filter(
    (recurso) => (recurso.tipo ?? "").toUpperCase() === "EQUIPO",
  );

  const onSubmit = handleSubmit(async (valores) => {
    setErrorServidor(null);

    const errAct = mensajeTextoInvalido(valores.actividades_realizadas, 'Actividades realizadas', { requerido: true, minLen: 10, maxLen: 5000 });
    if (errAct) { setErrorServidor(errAct); return; }
    const errNotas = mensajeTextoInvalido(valores.notas_relevantes, 'Notas relevantes', { requerido: false, minLen: 5, maxLen: 3000 });
    if (errNotas) { setErrorServidor(errNotas); return; }
    // validaciones cruzadas mínimas en cliente (backend es autoridad)
    const hora = valores.hora_lluvia === '' || valores.hora_lluvia == null ? 0 : Number(valores.hora_lluvia);
    if (Number.isNaN(hora) || hora < 0 || hora > 24) { setErrorServidor('Las horas de lluvia deben estar entre 0 y 24.'); return; }
    if (hora > 0 && valores.estado_tiempo === 'Soleado') { setErrorServidor('Si hay horas de lluvia, el estado del tiempo no puede ser Soleado.'); return; }
    if (avanceAnterior !== null && Number(valores.avance_general) < avanceAnterior) { setErrorServidor(`El avance general no puede ser menor al reporte anterior (${avanceAnterior}%).`); return; }
    const fRep = valores.fecha_reporte;
    const fConc = valores.fecha_estimada_conclusion;
    if (fConc < fRep) { setErrorServidor('La fecha estimada de conclusión no puede ser anterior a la fecha del reporte.'); return; }
    if (fechaConclusionAnterior && fConc !== fechaConclusionAnterior && (valores.notas_relevantes ?? '').trim().length < 15) {
      setErrorServidor('Debes justificar en notas relevantes (mínimo 15 caracteres) el cambio de fecha estimada de conclusión.');
      return;
    }
    for (const c of (valores.conceptos_relevantes ?? [])) {
      const clave = (c.clave ?? '').trim();
      const acum = Number(c.cantidad_acumulada ?? 0);
      const adic = Number(c.cantidad_adicional ?? 0);
      const proj = Number(c.cantidad_proyecto ?? 0);
      if (!clave) continue;
      const prev = acumuladoPrevioPorConcepto[clave] ?? acumuladoPrevioPorConcepto[String((c as Record<string, unknown>).id_concepto ?? '')] ?? 0;
      if (acum < prev) { setErrorServidor(`La cantidad acumulada de ${clave} no puede ser menor al reporte anterior (${prev}).`); return; }
      if (proj > 0 && acum > proj) { setErrorServidor(`La cantidad acumulada de ${clave} no puede exceder la cantidad del proyecto (${proj}).`); return; }
      if (adic > 0 && proj > 0 && acum < proj) { setErrorServidor(`La cantidad adicional de ${clave} solo aplica cuando ya se alcanzó la cantidad del proyecto.`); return; }
      if (c.fecha_inicio && c.fecha_termino && c.fecha_inicio > c.fecha_termino) { setErrorServidor(`En ${clave}, la fecha de inicio no puede ser mayor a la fecha de término.`); return; }
    }
    for (const i of (valores.interferencias ?? [])) {
      const status = (i.status ?? '').trim();
      if (i.fecha_solucion && i.fecha && i.fecha_solucion < i.fecha) { setErrorServidor('La fecha de solución de una interferencia no puede ser menor a la fecha de la interferencia.'); return; }
      if (status && status !== 'Solucionada' && i.fecha_solucion) { setErrorServidor('No debe capturar fecha de solución cuando la interferencia no está solucionada.'); return; }
      if (status === 'Solucionada' && !i.fecha_solucion) { setErrorServidor('Debe indicar fecha de solución cuando la interferencia está solucionada.'); return; }
      const msg = mensajeTextoInvalido(i.interferencia, 'Interferencia', { requerido: false, minLen: 5, maxLen: 1000 });
      if (msg) { setErrorServidor(msg); return; }
    }
    for (const p of (valores.problematica ?? [])) {
      const msg = mensajeTextoInvalido(p.problematica, 'Problemática', { requerido: false, minLen: 5, maxLen: 1000 });
      if (msg) { setErrorServidor(msg); return; }
      if ((p.status ?? '').trim().toLowerCase() === 'solucionado' && p.solucionado === false) { setErrorServidor('Estatus/solucionado de problemática es inconsistente.'); return; }
    }

    try {
      const limpiar = <T,>(v: T | "" | undefined): T | undefined =>
        v === "" ? undefined : v;
      const recursos_utilizados = (valores.recursos_tabla ?? []).map((recurso) => {
        const tipo = (recurso.tipo ?? "").toString().toUpperCase();
        if (tipo === "PERSONAL") {
          const cantidad = Number(recurso.cantidad ?? recurso.cantidad_activa ?? 0);
          return {
            id_recurso: recurso.id_recurso,
            tipo: recurso.tipo,
            descripcion: recurso.descripcion,
            cantidad: cantidad,
            cantidad_activa: cantidad,
            cantidad_inactiva: 0,
          };
        }
        return {
          id_recurso: recurso.id_recurso,
          tipo: recurso.tipo,
          descripcion: recurso.descripcion,
          cantidad_activa: Number(recurso.cantidad_activa ?? 0),
          cantidad_inactiva: Number(recurso.cantidad_inactiva ?? 0),
        };
      });

      const payload: CrearReporteInput = {
        fecha_reporte: valores.fecha_reporte,
        actividades_realizadas: limpiar(valores.actividades_realizadas),
        notas_relevantes: limpiar(valores.notas_relevantes),
        hora_lluvia:
          valores.hora_lluvia === "" || valores.hora_lluvia == null
            ? undefined
            : Number(valores.hora_lluvia),
        tipo_dia: limpiar(valores.tipo_dia) as EstadoTipoDia | undefined,
        estado_tiempo: limpiar(valores.estado_tiempo) as EstadoTiempo | undefined,
        senalamiento_preventivo: limpiar(valores.senalamiento_preventivo) as
          | EstadoSenalamiento
          | undefined,
        equipo_proteccion: limpiar(valores.equipo_proteccion) as EstadoEPP | undefined,
        suministro_materiales: limpiar(valores.suministro_materiales) as
          | EstadoSuministro
          | undefined,
        estado_personal: limpiar(valores.estado_personal) as EstadoSufrimiento | undefined,
        estado_maquinaria: limpiar(valores.estado_maquinaria) as EstadoSufrimiento | undefined,
        estado_equipo: limpiar(valores.estado_equipo) as EstadoSufrimiento | undefined,
        avance_general: Number(valores.avance_general),
        fecha_estimada_conclusion: valores.fecha_estimada_conclusion,
        condicionantes: valores.condicionantes ?? [],
        problematica: valores.problematica ?? [],
        interferencias: valores.interferencias ?? [],
        conceptos_relevantes: valores.conceptos_relevantes ?? [],
        recursos_utilizados,
      };
      const reporte = reporteInicial
        ? await actualizarReporte(idObra, reporteInicial.id_reporte, payload)
        : await crearReporte(idObra, payload);
      let falloFotos = false;

      if (fotos.length > 0) {
        setSubiendoFotos(true);

        const formData = new FormData();
        for (const foto of fotos) {
          formData.append("fotos", foto.archivo);
        }

        try {
          await subirFotos(idObra, reporte.id_reporte, formData);
        } catch {
          falloFotos = true;
        } finally {
          setSubiendoFotos(false);
        }
      }

      onCreado(reporte);
      onCerrar();

      if (falloFotos) {
        toast.warning(MENSAJE_FALLO_SUBIDA);
        router.push(`/dashboard/reportes/${reporte.id_reporte}`);
      }
    } catch (error) {
      setErrorServidor(
        error instanceof Error ? error.message : "Ocurrió un error inesperado.",
      );
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={reporteInicial ? "Editar reporte diario" : "Crear reporte diario"}
        className="max-h-[95dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-slate-900">{reporteInicial ? 'Editar reporte diario' : 'Crear reporte diario'}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {reporteInicial ? 'Actualiza la información del reporte reabierto.' : 'Registra las condiciones y el avance de la jornada.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-5 space-y-6" noValidate>
          {errorServidor ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorServidor}
            </p>
          ) : null}

          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Actividades y avance</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Fecha del reporte *</span>
                <input
                  type="date"
                  min={fechaInicioContrato ?? undefined}
                  max={fechaHoyMx}
                  {...register("fecha_reporte")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                />
                {fechaInicioContrato ? <span className="mt-1 block text-xs text-slate-500">Dentro del contrato (desde {fechaInicioContrato}) y no futura.</span> : <span className="mt-1 block text-xs text-slate-500">No puede ser una fecha futura.</span>}
                {errors.fecha_reporte ? <span className="mt-1 block text-xs text-red-600">{errors.fecha_reporte.message}</span> : null}
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Actividades realizadas</span>
              <textarea
                {...register("actividades_realizadas")}
                rows={3}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
              {errors.actividades_realizadas ? <span className="mt-1 block text-xs text-red-600">{errors.actividades_realizadas.message}</span> : null}
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Notas relevantes</span>
              <textarea
                {...register("notas_relevantes")}
                rows={2}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
              {errors.notas_relevantes ? <span className="mt-1 block text-xs text-red-600">{errors.notas_relevantes.message}</span> : null}
            </label>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Horas de lluvia</span>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={24}
                  {...register("hora_lluvia")}
                  placeholder="0"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                />
                {errors.hora_lluvia ? <span className="mt-1 block text-xs text-red-600">{errors.hora_lluvia.message as string}</span> : null}
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Avance general (%)</span>
                <input
                  type="number"
                  step="0.01"
                  min={avanceAnterior ?? 0}
                  max={100}
                  {...register("avance_general")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                />
                {avanceAnterior !== null ? <span className="mt-1 block text-xs text-slate-500">Avance anterior: {avanceAnterior}% (no puede ser menor).</span> : null}
                {errors.avance_general ? <span className="mt-1 block text-xs text-red-600">{errors.avance_general.message}</span> : null}
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Fecha estimada de conclusión</span>
                <input
                  type="date"
                  {...register("fecha_estimada_conclusion")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                />
                {fechaConclusionAnterior ? <span className="mt-1 block text-xs text-slate-500">Fecha de conclusión anterior: {fechaConclusionAnterior}. Si cambia, justifica en notas relevantes.</span> : <span className="mt-1 block text-xs text-slate-500">Si cambia respecto al reporte anterior/contrato, justifica en notas relevantes.</span>}
                {errors.fecha_estimada_conclusion ? <span className="mt-1 block text-xs text-red-600">{errors.fecha_estimada_conclusion.message}</span> : null}
              </label>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Condiciones de la jornada</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Tipo de día</span>
                <select {...register("tipo_dia")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10">
                  <option value="">Seleccionar</option>
                  {ESTADOS_TIPO_DIA.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Estado del tiempo</span>
                <select {...register("estado_tiempo")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10">
                  <option value="">Seleccionar</option>
                  {ESTADOS_TIEMPO.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Señalamiento preventivo</span>
                <select {...register("senalamiento_preventivo")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10">
                  <option value="">Seleccionar</option>
                  {ESTADOS_SEÑALAMIENTO.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Equipo de protección personal</span>
                <select {...register("equipo_proteccion")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10">
                  <option value="">Seleccionar</option>
                  {ESTADOS_EPP.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Suministro de materiales</span>
                <select {...register("suministro_materiales")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10">
                  <option value="">Seleccionar</option>
                  {ESTADOS_SUMINISTRO.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Estado de personal</span>
                <select {...register("estado_personal")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10">
                  <option value="">Seleccionar</option>
                  {ESTADOS_SUFRIMIENTO.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Estado de maquinaria</span>
                <select {...register("estado_maquinaria")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10">
                  <option value="">Seleccionar</option>
                  {ESTADOS_SUFRIMIENTO.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Estado de equipo</span>
                <select {...register("estado_equipo")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10">
                  <option value="">Seleccionar</option>
                  {ESTADOS_SUFRIMIENTO.map((o) => (<option key={o} value={o}>{o}</option>))}
                </select>
              </label>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Recursos utilizados</h3>
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">Personal</p>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-[680px] divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50"><tr><th className="whitespace-nowrap px-4 py-2 text-left font-medium text-slate-500">Descripción</th><th className="whitespace-nowrap px-4 py-2 text-left font-medium text-slate-500">Cantidad</th></tr></thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {personal.length === 0 ? <tr><td colSpan={2} className="px-4 py-3 text-center text-slate-500">Sin recursos</td></tr> : personal.map((r)=>{
                        const g = (recursosTabla??[]).findIndex((x)=>x.id_recurso===r.id_recurso);
                        return <tr key={r.id_recurso}><td className="px-4 py-2 text-slate-700">{r.descripcion}</td><td className="px-4 py-2"><input type="number" min={0} step={1} {...register(`recursos_tabla.${g}.cantidad` as const)} className="w-32 rounded-lg border border-slate-300 px-2 py-1 text-sm" /></td></tr>
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">Maquinaria</p>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-[680px] divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50"><tr><th className="whitespace-nowrap px-4 py-2 text-left font-medium text-slate-500">Descripción</th><th className="whitespace-nowrap px-4 py-2 text-left font-medium text-slate-500">Activo</th><th className="whitespace-nowrap px-4 py-2 text-left font-medium text-slate-500">Inactivo</th></tr></thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {maquinaria.length===0?<tr><td colSpan={3} className="px-4 py-3 text-center text-slate-500">Sin recursos</td></tr>:maquinaria.map((r)=>{
                        const g=(recursosTabla??[]).findIndex((x)=>x.id_recurso===r.id_recurso);
                        return <tr key={r.id_recurso}><td className="px-4 py-2 text-slate-700">{r.descripcion}</td><td className="px-4 py-2"><input type="number" min={0} step={1} {...register(`recursos_tabla.${g}.cantidad_activa` as const)} className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-sm" /></td><td className="px-4 py-2"><input type="number" min={0} step={1} {...register(`recursos_tabla.${g}.cantidad_inactiva` as const)} className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-sm" /></td></tr>
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">Equipo</p>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-[680px] divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50"><tr><th className="whitespace-nowrap px-4 py-2 text-left font-medium text-slate-500">Descripción</th><th className="whitespace-nowrap px-4 py-2 text-left font-medium text-slate-500">Activo</th><th className="whitespace-nowrap px-4 py-2 text-left font-medium text-slate-500">Inactivo</th></tr></thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {equipo.length===0?<tr><td colSpan={3} className="px-4 py-3 text-center text-slate-500">Sin recursos</td></tr>:equipo.map((r)=>{
                        const g=(recursosTabla??[]).findIndex((x)=>x.id_recurso===r.id_recurso);
                        return <tr key={r.id_recurso}><td className="px-4 py-2 text-slate-700">{r.descripcion}</td><td className="px-4 py-2"><input type="number" min={0} step={1} {...register(`recursos_tabla.${g}.cantidad_activa` as const)} className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-sm" /></td><td className="px-4 py-2"><input type="number" min={0} step={1} {...register(`recursos_tabla.${g}.cantidad_inactiva` as const)} className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-sm" /></td></tr>
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Condicionantes</h3>
              <button type="button" onClick={()=>appendCondicionante({condicionante:"",estatus:"Pendiente",semaforo:"Verde",frente:""})} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"><Plus className="h-3 w-3"/>Agregar</button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-[680px] divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50"><tr><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Condicionante</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Estatus</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Semáforo</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Frente</th><th className="whitespace-nowrap px-3 py-2"></th></tr></thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {condicionantesFields.length===0?<tr><td colSpan={5} className="px-3 py-2 text-center text-slate-500">Sin registros</td></tr>:condicionantesFields.map((f,i)=><tr key={f.id}><td className="px-3 py-1"><input {...register(`condicionantes.${i}.condicionante`)} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><select {...register(`condicionantes.${i}.estatus`)} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm"><option value="Pendiente">Pendiente</option><option value="En proceso">En proceso</option><option value="Atendida">Atendida</option><option value="Resuelta">Resuelta</option><option value="Cerrada">Cerrada</option></select></td><td className="px-3 py-1"><select {...register(`condicionantes.${i}.semaforo`)} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm"><option value="Verde">Verde</option><option value="Amarillo">Amarillo</option><option value="Rojo">Rojo</option></select></td><td className="px-3 py-1"><input {...register(`condicionantes.${i}.frente`)} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><button type="button" onClick={()=>removeCondicionante(i)} className="text-slate-400 hover:text-red-500"><Trash2 className="h-4 w-4"/></button></td></tr>)}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Problemática</h3>
              <button type="button" onClick={()=>appendProblematica({fecha:"",problematica:"",acciones_a_seguir:"",status:"",solucionado:false})} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"><Plus className="h-3 w-3"/>Agregar</button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-[680px] divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50"><tr><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Fecha</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Problemática</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Acciones a seguir</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Status</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Solucionado</th><th className="whitespace-nowrap px-3 py-2"></th></tr></thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {problematicaFields.length===0?<tr><td colSpan={6} className="px-3 py-2 text-center text-slate-500">Sin registros</td></tr>:problematicaFields.map((f,i)=><tr key={f.id}><td className="px-3 py-1"><input type="date" {...register(`problematica.${i}.fecha`)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><input {...register(`problematica.${i}.problematica`)} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><input {...register(`problematica.${i}.acciones_a_seguir`)} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><input {...register(`problematica.${i}.status`)} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><input type="checkbox" {...register(`problematica.${i}.solucionado`)} /></td><td className="px-3 py-1"><button type="button" onClick={()=>removeProblematica(i)} className="text-slate-400 hover:text-red-500"><Trash2 className="h-4 w-4"/></button></td></tr>)}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Interferencias</h3>
              <button type="button" onClick={()=>appendInterferencia({fecha:"",interferencia:"",status:"",fecha_solucion:""})} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"><Plus className="h-3 w-3"/>Agregar</button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-[680px] divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50"><tr><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Fecha</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Interferencia</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Status</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Fecha de solución</th><th className="whitespace-nowrap px-3 py-2"></th></tr></thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {interferenciasFields.length===0?<tr><td colSpan={5} className="px-3 py-2 text-center text-slate-500">Sin registros</td></tr>:interferenciasFields.map((f,i)=><tr key={f.id}><td className="px-3 py-1"><input type="date" {...register(`interferencias.${i}.fecha`)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><input {...register(`interferencias.${i}.interferencia`)} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><input {...register(`interferencias.${i}.status`)} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><input type="date" {...register(`interferencias.${i}.fecha_solucion`)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td><td className="px-3 py-1"><button type="button" onClick={()=>removeInterferencia(i)} className="text-slate-400 hover:text-red-500"><Trash2 className="h-4 w-4"/></button></td></tr>)}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Conceptos relevantes</h3>
              <button type="button" onClick={()=>appendConcepto({clave:"",concepto:"",fecha_inicio:"",fecha_termino:"",cantidad_proyecto:0,cantidad_acumulada:0,cantidad_adicional:0,unidad:""})} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"><Plus className="h-3 w-3"/>Agregar</button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-[680px] divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50"><tr><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Clave</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Concepto</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">F. Inicio</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">F. Término</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Cant. Proyecto</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Cant. Acumulada</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Cant. Adicional</th><th className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-500">Unidad</th><th className="whitespace-nowrap px-3 py-2"></th></tr></thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {conceptosFields.length===0?<tr><td colSpan={9} className="px-3 py-2 text-center text-slate-500">Sin registros</td></tr>:conceptosFields.map((f,i)=>{
                    const registroConcepto = register(`conceptos_relevantes.${i}.concepto`);
                    return <tr key={f.id}>
                      <td className="px-3 py-1"><input {...register(`conceptos_relevantes.${i}.clave`)} className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td>
                      <td className="px-3 py-1">
                        <input list="conceptos-list" {...registroConcepto} onChange={(evento)=>{
                          void registroConcepto.onChange(evento);
                          const concepto = catalogoConceptos.find((item)=>item.descripcion===evento.target.value);
                          if(concepto){ setValue(`conceptos_relevantes.${i}.clave`, concepto.clave||""); setValue(`conceptos_relevantes.${i}.unidad`, concepto.unidad_medida||concepto.unidad||""); setValue(`conceptos_relevantes.${i}.cantidad_proyecto`, Number(concepto.cantidad ?? 0)); }
                        }} className="w-64 rounded-lg border border-slate-300 px-2 py-1 text-sm"/>
                      </td>
                      <td className="px-3 py-1"><input type="date" {...register(`conceptos_relevantes.${i}.fecha_inicio`)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td>
                      <td className="px-3 py-1"><input type="date" {...register(`conceptos_relevantes.${i}.fecha_termino`)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td>
                      <td className="px-3 py-1"><input type="number" step="0.01" readOnly {...register(`conceptos_relevantes.${i}.cantidad_proyecto`)} className="w-28 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-sm text-slate-600" title="Cantidad de proyecto (solo lectura, tomada del catálogo)"/></td>
                      <td className="px-3 py-1">
                        <input type="number" step="0.01" min={0} {...register(`conceptos_relevantes.${i}.cantidad_acumulada`)} className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-sm"/>
                        {(() => { const clave = (conceptosValores?.[i]?.clave ?? '').trim(); const prev = clave ? (acumuladoPrevioPorConcepto[clave] ?? 0) : 0; return clave ? <div className="mt-1 text-[10px] text-slate-500">Previo: {prev}</div> : null; })()}
                      </td>
                      <td className="px-3 py-1"><input type="number" step="0.01" min={0} {...register(`conceptos_relevantes.${i}.cantidad_adicional`)} className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td>
                      <td className="px-3 py-1"><input {...register(`conceptos_relevantes.${i}.unidad`)} className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm"/></td>
                      <td className="px-3 py-1"><button type="button" onClick={()=>removeConcepto(i)} className="text-slate-400 hover:text-red-500"><Trash2 className="h-4 w-4"/></button></td>
                    </tr>
                  })}
                </tbody>
              </table>
            </div>
            <datalist id="conceptos-list">
              {catalogoConceptos.map((c)=><option key={c.id_concepto} value={c.descripcion}>{c.clave}</option>)}
            </datalist>
          </section>

          <section className="space-y-4" aria-labelledby="evidencia-fotografica">
            <div>
              <h3 id="evidencia-fotografica" className="text-sm font-semibold text-slate-900">
                Evidencia Fotográfica (Opcional — Máximo 6 fotografías)
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Selecciona fotografías desde la cámara o la galería. Máximo {MAX_MB} MB por imagen.
              </p>
            </div>

            <input
              ref={inputFotos}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              multiple
              disabled={isSubmitting}
              onChange={seleccionarFotos}
              className="block w-full cursor-pointer rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition file:mr-4 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:opacity-60"
            />

            {avisoFotos ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                {avisoFotos}
              </p>
            ) : null}

            {errorFotos ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorFotos}
              </p>
            ) : null}

            {fotos.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {fotos.map((foto) => (
                  <figure
                    key={foto.id}
                    className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                  >
                    <Image
                      src={foto.url}
                      alt={foto.archivo.name}
                      width={200}
                      height={96}
                      unoptimized
                      className="h-24 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => quitarFoto(foto.id)}
                      aria-label={`Quitar ${foto.archivo.name}`}
                      className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white transition hover:bg-red-600"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </figure>
                ))}
              </div>
            ) : (
              <p className="flex items-center gap-2 text-xs text-slate-400">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {MENSAJE_MAX_FOTOS}. Usa imágenes JPG, PNG o WEBP.
              </p>
            )}
          </section>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onCerrar} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60">
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {isSubmitting && subiendoFotos
                ? "Guardando reporte y subiendo fotografías..."
                : isSubmitting
                  ? "Guardando..."
                  : "Crear reporte"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
