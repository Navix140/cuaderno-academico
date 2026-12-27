# Modelo de datos — Cuaderno Académico

> Estado actual verificado en `src/lib/almacenamiento.js`, `src/lib/datos.js`, `src/lib/escala.js` y `src/lib/respaldo.js` (`schemaVersion = 2`, commit `19ec821`), seguido del diseño conceptual recomendado para etapas futuras.

---

## 1. Modelo actual (`schemaVersion: 2`)

Toda la información vive en **un único documento JSON** en `localStorage` bajo la clave `cuaderno-academico`.

### 1.1 Estructura raíz persistida

```json
{
  "schemaVersion": 2,
  "configuracion": {
    "escala": {
      "min": 0,
      "max": 5,
      "aprobacion": 3,
      "decimales": 1
    },
    "formato": {
      "separador": ".",
      "mostrarEscala": false
    }
  },
  "materias": [],
  "eventos": []
}
```

### 1.2 Entidades actuales

#### `Configuracion`
| Campo | Tipo | Reglas actuales |
| --- | --- | --- |
| `escala.min` | `number` | Finito, `|v| ≤ 1_000_000`, `< max`, decimales ≤ `decimales`. |
| `escala.max` | `number` | Finito, `|v| ≤ 1_000_000`, `> min`, decimales ≤ `decimales`. |
| `escala.aprobacion` | `number` | Finito, `> min` y `≤ max`, decimales ≤ `decimales`. |
| `escala.decimales` | `integer` | Entre `0` y `4` (`MAX_DECIMALES`). |
| `formato.separador` | `"." \| ","` | Solo afecta presentación. |
| `formato.mostrarEscala` | `boolean` | Muestra u oculta `/ max` junto a la nota. |

#### `Materia`
| Campo | Tipo | Reglas / Notas |
| --- | --- | --- |
| `id` | `string` | Generado por `uid()` (`Math.random().toString(36).slice(2, 10)`). Sin garantía de unicidad global. |
| `nombre` | `string` | Validado solo con `typeof === "string"` en saneamiento (la UI exige `trim() !== ""`). |
| `notaMinima` | `number \| null` | `null` = hereda `configuracion.escala.aprobacion`. No se recorta al cargar; si no es válida en la escala vigente, la materia pasa a estado `revisar`. |
| `evaluaciones` | `Evaluacion[]` | Lista anidada (sin orden explícito más allá del índice). |

#### `Evaluacion` *(embebida en `Materia`)*
| Campo | Tipo | Reglas / Notas |
| --- | --- | --- |
| `id` | `string` | Generado por `uid()`. |
| `nombre` | `string` | Solo se exige `string` al sanear. |
| `porcentaje` | `number` | Acotado a `0..100` al sanear y al escribir. **No** se garantiza que la suma por materia sea `100`. |
| `nota` | `number \| ""` | `""` = pendiente. **No** se recorta a la escala; si está fuera, se conserva y se excluye del cálculo. |

#### `Evento`
| Campo | Tipo | Reglas / Notas |
| --- | --- | --- |
| `id` | `string` | Generado por `uid()`. |
| `titulo` | `string` | Solo se exige `string` al sanear (UI exige `trim() !== ""`). |
| `fecha` | `string` | Validada por regex `/^\d{4}-\d{2}-\d{2}$/` (no comprueba fechas reales de calendario). |
| `hora` | `string` | Opcional; `""` si no aplica. Sin validación de formato `HH:MM` al sanear. |
| `tipo` | `enum string` | `Examen \| Parcial \| Quiz \| Taller \| Trabajo \| Proyecto \| Entrega \| Presentación \| Tarea \| Otro`. Desconocidos → `"Otro"`. |
| `prioridad` | `enum string` | `Alta \| Media \| Baja`. Desconocidos → `"Media"`. |
| `descripcion` | `string` | Opcional; `""` si no aplica. |
| `completado` | `boolean` | Por defecto `false`. |

### 1.3 Relaciones actuales

```mermaid
erDiagram
    CUADERNO ||--|| CONFIGURACION : tiene
    CUADERNO ||--o{ MATERIA : contiene
    MATERIA ||--o{ EVALUACION : incluye
    CUADERNO ||--o{ EVENTO : contiene
```

**Observación clave:** `EVENTO` no tiene ninguna relación con `MATERIA` ni con `EVALUACION`.

### 1.4 Claves adicionales en `localStorage`

| Clave | Módulo | Contenido |
| --- | --- | --- |
| `cuaderno-academico` | `almacenamiento.js` | Documento principal (`schemaVersion: 2`). |
| `cuaderno-academico-copia-migracion` | `almacenamiento.js` | `{ guardadoEn, motivo, crudo }` (última migración). |
| `cuaderno-academico-copia-saneamiento` | `almacenamiento.js` | `{ guardadoEn, motivo, crudo }` (último saneamiento). |
| `cuaderno-academico-copia-reemplazo` | `almacenamiento.js` | `{ guardadoEn, motivo, crudo }` (salida de modo protegido). |
| `cuaderno-academico-copia-escala` | `almacenamiento.js` | `{ guardadoEn, motivo, crudo }` (último cambio de escala). |
| `cuaderno-academico-respaldo` | `respaldo.js` | `{ fecha: "AAAA-MM-DD" }` (última descarga manual). |
| `cuaderno-academico-anterior` | `respaldo.js` | `{ guardadoEn, configuracion, materias, eventos }` (previo a importación manual). |

