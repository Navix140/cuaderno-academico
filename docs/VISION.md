# Visión del producto — Cuaderno Académico

**Cuaderno Académico — Tu vida académica, en un solo lugar.**

> Actualizado tomando como referencia `main` en el commit `b5c46fc` (que integra `db0a61d`, `v0.1.0`, Etapa 1 en curso). Los cambios de los bloques 4B.1, 4B.2 y 4B.3 permanecen locales y aún no están integrados en `main`.

## 1. Propósito

**Cuaderno Académico** es una aplicación web pensada para **centralizar la vida académica del estudiante universitario en Latinoamérica** en un solo lugar, de forma útil, sencilla, confiable y sostenible a largo plazo.

En su versión actual (`v0.1.0`), resuelve de manera sólida las necesidades inmediatas de:
1. Calcular con precisión el estado de cada materia y qué nota se necesita para aprobar según la estructura real de evaluaciones y la escala configurada por la institución.
2. Simular escenarios básicos antes de presentar evaluaciones pendientes.
3. Organizar exámenes, parciales, talleres, entregas y otras actividades en un calendario mensual y en una agenda semanal.
4. Proteger la información local del estudiante mediante versionado, respaldos JSON, recuperación ante daños y sincronización segura entre pestañas del mismo navegador.

## 2. Identidad y principios de producto

- **Identidad unificada:** *Cuaderno Académico — Tu vida académica, en un solo lugar.*
- **Calma y claridad sobre complejidad:** lenguaje cercano en español, estética de papel crema (`#F1EFE5`) y verde pino (`#2F5D45`), tipografías `Source Serif 4` e `Inter`, y foco en responder sin ruido visual *«¿qué tengo hoy?»* y *«¿cuánto necesito para aprobar?»*.
- **Adaptabilidad a Latinoamérica:** la escala de calificación es configurable (`0.0–5.0`, `1.0–5.0`, `0–10`, `0–100`, `1–7` o personalizada), con separador decimal por punto o coma y opción para mostrar la escala junto a la nota.
- **Respeto absoluto por los datos del estudiante:** nunca recorta notas en silencio, no muestra proyecciones engañosas cuando los porcentajes superan el 100 %, no sobrescribe datos dañados sin permiso, exige copia previa antes de migrar/sanear/reemplazar/cambiar escala y no descarta silenciosamente borradores de escala ni cambios locales ante conflictos entre pestañas.
- **Local-first hoy, multi-dispositivo mañana:** opera 100 % en el navegador sin cuentas ni backend; el respaldo JSON permite portar los datos entre dispositivos mientras se preparan etapas futuras.
- **Accesibilidad y experiencia móvil:** contraste verificado automáticamente (≥ 4.5:1), objetivos táctiles de 44 px en dispositivos `pointer: coarse`, navegación inferior en móvil, respeto por `prefers-reduced-motion` y diálogos con contención y restauración del foco.
- **Evolución incremental:** cada etapa consolida la anterior sin romper cuadernos existentes ni adelantar arquitectura innecesaria.

## 3. Público objetivo

- **Principal:** estudiantes universitarios de Latinoamérica que requieren hacer seguimiento continuo de materias, calificaciones, simulaciones y entregas bajo cualquier sistema numérico de calificación.
- **Contexto de uso:** escritorio (planificación y registro detallado de evaluaciones) y teléfonos/tablets (consulta rápida del día, marcar actividades completadas y revisar qué se necesita para aprobar).

## 4. Capacidades actuales vs. visión a largo plazo

Las funciones futuras listadas abajo **no están implementadas todavía** en `v0.1.0`; su secuencia oficial se detalla en [HOJA_DE_RUTA.md](./HOJA_DE_RUTA.md).

| Área | Estado actual (`v0.1.0`, `main` `b5c46fc`) | Visión a largo plazo |
| --- | --- | --- |
| **Materias y evaluaciones** | Implementado: crear, **renombrar** (sin duplicados contra otras materias), eliminar; nota mínima propia o general; evaluaciones ilimitadas; bloqueo de proyecciones si distribución > 100 % (`revisar_porcentajes`). | Semestres/periodos, créditos, promedio ponderado y estado histórico de materias. |
| **Escala y formato** | Implementado: escala configurable (`0..4` decimales), sugerencia redondeada, asistente de conversión/conservación, reversión con copia y protección del borrador en Ajustes. | Referencia histórica por periodo si se cierra un semestre. |
| **Simuladores** | Implementado: simulador básico en vivo por materia (un valor para todo el porcentaje pendiente). | Simuladores multi-evaluación y proyección de promedio semestral. |
| **Calendario** | Implementado: vista mensual, agenda, completados y validación real de fechas (incluidos bisiestos). Sin vínculo con materias ni filtros. | Vínculo con materias/evaluaciones, filtros, búsqueda y recordatorios. |
| **Tareas, apuntes y progreso** | Parcial: solo eventos marcables como completados. Sin tareas dedicadas, apuntes ni objetivos. | Centralización académica y asistente de planificación/objetivos. |
| **Sincronización y cuentas** | **Solo entre pestañas del mismo navegador** (`storage` + detección de conflictos). **No** hay cuentas, nube ni sincronización entre dispositivos (respaldo JSON manual). | Cuentas de usuario, almacenamiento en la nube y sincronización multi-dispositivo. |
| **PWA y móvil** | Responsive y táctil (`44 px`, `16 px` en campos). Sin manifest ni service worker. | Instalabilidad, experiencia offline completa y mejoras continuas de accesibilidad. |

## 5. Nota sobre tecnologías futuras

La evaluación de una posible arquitectura con **React 18, Vite, Tailwind CSS, Rust, Axum, Tokio, PostgreSQL y SQLx** está **aplazada**. No existe una migración en curso y esta alternativa no representa una decisión de implementación aprobada.

## 6. Aspectos no verificables en el repositorio

- No existen métricas de uso, investigación con usuarios ni modelo de negocio definidos dentro del repositorio.
- No se verificó en línea el estado de la demo en `https://cuaderno-academico.vercel.app`.
