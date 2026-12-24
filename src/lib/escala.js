// Escala de calificación: la ÚNICA fuente de verdad sobre cómo se mide una nota.
// Todo cálculo, indicador, validación y componente visual recibe la escala de aquí: nada en la
// app debe asumir un 0, un 5 o un 3 fijos. Funciones puras, sin React.
//
// Una configuración completa tiene esta forma (es lo que se guarda):
//   { escala:  { min, max, aprobacion, decimales },
//     formato: { separador: "." | ",", mostrarEscala: boolean } }

export const MAX_DECIMALES = 4;
export const SEPARADORES = [".", ","];

// Predeterminada: 0.0 a 5.0, se aprueba con 3.0, un decimal. El 0.0 es una nota que se puede haber sacado
// de verdad, así que siempre debe poder digitarse. Lo que NO puede ser 0 es la nota para aprobar:
// ver validarEscala y aprobacionValida.
export const ESCALA_PREDETERMINADA = Object.freeze({ min: 0, max: 5, aprobacion: 3, decimales: 1 });
export const FORMATO_PREDETERMINADO = Object.freeze({ separador: ".", mostrarEscala: false });
export const CONFIGURACION_PREDETERMINADA = Object.freeze({ escala: ESCALA_PREDETERMINADA, formato: FORMATO_PREDETERMINADO });

// Qué tan exigente es lo que necesitas, medido como posición dentro del rango de la escala:
// hasta el 60 % «vas bien», hasta el 80 % «necesitas mejorar», más arriba «en riesgo».
// En 0–5 coincide con los 3.0 y 4.0 de siempre, y en cualquier otra escala significa lo mismo.
export const UMBRAL_BIEN = 0.6;
export const UMBRAL_MEJORAR = 0.8;

const esNumero = (v) => typeof v === "number" && Number.isFinite(v);

// Interpreta lo que hay en una casilla de nota: número, texto numérico o nada (NaN).
export function comoNota(v) {
  if (esNumero(v)) return v;
  if (typeof v === "string" && v.trim() !== "") return Number(v);
  return NaN;
}

/* ---------- redondeo y decimales ---------- */

// Cuántos decimales tiene un número tal como se escribió (1.25 → 2; 3 → 0).
export function decimalesDe(n) {
  if (!Number.isFinite(n)) return 0;
  const s = String(n);
  if (s.includes("e")) {
    const [mantisa, exponente] = s.split("e");
    return Math.max(0, (mantisa.split(".")[1] || "").length - Number(exponente));
  }
  return (s.split(".")[1] || "").length;
}

// Elimina el ruido binario (1.005 * 100 = 100.49999999999999) antes de redondear.
const limpiar = (n) => Number(n.toPrecision(12));

// Redondeo «de escuela»: la mitad sube (en valor absoluto). Redondear(1.005, 2) = 1.01.
export function redondear(valor, decimales) {
  if (!Number.isFinite(valor)) return valor;
  const factor = 10 ** decimales;
  const r = Math.round(limpiar(Math.abs(valor) * factor)) / factor;
  return (valor < 0 ? -r : r) + 0; // «+ 0» evita un -0
}

// Redondeo hacia arriba: para «lo que necesitas», un redondeo al más cercano podría quedarse corto.
export function redondearArriba(valor, decimales) {
  if (!Number.isFinite(valor)) return valor;
  const factor = 10 ** decimales;
  return Math.ceil(limpiar(valor * factor)) / factor + 0;
}

/* ---------- validación ---------- */

