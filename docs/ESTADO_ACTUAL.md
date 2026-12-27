# Estado actual — Cuaderno Académico (`v0.1.0`)

> Auditoría realizada sobre el código real en el commit `19ec821` (árbol de trabajo limpio).  
> Suite de pruebas ejecutada con `npm.cmd test`: **15 archivos, 700 pruebas aprobadas, 0 fallidas (8,87 s)**.

## 1. Resumen ejecutivo

Cuaderno Académico es hoy un **prototipo frontend funcional de muy buena calidad técnica en su núcleo** (escala configurable, almacenamiento versionado/protegido, cálculos puros y 700 pruebas automatizadas), pero todavía **limitado en alcance funcional** y con **algunos errores concretos y deuda técnica puntual** que conviene corregir antes de agregar grandes módulos nuevos.

---

## 2. Funcionalidades existentes (verificadas en código)

### 2.1 Inicio (`src/components/inicio/`)
- **Saludo contextual** (`Saludo.jsx`, `saludoPorHora`): «Buenos días / tardes / noches» según la hora local y frase resumen dinámica de la semana.
- **Acciones rápidas**: botones «Nueva materia» y «Nuevo evento» que navegan directamente al formulario correspondiente.
- **Panel «Hoy y esta semana»** (`PanelSemana.jsx`):
  - Lista eventos de hoy y los próximos 6 días (`DIAS_VENTANA = 7`), agrupados por día y ordenados por fecha, pendientes primero, hora y título.
  - Permite marcar/desmarcar como completado desde Inicio.
  - Si la semana está vacía pero hay eventos futuros más lejanos, muestra el siguiente pendiente (sin casilla de completado en esa vista previa).
  - Tocar un evento abre el Calendario en esa fecha.
- **Panel «Mis materias»** (`PanelMaterias.jsx`):
  - Muestra hasta 4 materias ordenadas por atención necesaria (`revisar` → `imposible` → `riesgo` → `mejorar` → `bien` → `aprobada` → `sin_datos`).
  - Barra de progreso de porcentaje evaluado y dato destacado (`Necesitas`, `Máximo`, `Acumulada`, `Por revisar` o `—`).
- **Panel «Respaldo de tus datos»** (`PanelRespaldo.jsx`):
  - Exportar JSON (`cuaderno-respaldo-AAAA-MM-DD.json`) **incluyendo `configuracion`**, recordando la fecha del último respaldo.
  - Importar JSON (máximo 5 MB) con validación, vista previa (`ModalImportar.jsx`), aviso si cambia la escala y confirmación antes de reemplazar.
  - Copia `anterior` antes de reemplazar (si el cuaderno tiene datos) y botón para revertir con doble clic.
- **Guía de uso colapsable** (`GuiaUso.jsx`): 4 pasos; se muestra abierta arriba solo cuando no hay materias ni eventos.

### 2.2 Notas (`src/components/notas/`)
- **Listado de materias** (`NotasModule.jsx`, `MateriaCard.jsx`): crear y eliminar (confirmación por doble clic con auto-desarme en 4 s o `onMouseLeave`).
- **Detalle de materia** (`MateriaDetalle.jsx`):
  - Nota mínima para aprobar propia por materia o herencia de la general del cuaderno (`CampoNotaMinima.jsx`).
  - **Panel de estado y simulador** (`PanelEstado.jsx`, `MedidorNota.jsx`): estado calculado, nota necesaria destacada y deslizador interactivo que proyecta la nota final para todo el porcentaje pendiente sin modificar notas reales.
  - **Barra de evaluaciones** (`BarraEvaluaciones.jsx`): columnas proporcionales al porcentaje, altura según nota, línea de nota mínima, indicador de notas fuera de escala y salto con foco/destello al campo correspondiente.
  - **Resumen numérico**: nota acumulada, evaluado, pendiente y máximo posible, más mensaje de validación de distribución de porcentajes.
  - **CRUD de evaluaciones** (`EvaluacionRow.jsx`): agregar, renombrar, editar porcentaje (0–100), editar nota (sin recortar a la escala; si no cabe se conserva, se marca en rojo y se excluye del cálculo) y eliminar con doble clic.