### 1.5 Formato de respaldo JSON (`respaldo.js`)
```json
{
  "aplicacion": "cuaderno-academico",
  "version": 1,
  "exportadoEn": "2026-12-24T13:00:00.000Z",
  "configuracion": { ... },
  "materias": [ ... ],
  "eventos": [ ... ]
}
```
> Riesgo detectado: la descarga desde `AvisoDatos` (`src/cuaderno_academico.jsx:100`) omite `configuracion`. Ver [ESTADO_ACTUAL.md](./ESTADO_ACTUAL.md).

### 1.6 Historial de versiones de esquema
- **v0** (legado): `{ materias, eventos }` sin `schemaVersion` ni `configuracion`.
- **v1**: agrega `schemaVersion: 1`.
- **v2** (actual): agrega `configuracion` (`escala` y `formato`); en la migración `1 → 2`, `materia.notaMinima === 3.0` pasa a `null` («usa la general»).

---

## 2. Limitaciones del modelo actual frente a la visión futura

1. **IDs no globales:** `uid()` (8 caracteres con `Math.random()`) no es seguro para sincronización multi-dispositivo ni claves primarias remotas.
2. **Sin jerarquía temporal:** no existe el concepto de `Periodo / Semestre`, impidiendo historial académico y promedio por periodo.
3. **Sin créditos ni estado de cierre:** no es posible calcular promedios ponderados ni distinguir materias cursando, aprobadas, reprobadas o retiradas.
4. **Evaluaciones sin metadatos:** no tienen `fecha` ni vínculo con `Evento` ni `orden` explícito.
5. **Calendario aislado:** un `Evento` no sabe a qué `Materia` pertenece.
6. **Sin metadatos de sincronización:** faltan `createdAt`, `updatedAt`, `deletedAt` (borrado lógico) y `userId`.
7. **Persistencia monolítica:** guardar todo en una única clave de `localStorage` no soporta apuntes extensos, archivos adjuntos ni actualizaciones parciales eficientes.

---

## 3. Modelo conceptual objetivo (evolutivo)

Este diagrama **no** representa el código actual; define las relaciones hacia las que conviene evolucionar progresivamente (Etapas 2 a 6):

```mermaid
erDiagram
    USUARIO ||--|| CONFIGURACION : define
    USUARIO ||--o{ PERIODO : cursa
    PERIODO ||--o{ MATERIA : agrupa
    MATERIA ||--o{ EVALUACION : evalua
    MATERIA ||--o{ EVENTO : relaciona
    EVALUACION |o--o{ EVENTO : agenda
    MATERIA ||--o{ TAREA : asigna
    MATERIA ||--o{ APUNTE : contiene
    PERIODO ||--o{ OBJETIVO : proyecta
    MATERIA |o--o{ OBJETIVO : mide
```

### Entidades nuevas previstas (por etapa)

- **Etapa 2 (`Periodo` + campos en `Materia`/`Evaluacion`/`Evento`):**
  - `Periodo`: `id (UUID)`, `nombre` (ej. `"2027-1"`), `fechaInicio`, `fechaFin`, `activo`, `archivado`, `createdAt`, `updatedAt`.
  - `Materia` añade: `periodoId`, `codigo?`, `creditos?`, `docente?`, `color?`, `estado`, `createdAt`, `updatedAt`.
  - `Evaluacion` añade: `orden`, `grupo?` (para sub-evaluaciones futuras, ej. talleres dentro de un corte), `fecha?`, `updatedAt`.
  - `Evento` añade: `materiaId?`, `evaluacionId?`, `updatedAt`.
- **Etapa 3 (`Tarea`):**
  - `id (UUID)`, `materiaId?`, `eventoId?`, `titulo`, `descripcion`, `fechaLimite?`, `horaLimite?`, `prioridad`, `estado`, `subtareas[]`, `createdAt`, `updatedAt`, `deletedAt?`.
- **Etapa 4 (`Objetivo`):**
  - `id (UUID)`, `tipo` (`periodo | materia | acumulado`), `periodoId?`, `materiaId?`, `metaNota`, `createdAt`, `updatedAt`.
- **Etapa 5 (`Apunte` / `Recurso` — en IndexedDB):**
  - `id (UUID)`, `materiaId`, `titulo`, `contenido` (Markdown/texto), `etiquetas[]`, `enlaces[]`, `adjuntos[]` (metadatos/blobs separados), `createdAt`, `updatedAt`, `deletedAt?`.
- **Etapa 6 (`Usuario` + sincronización):**
  - Todas las entidades sincronizables llevan `userId`, `id (UUID)`, `createdAt`, `updatedAt`, `deletedAt` (tombstone) y `version`/`rev` para resolución de conflictos.
  - **Normalización recomendada para backend/IndexedDB:** desanidar `Evaluacion` de `Materia` como tabla/store independiente con `materiaId`, permitiendo actualizaciones parciales y resolución de conflictos sin reescribir toda la materia.

### Estrategia de compatibilidad
- Mantener migraciones puras e incrementales (`v2 → v3 → v4...`) con copia de seguridad previa obligatoria.
- Conservar `configuracion.escala` en el nivel de cuaderno/usuario **y** evaluar si en el futuro cada `Periodo` o `Materia` necesitará congelar una referencia histórica de escala al cerrarse un semestre.
