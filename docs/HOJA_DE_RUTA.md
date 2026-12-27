# Hoja de ruta — Cuaderno Académico

> Propuesta de evolución incremental basada en la auditoría de la Etapa 0 (commit `19ec821`).  
> Principio rector: **conservar y fortalecer lo que ya funciona, sin migrar tecnologías ni agregar backend antes de tiempo.**

---

## Resumen de etapas

```mermaid
flowchart LR
    E0["Etapa 0: Auditoría y docs (Actual)"] --> E1["Etapa 1: Saneamiento y base de calidad"]
    E1 --> E2["Etapa 2: Núcleo académico (Semestres, créditos, vínculos)"]
    E2 --> E3["Etapa 3: Tareas, entregas y calendario avanzado"]
    E3 --> E4["Etapa 4: Simuladores y objetivos académicos"]
    E4 --> E5["Etapa 5: Apuntes y material de estudio (IndexedDB/PWA)"]
    E5 --> E6["Etapa 6: Cuentas, backend y sincronización"]
```

---

## Etapa 0 — Auditoría y preparación ✅ *(completada)*
- Auditoría técnica y funcional completa sobre el código real.
- Ejecución de pruebas existentes (700/700).
- Creación de `docs/`: `VISION.md`, `ESTADO_ACTUAL.md`, `ARQUITECTURA.md`, `HOJA_DE_RUTA.md`, `MODELO_DE_DATOS.md`.
- Sin cambios en código, diseño ni dependencias.

---

## Etapa 1 — Correcciones críticas y base de calidad
**Objetivo:** eliminar los bugs verificados, cerrar duplicaciones y dejar un entorno listo para crecer con seguridad antes de añadir nuevas entidades.