### 2.3 Ajustes (`src/components/ajustes/`)
- **Escala de calificación configurable** (`AjustesModule.jsx`): presets (`0.0–5.0`, `1.0–5.0`, `0–10`, `0–100`, `1–7`) y campos personalizados (`min`, `max`, `aprobacion`, `decimales` de 0 a 4) validados en vivo.
- **Asistente de cambio de escala con notas existentes** (`DialogoCambioEscala.jsx`): vista previa con hasta 4 ejemplos reales, elección entre **convertir proporcionalmente** o **conservar valores**, y resolución obligatoria uno a uno si algún valor no cabe en la nueva escala.
- **Formato de presentación**: separador decimal (`.` o `,`) y opción para mostrar la escala junto a la nota (ej. `4,2 / 5`).
- **Revertir último cambio de escala**: lee `cuaderno-academico-copia-escala` y permite ir y volver intercambiando la copia.

### 2.4 Calendario (`src/components/calendario/`)
- **Vista mensual** (`CuadriculaMes.jsx`): navegación mes anterior/siguiente, lunes a domingo, puntos de color en móvil, hasta 2 etiquetas (o 3 si son exactamente 3) + `+N más` en escritorio, botón `+` al hacer hover en cada día y leyenda de prioridades.
- **Panel del día**: lista eventos del día seleccionado con editar, completar y eliminar (`Sí / No`).
- **Vista Agenda**: lista cronológica agrupada por día con filtro «Mostrar también los anteriores».
- **Modal de evento** (`EventoModal.jsx`): título, fecha, hora opcional, tipo (10 tipos fijos), prioridad (`Alta`, `Media`, `Baja`), descripción opcional. Al guardar, el calendario navega automáticamente a la fecha del evento.
- **Actualización de fecha «hoy»** (`useHoy.js`): se reprograma a medianoche (00:00:01) y al volver a la pestaña.

### 2.5 Protección y recuperación de datos
- **Almacenamiento versionado** (`schemaVersion = 2`) con migraciones puras (`0 → 1 → 2`) y regla estricta de «leer nunca escribe».
- **Modo protegido** (`RecuperacionDatos.jsx`): ante JSON ilegible, versión futura, migración fallida o fallo al crear copia previa, bloquea todo guardado automático y permite descargar el contenido original byte a byte (o escapado si tiene surrogates UTF-16 inválidos), reintentar, importar un respaldo o empezar de cero (doble clic).
- **Avisos persistentes en cabecera** (`AvisoDatos.jsx`): almacenamiento bloqueado (`no_disponible`), fallo de escritura (`fallo`, con reintento automático en `focus`), recuperación (`recuperado`) y datos saneados al abrir.
- **ErrorBoundary por pestaña**: evita que un error de renderizado tire toda la app o pierda datos.

### 2.6 Funcionalidades que NO existen todavía
- No se puede **renombrar una materia** ni editar su nombre desde la interfaz.
- No existen **semestres / periodos académicos**, **créditos** ni **promedio ponderado** (del semestre o acumulado).
- No hay **vínculo entre materias/evaluaciones y eventos del calendario**.
- No hay **búsqueda, filtros ni botón «Ir a hoy»** en el calendario (más allá del checkbox «Mostrar también los anteriores»).
- No hay **apuntes, archivos adjuntos, objetivos, cuentas de usuario, sincronización ni PWA/offline installable**.
- No hay **enrutamiento por URL** (el historial del navegador no funciona y recargar siempre vuelve a Inicio).

---

## 3. Problemas y errores encontrados (verificados en código)

### 3.1 Bugs reales / severidad media-alta

1. **La descarga de respaldo desde el banner de error omite `configuracion` (escala y formato)**
   - **Ubicación:** `src/cuaderno_academico.jsx:100`
   - **Código:** `crearRespaldo({ materias, eventos })` (sin `configuracion`).
   - **Impacto:** si un estudiante usa una escala distinta a la predeterminada (p. ej. `0–100` o `1.0–5.0`) y descarga su respaldo desde `AvisoDatos` (precisamente cuando el almacenamiento falla o está bloqueado), el archivo pierde la escala. El propio `src/lib/respaldo.js:12-13` advierte que eso puede reinterpretar notas silenciosamente al importar en otro cuaderno. La prueba `src/cuaderno_academico.test.jsx:316` no valida `configuracion`.