// Devuelve { ok, errores: [{ campo, mensaje }] }.
export function validarEscala(escala) {
  const errores = [];
  const falla = (campo, mensaje) => errores.push({ campo, mensaje });
  if (!escala || typeof escala !== "object" || Array.isArray(escala)) {
    return { ok: false, errores: [{ campo: "escala", mensaje: "La escala no es válida." }] };
  }
  const { min, max, aprobacion, decimales } = escala;
  if (!esNumero(min)) falla("min", "La nota mínima de la escala debe ser un número.");
  if (!esNumero(max)) falla("max", "La nota máxima de la escala debe ser un número.");
  if (!esNumero(aprobacion)) falla("aprobacion", "La nota mínima para aprobar debe ser un número.");
  if (!Number.isInteger(decimales) || decimales < 0 || decimales > MAX_DECIMALES) {
    falla("decimales", `Los decimales deben ser un número entero entre 0 y ${MAX_DECIMALES}.`);
  }
  if (errores.length > 0) return { ok: false, errores };

  const LIMITE = 1_000_000;
  for (const [campo, valor] of [["min", min], ["max", max], ["aprobacion", aprobacion]]) {
    if (Math.abs(valor) > LIMITE) falla(campo, `El valor no puede superar ${LIMITE.toLocaleString("es-CO")} en valor absoluto.`);
  }
  if (errores.length > 0) return { ok: false, errores };

  if (min >= max) {
    falla("max", "La nota máxima debe ser mayor que la mínima.");
  } else if (aprobacion <= min) {
    // Con la nota mínima de la escala como nota para aprobar, cualquiera aprobaría sin hacer nada.
    falla("aprobacion", `La nota mínima para aprobar debe ser mayor que la nota mínima de la escala (${min}).`);
  } else if (aprobacion > max) {
    falla("aprobacion", `La nota mínima para aprobar no puede superar la nota máxima de la escala (${max}).`);
  }
  const nombres = { min: "La nota mínima de la escala", max: "La nota máxima de la escala", aprobacion: "La nota mínima para aprobar" };
  for (const [campo, valor] of [["min", min], ["max", max], ["aprobacion", aprobacion]]) {
    if (decimalesDe(valor) > decimales) {
      falla(campo, `${nombres[campo]} (${valor}) tiene más decimales de los permitidos (${decimales}).`);
    }
  }
  return { ok: errores.length === 0, errores };
}

/* ---------- lectura de la escala ---------- */

// Las funciones que calculan o dibujan notas EXIGEN la escala: un valor por defecto escondería
// un olvido y calcularía en silencio con una escala que nadie eligió.
export function exigirEscala(escala) {
  if (!escala || typeof escala !== "object" || !validarEscala(escala).ok) {
    throw new TypeError("Falta la escala de calificación (o no es válida): se necesita para calcular y mostrar notas.");
  }
  return escala;
}

export const rangoDe = (escala) => escala.max - escala.min;

// Margen para comparar notas calculadas (evita que 2.9999999 «repruebe» frente a 3.0).
// Proporcional al rango: en 0–5 equivale a los 0.001 de siempre.
export const tolerancia = (escala) => rangoDe(escala) * 0.0002;

// Una NOTA puede ser cualquiera de la escala, incluida la mínima (un 0.0 se puede haber sacado)…
export const estaEnEscala = (nota, escala) => Number.isFinite(nota) && nota >= escala.min - 1e-9 && nota <= escala.max + 1e-9;

// …pero una NOTA PARA APROBAR debe ser mayor que la mínima de la escala (con ella aprobaría cualquiera).
export const aprobacionValida = (valor, escala) => Number.isFinite(valor) && valor > escala.min + 1e-9 && valor <= escala.max + 1e-9;

// Posición (0–100) de un valor dentro de la escala, para dibujar medidores y barras.
export function posicionEnEscala(valor, escala) {
  const p = ((valor - escala.min) / rangoDe(escala)) * 100;
  return Math.min(100, Math.max(0, p));
}

// Nota mínima para aprobar de una materia: la suya si la tiene; si no, la general del cuaderno.
export function notaMinimaDe(materia, escala) {
  const v = materia?.notaMinima;
  return esNumero(v) ? v : escala.aprobacion;
}

// Zona de dificultad de una nota necesaria: "bien" | "mejorar" | "riesgo".
export function clasificarNecesaria(necesaria, escala) {
  const p = (necesaria - escala.min) / rangoDe(escala);
  if (p <= UMBRAL_BIEN + 1e-9) return "bien";
  if (p <= UMBRAL_MEJORAR + 1e-9) return "mejorar";
  return "riesgo";
}

