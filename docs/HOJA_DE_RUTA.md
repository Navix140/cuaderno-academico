# Hoja de ruta — Cuaderno Académico

**Cuaderno Académico — Tu vida académica, en un solo lugar.**

> Secuencia oficial acordada del producto. Las etapas futuras describen dirección de producto y **no** representan funcionalidades implementadas ni compromisos inmediatos de código.

---

## Secuencia oficial de etapas

```mermaid
flowchart LR
    E0["Etapa 0: Auditoría y documentación"] --> E1["Etapa 1: Consolidación técnica y funcional"]
    E1 --> E2["Etapa 2: Centralización académica"]
    E2 --> E3["Etapa 3: Asistente académico"]
    E3 --> E4["Etapa 4: Experiencia, responsive, accesibilidad y PWA"]
    E4 --> E5["Etapa 5: Cuentas y sincronización"]
    E5 --> E6["Etapa 6: Expansión y diferenciación"]
```

---

## Etapa 0 — Auditoría y documentación ✅ *(completada)*
- Auditoría técnica y funcional inicial sobre el repositorio real.
- Creación de la documentación base en `docs/`: `VISION.md`, `ESTADO_ACTUAL.md`, `ARQUITECTURA.md`, `HOJA_DE_RUTA.md` y `MODELO_DE_DATOS.md`.

## Etapa 1 — Consolidación técnica y funcional 🔄 *(en curso)*
**Objetivo:** estabilizar, corregir errores reales y fortalecer la confiabilidad del prototipo actual antes de ampliar el modelo académico.

**Completado en `main` (`a44ddff`, `c4ef0f2`, `db0a61d` — integrado en `b5c46fc`):**
- **Bloque 1:** inclusión de `configuracion` en el respaldo de emergencia (`descargarRespaldoAhora`).
- **Bloque 2A (+ ajuste Opción C):** redondeo de `sugerirAprobacion` (también al cambiar `decimales`), corrección del ejemplo de formato en `AjustesModule`, `formatearPorcentaje` consistente en toda la app, redacción/concordancia en `materiaVista.js` y estado `revisar_porcentajes` que bloquea proyecciones y simulador cuando la distribución supera el 100 %.
- **Bloque 2B:** validación real de fechas (`esFechaIsoValida`, incluidos bisiestos), rechazo de versiones inválidas/negativas y listas mal formadas en `leerRespaldo`, reporte de `corregidos` y comparación de `decimales`/`formato` en `ModalImportar`.
- **Bloque 3A:** renombrado inline de materias conservando `id`, notas y evaluaciones.
- **Bloque 3B:** accesibilidad de `Dialogo.jsx` (foco inicial, navegación cíclica `Tab`/`Shift+Tab`, contención, `Escape` y restauración de foco).
- **Bloque 3C:** sincronización segura entre pestañas del mismo navegador (`storage` y `key === null` en `clear()`), detección/resolución explícita de conflictos, bloqueo de cambios/reversión de escala en conflicto y protección del borrador de escala en `AjustesModule`.

**Pendiente dentro de Etapa 1 (a aprobar / integrar por bloques):**
- **Bloques 4B.1, 4B.2 y 4B.3** *(implementados localmente, sin commits ni integración aún en `main`)*: actualización de `README.md` y los 5 documentos de `docs/`, limpieza segura y puntual (imports sin usar, comentarios obsoletos, concordancia singular de `ignorados`, `first-letter:uppercase` redundante), textos dinámicos en `AjustesModule`/`GuiaUso` y `estaEnEscala` en `DialogoCambioEscala`.
- **Bloques siguientes (por aprobar):** consolidación opcional y acotada de helpers duplicados, y evaluación de CI mínimo.

## Etapa 2 — Centralización académica
**Objetivo:** agrupar la información real del estudiante universitario bajo una estructura académica coherente.
- Dirección prevista: periodos/semestres, créditos y promedio ponderado, vínculo entre materias/evaluaciones y calendario, gestión más completa de tareas y entregas, y enrutamiento por URL.

## Etapa 3 — Asistente académico
**Objetivo:** pasar de registrar datos a apoyar decisiones académicas cotidianas.
- Dirección prevista: simuladores más completos (multi-evaluación y proyección semestral), objetivos académicos y alertas útiles basadas en los datos del propio estudiante.

## Etapa 4 — Experiencia de producto, responsive, accesibilidad y PWA
**Objetivo:** pulir el uso diario en computador, tablet y móvil.
- Dirección prevista: refinamiento visual y responsive, mejoras adicionales de accesibilidad (lector de pantalla, contraste en celdas inactivas, bloqueo de scroll en modales, etc.) y soporte PWA (instalación y uso offline confiable).

## Etapa 5 — Cuentas y sincronización
**Objetivo:** permitir cuentas de usuario, respaldo en la nube y sincronización entre dispositivos manteniendo la filosofía de protección de datos.
- **Nota tecnológica:** la evaluación de una posible arquitectura con **React 18, Vite, Tailwind CSS, Rust, Axum, Tokio, PostgreSQL y SQLx** está **aplazada**; no existe migración en curso ni decisión de implementación aprobada.

## Etapa 6 — Expansión y diferenciación
**Objetivo:** consolidar funcionalidades de largo plazo que diferencien a Cuaderno Académico para estudiantes universitarios de Latinoamérica.
- Dirección prevista: apuntes y material de estudio, historial académico amplio, herramientas de progreso de carrera y capacidades que se prioricen según el uso real.

---

## Principios que se mantienen en todas las etapas

- No reescribir `escala.js`, `calculos.js`, `cambioEscala.js` ni `almacenamiento.js` sin una razón crítica verificada.
- No introducir backend, autenticación ni migraciones de almacenamiento antes de llegar a la etapa correspondiente.
- Conservar compatibilidad hacia atrás con los cuadernos existentes mediante migraciones puras y copias de seguridad previas.
- No adelantar funcionalidades de Etapa 2 ni cambios de arquitectura tecnológica sin aprobación explícita.