2. **La sugerencia automática de `aprobacion` en Ajustes puede generar decimales inválidos**
   - **Ubicación:** `src/components/ajustes/AjustesModule.jsx:59`
   - **Código:** `sugerirAprobacion(actual, { min: mn, max: mx })` sin redondear a `decimales`.
   - **Impacto:** si el usuario aún no tocó `aprobacion` manualmente y cambia `min`/`max` (por ejemplo, de `0–7` con aprobación `4` a `0–10`), `convertirNota` devuelve `5.71428571429` (hasta 12 cifras significativas) y dispara inmediatamente el error de validación de decimales.

3. **El ejemplo de formato en Ajustes puede caer fuera de la escala**
   - **Ubicación:** `src/components/ajustes/AjustesModule.jsx:113`
   - **Código:** `((escala.min + escala.max) * 0.42)`.
   - **Impacto:** en lugar de interpolar en el rango (`min + (max - min) * ...`), multiplica la suma por `0.42`. En escalas con `min` alto (p. ej. `8–10`), muestra `7.56`, que es menor que el mínimo de la escala.

4. **Porcentajes mayores al 100 % producen cálculos engañosos en `calcularMateria` y redondeos imprecisos**
   - **Ubicación:** `src/lib/calculos.js:24, 38, 41, 51-61` y `src/components/notas/PanelEstado.jsx:25, 67-76`
   - **Detalle:**
     - `porcentajePendiente` se calcula como `Math.max(0, 100 - porcentajeEvaluado)`. Si las evaluaciones suman `120 %` con `30 %` evaluado, `porcentajePendiente` dice `70 %` aunque queden `90 %` sin evaluar. Si `porcentajeEvaluado` es `120 %`, el estado pasa a `aprobada` / `imposible` usando una suma ponderada > 100 %.
     - Los mensajes de distribución usan `.toFixed(0)`: una suma de `99.6 %` genera `"Falta distribuir el 0%."` y `100.4 %` genera `"La distribución supera el 100% (lleva 100%)."`.

5. **Redacción imprecisa en `mensajeMateria`**
   - **Ubicación:** `src/lib/materiaVista.js:23, 37`
   - **Detalle:**
     - Línea 37: `"Ni con 5.0 en el 40% que falta llegarías a 2.75 (la mínima es 3.0)."` — semánticamente invertido; con la nota máxima *sí* se llega a `2.75`, lo que no se logra es alcanzar `3.0`.
     - Línea 23: cuando hay exactamente 1 nota fuera de escala (femenino) o 1 nota + 1 mínima inválida (2 errores), escribe `"Corrígelo"` en singular masculino.

### 3.2 Defectos menores y riesgos de consistencia

