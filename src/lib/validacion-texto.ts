const PALABRAS_PROHIBIDAS = [
  'puto','puta','pendejo','pendeja','mierda','chingar','chingada','cabron','cabrón','verga','idiota','estupido','estúpido','imbecil','imbécil'
];

const LEET: Record<string, string> = { '0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','@':'a','$':'s' };

function normalizar(texto: string): string {
  const lower = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return lower.replace(/[013457@$]/g, (c) => LEET[c] ?? c).replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function mensajeTextoInvalido(valor: string | undefined, campo: string, opts?: { requerido?: boolean; minLen?: number; maxLen?: number }): string | null {
  const raw = (valor ?? '').trim();
  if (!raw) return opts?.requerido ? `${campo} es requerido` : null;
  if (opts?.minLen && raw.length < opts.minLen) return `${campo} debe tener al menos ${opts.minLen} caracteres`;
  if (opts?.maxLen && raw.length > opts.maxLen) return `${campo} no debe exceder ${opts.maxLen} caracteres`;
  const norm = normalizar(raw);
  const compact = norm.replace(/[^a-z0-9]/g, '');
  if (compact.length >= 8 && !/[aeiouáéíóúü]/i.test(norm) && /[a-z]/i.test(norm)) return `${campo} no parece válido`;
  if (/(.)\1{4,}/i.test(raw)) return `${campo} contiene texto repetitivo no válido`;
  const teclas = ['qwerty','asdfgh','zxcvbn','123456','abcdef'];
  if (teclas.some((t) => compact.includes(t))) return `${campo} contiene una secuencia no válida`;
  const tokens = norm.split(' ').filter(Boolean);
  if (tokens.some((t) => t.length > 28 && !/[aeiou]/.test(t))) return `${campo} contiene texto no válido`;
  const prohibidas = new Set(PALABRAS_PROHIBIDAS.map((p) => normalizar(p)));
  for (const t of tokens) {
    if (prohibidas.has(t)) return `${campo} contiene lenguaje inapropiado`;
  }
  // también detectar palabra prohibida embebida
  for (const p of prohibidas) {
    if (p.length >= 4 && compact.includes(p.replace(/\s+/g,''))) return `${campo} contiene lenguaje inapropiado`;
  }
  // debe contener alguna palabra con letras
  if (!/[a-zA-ZÁÉÍÓÚÜÑáéíóúüñ]{3,}/.test(raw)) return `${campo} debe contener texto descriptivo válido`;
  return null;
}
