# Visión del producto — Cuaderno Académico

> Documento elaborado en la **Etapa 0** (auditoría técnica y funcional sobre el commit `19ec821`).

## 1. Propósito

**Cuaderno Académico** es una aplicación web diseñada para **centralizar la vida académica del estudiante universitario en Latinoamérica** en un solo lugar, clara, confiable y adaptable a los distintos sistemas de calificación de la región.

En su estado actual (`v0.1.0`), resuelve dos necesidades concretas del día a día:
1. Calcular con precisión cómo va cada materia y qué nota se necesita para aprobar según la estructura real de evaluaciones y la escala de la institución.
2. Organizar exámenes, parciales, talleres, entregas y otras actividades académicas en un calendario mensual y en una agenda semanal.

## 2. Identidad y principios de producto

A partir del código, la documentación existente (`README.md`, `src/tema.js`, `src/lib/*`) y el historial de commits, la identidad del producto se apoya en estos pilares:

- **Calma y claridad sobre complejidad:** lenguaje cercano en español, estética de papel crema (`#F1EFE5`) y verde pino (`#2F5D45`), tipografías `Source Serif 4` e `Inter`, y foco en responder una pregunta clave sin saturar la pantalla (*«¿qué tengo hoy?»* y *«¿cuánto necesito para aprobar?»*).
- **Adaptabilidad a Latinoamérica:** la escala de calificación no está fija. Soporta esquemas habituales de la región (0.0–5.0, 1.0–5.0, 0–10, 0–100, 1–7) y escalas personalizadas, además de separador decimal por punto o coma.
- **Respeto absoluto por los datos del estudiante:** la aplicación nunca recorta notas en silencio, nunca sobrescribe datos ilegibles sin autorización, versiona el esquema (`schemaVersion`) y exige copia previa antes de migrar, sanear, reemplazar o cambiar de escala.
- **Local-first hoy, sincronizable mañana:** funciona 100 % en el navegador sin cuentas ni backend; el respaldo JSON permite portar los datos entre dispositivos mientras se construye la infraestructura futura.
- **Accesibilidad y móvil real:** contraste verificado automáticamente (≥ 4.5:1 en la paleta), objetivos táctiles de 44 px en dispositivos `pointer: coarse`, navegación inferior en móvil y respeto por `prefers-reduced-motion`.
- **Evolución incremental y controlada:** no se construyen todas las capacidades de golpe; cada etapa consolida la anterior preservando lo que ya funciona y está probado.

## 3. Público objetivo

- **Principal:** estudiantes universitarios de Latinoamérica que necesitan hacer seguimiento continuo de sus materias, calificaciones y entregas en cualquier sistema de calificación numérico.
- **Contexto de uso:** uso frecuente tanto en computador (planificación y registro de notas) como en teléfonos y tablets (consulta rápida del día, marcar entregas y simular escenarios antes de un examen).

## 4. Visión a largo plazo

Funciones previstas para incorporarse progresivamente ( **no implementadas actualmente**, salvo lo indicado en [ESTADO_ACTUAL.md](./ESTADO_ACTUAL.md)):

| Área | Objetivo a largo plazo | Estado actual (`v0.1.0`) |
| --- | --- | --- |
| **Semestres y periodos** | Organizar materias por periodo/semestre, historial académico y promedio ponderado por créditos. | No implementado (todas las materias viven en una lista plana). |
| **Materias y calificaciones** | Evaluaciones flexibles, créditos, edición completa, notas mínimas propias y cálculo confiable. | Implementado de forma parcial (sin créditos, sin renombrar materia, sin promedio general). |
| **Simuladores de notas** | Simulación por materia y escenarios multi-evaluación / proyección de semestre. | Simulador básico por materia (un solo valor para todo el porcentaje pendiente). |
| **Calendario académico** | Vista mensual, agenda, filtros, recurrencia, feriados y vínculo con materias/evaluaciones. | Implementado (mes + agenda + completado, **sin** vínculo a materias ni filtros). |
| **Tareas, actividades y entregas** | Gestión dedicada de pendientes, subtareas, prioridades y estado vinculado a materias. | Parcial (solo como eventos de calendario marcables como completados). |
| **Apuntes y material de estudio** | Notas de clase, recursos y adjuntos organizados por materia. | No implementado. |
| **Objetivos y progreso académico** | Metas de nota/promedio, avance de carrera y métricas de rendimiento. | No implementado. |
| **Cuentas y sincronización** | Autenticación, respaldo en la nube y sincronización multi-dispositivo con soporte offline. | No implementado (solo `localStorage` + exportación/importación JSON manual). |

## 5. Criterios de éxito para el producto

1. **Exactitud matemática y cero pérdida silenciosa de datos** como requisito innegociable.
2. **Arquitectura modular**: lógica de dominio desacoplada de React y cubierta por pruebas automáticas en cada etapa.
3. **Valor real en cada entrega**: cada etapa debe poder desplegarse y usarse sin romper cuadernos existentes (migraciones seguras).
4. **Escalabilidad gradual**: pasar de `localStorage` a un almacenamiento estructurado y sincronización en la nube únicamente cuando el modelo de datos y los flujos base estén maduros.

## 6. Aspectos no verificados en esta auditoría

- No existen en el repositorio métricas de uso, investigación de usuarios, modelo de negocio ni definición de proveedores cloud/auth. Esas decisiones siguen abiertas para etapas posteriores.
- No se verificó en línea el estado de la demo en `https://cuaderno-academico.vercel.app`.