| Problema | Ubicación | Impacto |
| --- | --- | --- |
| `simNota` no se sincroniza al editar notas en la misma materia | `src/components/notas/MateriaDetalle.jsx:21` | El simulador se queda en la nota necesaria inicial hasta salir y volver a entrar. |
| `CampoNotaMinima` mantiene `texto` local desfasado si cambia `valor` o `escala.aprobacion` externamente | `src/components/notas/CampoNotaMinima.jsx:16` | Puede mostrar el número previo hasta el evento `blur`. |
| `ModalImportar` ignora `decimales` al comparar escalas y no usa el formateador para `aprobacion` | `src/components/inicio/ModalImportar.jsx:16, 20, 23` | No avisa si difiere la cantidad de decimales; muestra siempre punto decimal. |
| `FECHA_ISO` solo valida formato (`^\d{4}-\d{2}-\d{2}$`), no fechas reales | `src/lib/datos.js:24` | Fechas imposibles como `2026-02-31` pasan la validación y `parseIsoLocal` las corre a marzo. |
| `analizarMaterias` / `analizarEventos` aceptan nombres/títulos vacíos `""` y cualquier `hora` string | `src/lib/datos.js:60, 96, 103` | Inconsistente con las validaciones de la UI. |
| `leerRespaldo` acepta `version` negativa y oculta `corregidos` (solo reporta `ignorados`) | `src/lib/respaldo.js:69, 76-79` | Al importar un archivo con `tipo` inválido o `porcentaje: 150`, se corrige sin avisar al usuario. |
| `leerRespaldo` ignora silenciosamente `materias`/`eventos` si uno es no-array y el otro sí es array | `src/lib/respaldo.js:72-73` | Podría perder parte de un archivo corrupto sin rechazarlo. |
| `Dialogo.jsx` sin focus trap, sin foco inicial ni restauración de foco ni bloqueo de scroll | `src/components/Dialogo.jsx` | Accesibilidad de teclado incompleta (el foco puede escaparse detrás del modal). |
| Comparaciones sin tolerancia (`<`, `>`, `<=`) en UI de barra y diálogo de cambio de escala | `src/components/notas/BarraEvaluaciones.jsx:40`, `src/components/ajustes/DialogoCambioEscala.jsx:72` | Pequeñas inconsistencias frente al `1e-9` / `tolerancia(escala)` de `escala.js`. |
| Textos fijos de escala `0.0–5.0` en UI | `src/components/ajustes/AjustesModule.jsx:131`, `src/components/inicio/GuiaUso.jsx:24` | Mencionan `"0.0"` y `"4.0"` aunque la escala configurada sea distinta (ej. `0–100`). |
| `sinRepartirPorcentaje` en `BarraEvaluaciones` sin redondear | `src/components/notas/BarraEvaluaciones.jsx:88` | Con porcentajes decimales puede imprimir floats largos (`66.66999999999999%`). |
| Opacidad `0.5` sobre celdas de otros meses en el calendario | `src/components/calendario/CuadriculaMes.jsx:33` | Atenúa también etiquetas y reduce contraste efectivo por debajo de `4.5:1`. |
| `PanelSemana` mezcla `uppercase` y `first-letter:uppercase` | `src/components/inicio/PanelSemana.jsx:64` | Regla CSS redundante/contradictoria. |
| Sin sincronización entre pestañas (`storage` event) | `src/lib/almacenamiento.js`, `src/cuaderno_academico.jsx` | Editar en dos pestañas abiertas sobrescribe silenciosamente los cambios de la otra. |
| Importaciones sin usar | `PanelMaterias.jsx:4` (`ESTADOS`), `AjustesModule.jsx:4` (`ESCALA_PREDETERMINADA`) | Código muerto menor (sin linter que lo detecte). |

### 3.3 Duplicaciones detectadas
- `limitar`: duplicada en `src/lib/datos.js:21` y `src/lib/cambioEscala.js:28`.
- `limpiar`: duplicada en `src/lib/escala.js:48` y `src/lib/cambioEscala.js:11`.
- `comoNumero` (`datos.js:23`) vs `comoNota` (`escala.js:28`): implementación prácticamente idéntica.
- `plural` / `resumen`: redefinidas localmente en `AvisoDatos.jsx:31`, `DialogoCambioEscala.jsx:30`, `ModalImportar.jsx:25` y `PanelRespaldo.jsx:29` (y `contar` ya existe en `respaldo.js:30`).
- `porHoraYTitulo`: duplicada en `CalendarioModule.jsx:40` e `inicioVista.js:16`.
- Agrupación por día: reescrita inline en `CalendarioModule.jsx:48-53` cuando `inicioVista.js:41` ya exporta `agruparPorDia`.
- **Dos mecanismos paralelos de copia/deshacer**: `cuaderno-academico-anterior` (`respaldo.js`) y `cuaderno-academico-copia-*` (`almacenamiento.js`).

### 3.4 Documentación y tooling desfasados
- `README.md` no refleja la carpeta `src/components/ajustes/`, ni `AvisoDatos.jsx`, ni `RecuperacionDatos.jsx`, y afirma que `src/lib/` no tiene React (ahora contiene `useConfiguracion.js`, `useConfirmar.js` y `useHoy.js`).
- `src/lib/datos.js:30` conserva un comentario antiguo sobre recortar una nota `99` a `5`, práctica eliminada en la Etapa 1.1.
- No hay ESLint, Prettier, TypeScript/JSDoc `checkJs`, script de cobertura (`coverage`) ni CI (`.github/workflows/` no existe).

---