// Notas que se marcan en el medidor: pocas y «redondas» (1–5 → 1,2,3,4,5; 0–100 → 0,20,…,100).
export function marcasDeEscala(escala) {
  const pasos = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 100000, 1000000];
  const rango = rangoDe(escala);
  const paso = pasos.find((p) => rango / p <= 5) ?? rango;
  const marcas = [];
  for (let i = 0; ; i += 1) {
    const v = limpiar(escala.min + i * paso);
    if (v > escala.max + 1e-9) break;
    marcas.push(v);
  }
  if (marcas[marcas.length - 1] < escala.max - 1e-9 && (escala.max - marcas[marcas.length - 1]) >= paso / 2) marcas.push(escala.max);
  return marcas;
}

/* ---------- compatibilidad de lo registrado con una escala ---------- */

// Qué notas (y qué notas para aprobar de materia) NO caben en una escala. Nunca modifica nada:
// solo lo señala, para que la persona decida qué hacer con cada valor.
export function analizarCompatibilidad(materias, escala) {
  const notas = [];
  const minimas = [];
  for (const m of Array.isArray(materias) ? materias : []) {
    if (!m || typeof m !== "object") continue;
    const minima = comoNota(m.notaMinima);
    if (Number.isFinite(minima) && !aprobacionValida(minima, escala)) {
      minimas.push({ materiaId: m.id, materiaNombre: m.nombre, valor: minima });
    }
    for (const e of Array.isArray(m.evaluaciones) ? m.evaluaciones : []) {
      if (!e || typeof e !== "object") continue;
      const n = comoNota(e.nota);
      if (Number.isFinite(n) && !estaEnEscala(n, escala)) {
        notas.push({ materiaId: m.id, materiaNombre: m.nombre, evaluacionId: e.id, evaluacionNombre: e.nombre, nota: n });
      }
    }
  }
  return { ok: notas.length === 0 && minimas.length === 0, notas, minimas };
}

/* ---------- presentación ---------- */

// Todo lo que se muestra pasa por aquí: decimales, separador y «/ 5».
//  - nota:      una nota tal cual (decimales de la escala).
//  - calculo:   un resultado calculado (al menos 2 decimales, para no perder precisión).
//  - necesaria: lo que necesitas sacar: se redondea HACIA ARRIBA, para no quedarse corto.
export function crearFormateador(configuracion) {
  if (!configuracion || typeof configuracion !== "object") throw new TypeError("Falta la configuración para dar formato a las notas.");
  const { escala, formato } = configuracion;
  exigirEscala(escala);
  const dn = escala.decimales;
  const dc = Math.max(dn, 2);
  const separar = (texto) => texto.replace(".", formato.separador);
  const texto = (valor, dec) => separar(redondear(valor, dec).toFixed(dec));
  const conEscala = (s) => (formato.mostrarEscala ? `${s} / ${separar(String(escala.max))}` : s);
  return {
    escala,
    formato,
    decimales: dn,
    decimalesCalculo: dc,
    nota: (v) => conEscala(texto(v, dn)),
    notaSola: (v) => texto(v, dn),
    diferencia: (v) => texto(redondearArriba(v, dc), dc), // «te faltan 0.50»: no es una nota, no lleva «/ 5»
    valor: (v) => separar(String(redondear(v, dc))), // hasta 2 decimales y sin ceros de más: «70», «3.4», «66.67»
    marca: (v) => separar(String(redondear(v, dn))), // «1», «2.5»: sin ceros de más, para las marcas del medidor
    calculo: (v) => conEscala(texto(v, dc)),
    necesaria: (v) => conEscala(texto(redondearArriba(v, dc), dc)),
    minimo: texto(escala.min, dn),
    maximo: texto(escala.max, dn),
    rango: `${texto(escala.min, dn)}–${texto(escala.max, dn)}`,
  };
}
