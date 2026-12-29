# Estado actual — Cuaderno Académico (`v0.1.0`)

> Referencia de `main`: commit **`b5c46fc`** (PR #6, que integra el Bloque 3C `db0a61d`; `Etapa 1 — Consolidación técnica y funcional`, en curso).
> Suite verificada sobre `db0a61d`: `npm.cmd test` → **16 archivos, 745 pruebas aprobadas, 0 fallidas (11,61 s)**.
> Estado local posterior a los bloques **4B.1, 4B.2 y 4B.3** (sin commits ni integración aún en `main`): `npm.cmd test` → **16 archivos, 748 pruebas aprobadas, 0 fallidas (9,85 s)**.

## 1. Resumen ejecutivo

Después de completar los bloques **1, 2A (+ ajuste Opción C), 2B, 3A, 3B y 3C** de la Etapa 1, Cuaderno Académico cuenta con un núcleo frontend sólido, probado y mucho más seguro frente a errores de cálculo, importación, accesibilidad y uso simultáneo en varias pestañas del mismo navegador.

Siguen fuera de alcance (previstos para etapas posteriores): semestres/periodos, créditos y promedio ponderado, vínculo entre materias y calendario, tareas dedicadas, apuntes, objetivos, PWA instalable, cuentas de usuario y sincronización entre dispositivos.

---

## 2. Funcionalidades existentes (verificadas en `main`, `b5c46fc`)

### 2.1 Inicio (`src/components/inicio/`)
- **Saludo contextual** (`Saludo.jsx`) y frase resumen dinámica de la semana.
- **Acciones rápidas** «Nueva materia» y «Nuevo evento».
- **Hoy y esta semana** (`PanelSemana.jsx`): próximos 7 días agrupados por día; casilla para completar eventos sin salir de Inicio; vista previa del siguiente pendiente si la semana está vacía (sin casilla en esa vista previa).
- **Mis materias** (`PanelMaterias.jsx`): hasta 4 materias priorizadas (`revisar` y `revisar_porcentajes` primero), progreso y dato destacado (`Necesitas`, `Máximo`, `Acumulada`, `Por revisar`, `Porcentajes` o `—`). Los porcentajes se formatean con `formatearPorcentaje`.
- **Respaldo de tus datos** (`PanelRespaldo.jsx`): exportación JSON incluyendo `configuracion`, recordatorio de fecha, importación validada (máximo 5 MB) con vista previa (`ModalImportar.jsx`), aviso de `ignorados`, `corregidos` y diferencias de escala (incluidos `decimales`) y `formato`, copia `anterior` previa al reemplazo y reversión con doble clic.
- **Guía de uso** (`GuiaUso.jsx`): colapsable, abierta por defecto solo cuando el cuaderno está vacío.

### 2.2 Notas (`src/components/notas/`)
- **Gestión de materias** (`NotasModule.jsx`, `MateriaCard.jsx`, `MateriaDetalle.jsx`):
  - Crear, **renombrar** (formulario inline en `MateriaDetalle` con botón `Pencil`, validación de vacío/solo espacios y duplicados frente a otras materias sin distinguir mayúsculas ni espacios exteriores, `Enter` para guardar, `Escape` para cancelar, conservando `id`, `notaMinima`, `evaluaciones` y notas) y eliminar con doble clic.
- **Detalle de materia** (`MateriaDetalle.jsx`):
  - Nota mínima propia o general (`CampoNotaMinima.jsx`).
  - **Panel de estado y simulador** (`PanelEstado.jsx`, `MedidorNota.jsx`): nota necesaria redondeada hacia arriba y simulador interactivo sin alterar notas reales.
  - **Control de distribuciones > 100 % (`revisar_porcentajes`):** cuando `porcentajeTotal > 100 + 1e-6`, `calcularMateria` devuelve `distribucionExcedida: true`, `notaNecesaria: null` y (si no hay notas fuera de escala) `estadoKey: "revisar_porcentajes"`. Se ocultan el simulador y la nota necesaria, *Nota acumulada* y *Máximo posible* muestran `—`, `MateriaCard` muestra `Porcentajes: X%`, y las evaluaciones siguen editables para recuperarse automáticamente al corregir la suma.
  - **Porcentajes consistentes:** `formatearPorcentaje` en `calculos.js`, `materiaVista.js`, `PanelEstado.jsx`, `BarraEvaluaciones.jsx`, `MateriaDetalle.jsx`, `MateriaCard.jsx` y `PanelMaterias.jsx` (hasta 2 decimales, sin ruido binario ni redondeo engañoso de `0.4%` a `0%`).
  - **Redacción precisa en `materiaVista.js`:** mensaje de imposibilidad (*«Aun sacando… alcanzarías como máximo…»*) y concordancia `Corrígela` / `Corrígelas`.
  - **Barra de evaluaciones** (`BarraEvaluaciones.jsx`) y **CRUD de evaluaciones** (`EvaluacionRow.jsx`), sin recortar nunca notas fuera de escala.

### 2.3 Ajustes (`src/components/ajustes/`)
- **Escala configurable** (`AjustesModule.jsx`): presets (`0.0–5.0`, `1.0–5.0`, `0–10`, `0–100`, `1–7`) y campos personalizados (`min`, `max`, `aprobacion`, `decimales` de `0` a `4`).
- **Sugerencia proporcional redondeada:** `sugerirAprobacion` redondea al número de decimales de la escala destino y se recalcula al cambiar `min`, `max` o `decimales` mientras no se edite `aprobacion` manualmente (ignorando estados transitorios como `""`).
- **Ejemplo de formato correcto:** interpola dentro del rango con `min + (max - min) * 0.42`.
- **Cambio de escala con notas existentes** (`DialogoCambioEscala.jsx`): conversión proporcional o conservación con resolución obligatoria uno a uno de incompatibilidades.
- **Protección del borrador:** si hay cambios locales sin aplicar y otra pestaña actualiza la escala activa, el formulario conserva el borrador y avisa (`role="status"`) hasta que el usuario lo aplique o descarte.
- **Reversión del cambio de escala:** copia `cuaderno-academico-copia-escala`, intercambiable para ir y volver. Tanto aplicar como revertir quedan **bloqueados si existe un conflicto abierto** entre pestañas.

### 2.4 Calendario (`src/components/calendario/`)
- Vista mensual (`CuadriculaMes.jsx`) con etiquetas por prioridad en escritorio, puntos en móvil, botón `+` al hacer hover y leyenda.
- Panel del día y vista Agenda con filtro «Mostrar también los anteriores».
- Modal de evento (`EventoModal.jsx`) con 10 tipos, 3 prioridades y navegación automática a la fecha guardada.
- **Validación real de fechas (`esFechaIsoValida`):** acepta fechas reales incluidos bisiestos (`2024-02-29`, `2000-02-29`) y rechaza fechas imposibles (`2025-02-29`, `1900-02-29`, `2026-02-31`, `2026-04-31`) en `analizarEventos` y `leerUltimoRespaldo`.
- Actualización automática de «hoy» a medianoche y al volver a la pestaña (`useHoy.js`).

### 2.5 Accesibilidad y diálogos (`src/components/Dialogo.jsx`)
- Utilizado en `EventoModal.jsx`, `ModalImportar.jsx` y `DialogoCambioEscala.jsx`.
- Portal en `<body>`, `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, cierre con `Escape` y clic en el fondo.
- **Gestión completa del foco:** guarda el elemento disparador previo, enfoca al abrir el primer elemento enfocable (respetando `autoFocus` en hijos, o el contenedor `role="dialog"` si no hay enfocables), contiene cíclicamente `Tab` y `Shift + Tab`, recupera el foco si escapa y lo devuelve al disparador al cerrar (si sigue conectado y habilitado).

### 2.6 Protección, respaldos y sincronización entre pestañas
- **Almacenamiento versionado** (`schemaVersion = 2`) con migraciones puras (`0 → 1 → 2`), copias byte a byte previas y modo protegido (`RecuperacionDatos.jsx`).
- **Respaldo de emergencia íntegro:** `descargarRespaldoAhora` (`cuaderno_academico.jsx`) incluye `configuracion` junto con `materias` y `eventos`.
- **Validación estricta de respaldos (`respaldo.js`):** rechaza versiones `< 1` o no enteras, rechaza listas `materias`/`eventos` mal formadas cuando la otra es válida, y reporta `corregidos` además de `ignorados`.
- **Sincronización segura entre pestañas del mismo navegador y origen:**
  - Listener único sobre `storage` (limpiado al desmontar) para `cuaderno-academico` y para `key === null` cuando `localStorage.clear()` eliminó la clave principal. Ignora otras claves y `sessionStorage`.
  - Valida contenido externo con `leerDatosExternos` sobre un almacén en memoria (sin escribir jamás en `localStorage`).
  - **Actualización silenciosa segura** solo cuando no hay cambios locales pendientes y los datos externos son válidos y limpios.
  - **Conflicto / datos inválidos / migración requerida:** pausa el guardado automático, conserva intactos los datos en pantalla, bloquea `aplicarCambioDeEscala` y `deshacerCambioDeEscala`, y ofrece acciones explícitas en `AvisoDatos.jsx` (*«Usar datos de la otra pestaña»*, *«Mantener mis datos»* con doble confirmación y copia previa, o *«Descargar respaldo»*).
  - **Importante:** esta sincronización aplica **únicamente entre pestañas del mismo navegador y origen**; **no** existe sincronización entre dispositivos ni en la nube.

---

## 3. Cobertura de pruebas automatizadas (`npm.cmd test`)

Vitest `5.1.2`, jsdom `31.0.1`, Testing Library `16.3.3`:

| Archivo | Pruebas | Cobertura principal |
| --- | ---: | --- |
| `src/cuaderno_academico.test.jsx` | 165 *(168 local)* | Flujos UI end-to-end (jsdom): arranque, modo protegido, respaldo de emergencia, Ajustes, ejemplo/sugerencia, borrador protegido, porcentajes y `revisar_porcentajes`, `ModalImportar`, renombrado, foco en los 3 diálogos, sincronización entre pestañas y conflictos (`storage` + `key === null`). En el estado local posterior a 4B.3 suma 3 pruebas (texto dinámico de nota mínima, `estaEnEscala` en vista previa y ejemplo dinámico en `GuiaUso`). |
| `src/lib/almacenamiento.test.js` | 154 | Guardado v2, migraciones `0→1→2`, copias, modo protegido, saneamiento, UTF-16 escapado, `datosDeCopia` y `leerDatosExternos`. |
| `src/lib/escala.test.js` | 129 | Validación de escala, redondeo, compatibilidad y formateador. |
| `src/lib/calculos.test.js` | 95 | `calcularMateria` en múltiples escalas, `formatearPorcentaje`, tolerancias, `distribucionExcedida` y `revisar_porcentajes`. |
| `src/lib/datos.test.js` | 43 | Saneamiento, conteos y `esFechaIsoValida` (incluidos bisiestos). |
| `src/lib/cambioEscala.test.js` | 40 | Conversión proporcional, `sugerirAprobacion` redondeada, `analizarCambio` y `aplicarCambio`. |
| `src/lib/respaldo.test.js` | 35 | Exportación/importación, versiones inválidas/negativas, `corregidos`, fechas reales y copia anterior. |
| `src/lib/materiaVista.test.js` | 29 | Mensajes, concordancia, `revisar_porcentajes`, simulador y barra. |
| `src/lib/inicioVista.test.js` | 20 | Saludo, agenda semanal, orden prioritario y `datoDestacado`. |
| `src/components/Dialogo.test.jsx` | 7 | Foco inicial, `Tab`/`Shift+Tab`, recuperación, 0 enfocables, re-render con `onClose` inline, `autoFocus` y desmontaje seguro. |
| `src/tema.test.js` | 7 | Contraste WCAG ≥ 4.5:1 (textos/estados/chips) y ≥ 3:1 (marcadores). |
| `src/lib/fechas.test.js` | 7 | Utilidades de fechas ISO locales y medianoche. |
| `src/lib/calendarioVista.test.js` | 6 | Etiquetas y tooltips de la cuadrícula. |
| `src/lib/enfoque.test.js` | 3 | `llevarACampo`. |
| `src/lib/useHoy.test.js` | 3 | Cambio de día a medianoche y visibilidad. |
| `src/lib/useConfirmar.test.js` | 2 | Doble clic con auto-desarme. |
| **Total (`main` / `db0a61d`)** | **745** | **16/16 archivos aprobados (11,61 s)** |
| **Total (local tras 4B.3, sin integrar)** | **748** | **16/16 archivos aprobados (9,85 s)** |

---

## 4. Deuda técnica y limitaciones conocidas (pendientes reales)

- **Limpieza puntual de código (pendiente en `main` `b5c46fc`; resuelta localmente en 4B.2 y 4B.3, aún sin commits):**
  - Imports sin usar: `ESTADOS` en `src/components/inicio/PanelMaterias.jsx:5` y `ESCALA_PREDETERMINADA` en `src/components/ajustes/AjustesModule.jsx:4`.
  - Comentarios obsoletos: `src/lib/datos.js:44` (menciona recorte `99 → 5`) y `src/lib/almacenamiento.js:17` (menciona `Etapa 7`).
  - Concordancia singular en `ModalImportar.jsx:63` (*«Se omitieron 1 elemento que no eran válidos.»*).
  - Textos fijos `0.0` / `4.0` en `AjustesModule.jsx:175` y `GuiaUso.jsx:24`, y comparación sin `estaEnEscala` en `DialogoCambioEscala.jsx:72`.
  - `uppercase` + `first-letter:uppercase` redundantes en `PanelSemana.jsx:64` y `Saludo.jsx:15`.
- **Pequeñas duplicaciones (siguen pendientes):** `limitar`, `limpiar`, `comoNumero`/`comoNota`, `plural`/`resumen`, `porHoraYTitulo`, `agruparPorDia` inline en `CalendarioModule.jsx:48`.
- **Limitaciones funcionales y de UX conocidas:**
  - `NotasModule.crearMateria` aún permite crear materias con nombre duplicado (y el renombrado distingue tildes).
  - `descargarRespaldoAhora` (aviso superior) no actualiza `cuaderno-academico-respaldo`.
  - Si otra pestaña elimina la materia abierta en `MateriaDetalle` o el evento abierto en `EventoModal`, el borrador puede cerrarse o no guardarse sin aviso.
  - Cuando `aplicarCambioDeEscala` o `deshacerCambioDeEscala` devuelven `false` por conflicto abierto, `AjustesModule` muestra su mensaje genérico de error de copia (la franja de `AvisoDatos` sí indica el conflicto).
  - `simNota` en `MateriaDetalle.jsx:21` y `texto` en `CampoNotaMinima.jsx:16` pueden quedar desfasados mientras el componente sigue montado.
  - `Dialogo.jsx` no bloquea el scroll de `body` ni filtra `fieldset disabled` o estilos computados `display: none`.
  - `CuadriculaMes.jsx:33` aplica `opacity: 0.5` sobre celdas de meses adyacentes (reduce contraste efectivo).
  - En `datos.js`, el saneamiento aún permite cadenas vacías `""` en nombre/título y `hora` sin formato `HH:MM`.
- **Tooling y automatización:** sin ESLint, Prettier, reporte de cobertura ni CI (`.github/` no existe).
- **Sin backend ni multi-dispositivo:** la evaluación de React/Vite/Tailwind + Rust/Axum/Tokio/PostgreSQL/SQLx está aplazada.

---

## 5. Aspectos no verificados en esta revisión

1. Apariencia visual y responsividad real en navegadores de escritorio y móviles (jsdom no renderiza CSS).
2. Demo desplegada en `https://cuaderno-academico.vercel.app`.
3. `npm run build`, `npm run preview`, tamaño de bundle y `npm audit`.
4. Comportamiento real de `StorageEvent` entre múltiples pestañas en Chrome, Firefox y Safari (y carreras de sub-milisegundo).
5. Lectores de pantalla reales (NVDA, VoiceOver, TalkBack) y movimiento nativo de foco.