## 4. Cobertura de pruebas automatizadas

Resultado de `npm.cmd test` (Vitest `5.1.2`, jsdom `31.0.1`, Testing Library `16.3.3`):

| Archivo | Pruebas | Qué cubre |
| --- | ---: | --- |
| `src/lib/almacenamiento.test.js` | 151 | Guardado versionado, migraciones `0→1→2`, copias, modo protegido, saneamiento en todos los niveles, UTF-16 escapado, `datosDeCopia`. |
| `src/cuaderno_academico.test.jsx` | 141 | Integración UI end-to-end (jsdom): arranque, modo protegido, avisos de almacenamiento lleno/bloqueado, escala configurable, Ajustes, Notas, Calendario, Agenda, Inicio, respaldo, completados, FAB, accesibilidad básica. |
| `src/lib/escala.test.js` | 129 | Validación de escala, redondeo, `decimalesDe`, `estaEnEscala`, `aprobacionValida`, `marcasDeEscala`, compatibilidad, formateador. |
| `src/lib/calculos.test.js` | 92 | `calcularMateria` en `0–5` y múltiples escalas, piso mínimo, estados, tolerancia, notas fuera de escala. |
| `src/lib/datos.test.js` | 42 | `analizarMaterias`, `analizarEventos`, `analizarConfiguracion`, conteo de descartados/corregidos. |
| `src/lib/cambioEscala.test.js` | 39 | Conversión proporcional, `analizarCambio`, `aplicarCambio` (`convertir` / `conservar`), decisiones pendientes. |
| `src/lib/respaldo.test.js` | 33 | Crear/leer/validar respaldos, IDs únicos, estado temporal del respaldo, copia anterior. |
| `src/lib/materiaVista.test.js` | 26 | Mensajes por estado, proyección del simulador, nota inicial, segmentos de barra. |
| `src/lib/inicioVista.test.js` | 19 | Saludo, ventana de 7 días, frases resumen, orden por atención, dato destacado. |
| `src/tema.test.js` | 7 | Contraste WCAG ≥ 4.5:1 de textos/estados/chips y ≥ 3:1 de marcadores gráficos, ausencia de azul. |
| `src/lib/fechas.test.js` | 7 | Utilidades ISO local, `diasEntre`, `msHastaMedianoche`, `etiquetaDia`. |
| `src/lib/calendarioVista.test.js` | 6 | `chipsDelDia`, orden de completados, textos/tooltips. |
| `src/lib/enfoque.test.js` | 3 | `llevarACampo` (scroll, foco, destello). |
| `src/lib/useHoy.test.js` | 3 | Actualización al cambio de día y visibilidad. |
| `src/lib/useConfirmar.test.js` | 2 | Armado y auto-desarme del botón de doble clic. |
| **Total** | **700** | **15/15 archivos aprobados** |

### Vacíos de cobertura detectados
- No hay pruebas unitarias directas para `src/lib/descarga.js` ni `src/lib/useConfiguracion.js` (solo cobertura indirecta o parcial).
- No se verifica que `descargarRespaldoAhora` (desde `AvisoDatos`) incluya `configuracion`.
- No se prueban casos de `porcentajeTotal > 100` con `porcentajeEvaluado` parcial, ni `porcentajeTotal = 99.6` en mensajes de distribución.
- No hay pruebas E2E en navegador real (CSS, diseño responsivo, `pointer: coarse`, zoom de Safari, desbordes, focus trap real).
- No hay reporte cuantitativo de cobertura de líneas/ramas (`@vitest/coverage-v8` no está instalado).

---

## 5. Aspectos no verificables en esta auditoría

1. Apariencia y responsividad reales en navegadores de escritorio y móviles (jsdom no renderiza CSS).
2. Estado de la demo desplegada en `https://cuaderno-academico.vercel.app`.
3. Resultado de `npm run build` / `npm run preview` y tamaño de bundle (no se ejecutó `build` para no sobrescribir `dist/`).
4. Auditoría de seguridad de dependencias (`npm audit`).
5. Rendimiento con volúmenes altos de datos y comportamiento en Safari iOS/iPadOS.
6. Pruebas manuales con lectores de pantalla (NVDA, VoiceOver, TalkBack).