1. **Correcciones de datos y respaldo (prioridad #1):**
   - Pasar `configuracion` en `descargarRespaldoAhora` (`src/cuaderno_academico.jsx:100`) y añadir prueba que lo verifique.
   - Endurecer `leerRespaldo`: rechazar `version` negativa, validar arrays cuando las claves existan y reportar `corregidos` además de `ignorados`.
   - Validar fechas de calendario reales (no solo regex `FECHA_ISO`) y evitar títulos/nombres vacíos y horas inválidas en `datos.js`.
2. **Correcciones de cálculos y Ajustes:**
   - Redondear la nota sugerida en `AjustesModule.jsx:59` a los decimales de la escala.
   - Corregir la fórmula del ejemplo de formato en `AjustesModule.jsx:113` (`min + (max - min) * 0.42` u otro punto relativo válido).
   - Revisar `porcentajeTotal > 100` en `calculos.js` y evitar `.toFixed(0)` engañoso en mensajes de distribución y en `BarraEvaluaciones.jsx:88`.
   - Corregir redacción de `mensajeMateria` (`materiaVista.js:23, 37`).
   - Hacer que `ModalImportar` compare también `decimales` y formatee la nota de aprobación con el separador activo.
   - Permitir **renombrar una materia** en `NotasModule`/`MateriaDetalle`.
3. **UX y consistencia puntual:**
   - Sincronizar `simNota` al cambiar notas en `MateriaDetalle` (o botón «Ajustar a lo necesario») y sincronizar `texto` en `CampoNotaMinima`.
   - Añadir focus trap, foco inicial y restauración de foco en `Dialogo.jsx`.
   - Unificar utilidades duplicadas (`limitar`, `limpiar`, `comoNota`/`comoNumero`, `porHoraYTitulo`, `agruparPorDia`, `contar`).
   - Eliminar imports sin usar (`ESTADOS`, `ESCALA_PREDETERMINADA`) y textos con `0.0`/`4.0` fijos en UI.
   - Añadir listener `storage` para avisar o sincronizar cambios entre pestañas abiertas.
4. **Tooling mínimo (sin reescribir la app):**
   - ESLint + Prettier + script de cobertura (`vitest --coverage`) + workflow CI básico en GitHub Actions que corra pruebas y build.
   - Actualizar `README.md` y unificar el criterio de migraciones/copias en documentación.

**Criterio de salida:** 0 bugs conocidos en cálculos/respaldo/Ajustes, CI verde en cada PR, pruebas cubriendo los casos corregidos.

---

## Etapa 2 — Núcleo académico completo (`schemaVersion: 3`)
**Objetivo:** convertir el prototipo en un cuaderno universitario real de la región.

- **Periodos / Semestres:** crear, editar, archivar y elegir periodo activo; migración automática de materias existentes a un periodo inicial sin perder datos.
- **Créditos por materia y promedio ponderado:**
  - Promedio del semestre y promedio histórico acumulado.
  - Simulación básica del promedio del semestre.
- **Vínculo entre Materias, Evaluaciones y Calendario:**
  - `materiaId` y `evaluacionId` opcionales en `Evento`.
  - Desde una evaluación poder ver/crear su fecha en el calendario, y desde un evento navegar a la materia.
- **Enrutamiento liviano por URL** (hash o history) para soportar botón «Atrás» y enlaces internos entre pantallas.
- **Metadatos preparatorios en entidades:** transición progresiva de `uid()` a `crypto.randomUUID()`, campos `createdAt`/`updatedAt` y `estado` de materia (en curso / aprobada / reprobada / retirada).

**Qué NO hacer aún:** backend, cuentas de usuario ni editor de apuntes.

---

## Etapa 3 — Tareas, actividades y calendario avanzado
**Objetivo:** separar y enriquecer la gestión diaria sin sobrecargar el calendario.

- Entidad de **Tareas / Entregas** vinculable a materias, con fecha límite opcional, prioridad, subtareas y estado (`pendiente | en_progreso | completada`).
- Filtros en calendario y agenda (por materia, tipo, prioridad, estado) y botón «Ir a hoy».
- Búsqueda rápida de eventos y tareas.
- Historial unificado de copias locales (resolviendo la dualidad `cuaderno-academico-anterior` vs `cuaderno-academico-copia-*`) y pantalla para explorar/restaurar copias.
- Soporte **PWA básico** (manifest + service worker) para instalación y uso offline confiable.

---

## Etapa 4 — Simuladores avanzados y objetivos académicos
**Objetivo:** pasar de «¿cuánto necesito para aprobar?» a planificación estratégica.

- Simulador multi-evaluación dentro de cada materia («si saco 3.8 en el Parcial 2, ¿qué necesito en el Final?»).
- Metas personales por materia y por semestre (ej. «quiero cerrar el semestre en 4.2»).
- Panel de progreso y tendencias entre semestres (solo con métricas derivadas de los datos del estudiante).

---

## Etapa 5 — Apuntes y material de estudio (transición de almacenamiento)
**Objetivo:** incorporar contenido extenso sin chocar con el límite de ~5 MB de `localStorage`.

- Evaluar e introducir una capa de repositorio abstracta (`RepositorioDatos`) y migración segura a **IndexedDB** para colecciones crecientes (apuntes en Markdown, enlaces, referencias y adjuntos).
- Apuntes vinculados a materias (y opcionalmente a temas/evaluaciones) con búsqueda local.
- Exportación/importación extendida que soporte estos nuevos volúmenes (p. ej. archivo comprimido si hay adjuntos).

---

## Etapa 6 — Cuentas de usuario, backend y sincronización
**Objetivo:** acceso multi-dispositivo con respaldo en la nube manteniendo la experiencia local-first.

- Selección de arquitectura backend/autenticación (pendiente de decisión cuando llegue esta etapa).
- Sincronización incremental por entidad usando UUIDs, `updatedAt` y borrado lógico (`deletedAt`), con estrategia clara de resolución de conflictos.
- Migración transparente de cuadernos locales hacia la cuenta del usuario (conservando siempre respaldo descargable).
- Seguridad, privacidad y políticas de protección de datos acordes a usuarios en Latinoamérica.

---

## Qué NO deberíamos tocar todavía

- **No migrar a TypeScript, Next.js o un state manager pesado** (Redux/Zustand) ahora: el tamaño actual no lo justifica y frenaría la Etapa 1.
- **No reescribir `escala.js`, `calculos.js`, `cambioEscala.js` ni `almacenamiento.js`**: son las piezas más sólidas del proyecto y cuentan con cientos de pruebas.
- **No introducir backend, auth ni base de datos remota** antes de consolidar el modelo de datos v3 (semestres, créditos, tareas, vínculos).
- **No rediseñar la identidad visual** (paleta verde pino + papel crema): ya cumple contraste verificado y coherencia.
- **No refactorizar `cuaderno_academico.jsx` prematuramente** más allá de las correcciones puntuales de la Etapa 1; extraer hooks/estado cuando entre la Etapa 2 (semestres y routing).
