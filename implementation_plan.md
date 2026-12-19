# Plan de Implementación: La Correspondencia de Santa

## Objetivo
Construir desde cero la aplicación web **"La Correspondencia de Santa"** usando **Next.js (App Router)**, **TypeScript** y **Tailwind CSS**, lista para desplegarse en **Google Cloud Run** en el puerto `8080`.

La aplicación permitirá a los usuarios escribir una carta a Santa Claus desde un formulario responsivo, recibir una respuesta festiva en formato de postal generada por plantillas deterministas en español (preparada para integrarse con IA en el futuro) y consultar las cartas recientes almacenadas en memoria en el servidor.

---

## Arquitectura Propuesta

```mermaid
flowchart LR
  UI["src/app/page.tsx<br/>(2 Paneles: Formulario + Buzón)"] -->|"POST /api/carta"| API["src/app/api/carta/route.ts"]
  UI -->|"GET /api/carta"| API
  API -->|"generarRespuesta()"| Santa["src/lib/santa.ts<br/>(Plantillas en español)"]
  API -->|"Almacén en memoria"| Store["src/lib/store.ts<br/>(Lista de cartas recientes)"]
```

---

## Cambios Propuestos

### 1. Inicialización del Proyecto y Configuración Base

Inicializar la aplicación Next.js con App Router, TypeScript, Tailwind CSS y alias `@/*` en la raíz del espacio de trabajo (`t:\experiments\12-days-gemini\correspondencia-santa`).

#### [MODIFY] [next.config.ts](file:///t:/experiments/12-days-gemini/correspondencia-santa/next.config.ts)
Configurar `output: 'standalone'` para generar un paquete autocontenido óptimo para contenedores Docker en Cloud Run:
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
};

export default nextConfig;
```

#### [MODIFY] [src/app/layout.tsx](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/app/layout.tsx)
- Configurar `<html lang="es">` para accesibilidad y correcta traducción/lectura de pantalla.
- Definir metadatos (`title: "La Correspondencia de Santa"`, descripción navideña).
- Cargar fuentes cálidas y legibles (por ejemplo, `Lora` o `Playfair Display` para detalles de postal/títulos y `Plus Jakarta Sans` o `Inter` para el cuerpo, vía `next/font/google`).

#### [MODIFY] [src/app/globals.css](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/app/globals.css)
- Definir la paleta navideña cálida con alto contraste (fondo crema pergamino `#fdf8f0`, rojo acebo `#991b1b`, verde pino `#14532d`, dorado `#b45309`, texto carbón `#1c1917`).
- Incluir estilos accesibles para `:focus-visible`, estados `:user-invalid` no intrusivos y bordes decorativos tipo correo aéreo (franjas rojas/verdes sutiles en la postal).

---

### 2. Tipos Compartidos, Respuesta de Santa y Persistencia

#### [NEW] [src/lib/santa.ts](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/lib/santa.ts)
- Importar `CartaInput`, derivado del tipo canónico `Carta` en `src/lib/types.ts`.
- Implementar `generarRespuesta({ nombre, ciudad, carta }: CartaInput): Promise<string>`:
  - Devuelve una carta de respuesta cálida y festiva en español seleccionada entre múltiples plantillas (p. ej. 4 plantillas distintas basadas en índice pseudoaleatorio o hash determinista/rotativo).
  - Cada plantilla utiliza el `nombre` y la `ciudad` del remitente, agradece su carta y menciona a los elfos, a Rodolfo y/o al trineo.
  - Al retornar `Promise<string>` y estar aislada en su propio módulo, reemplazarla en el futuro por una llamada a un SDK de IA (como Gemini) requerirá únicamente modificar el cuerpo de esta función.

#### [NEW] [src/lib/types.ts](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/lib/types.ts)
- Definir el tipo canónico `Carta` y derivar `CartaInput` y `CartaReciente` con `Pick`, sin repetir sus campos.
- Usar `createdAt` como nombre único del timestamp en modelos y respuestas.

#### [NEW] [src/lib/firestore.ts](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/lib/firestore.ts)
- Guardar y consultar cartas en Firestore usando `Carta` como modelo compartido y `FieldValue.serverTimestamp()` para `createdAt`.

---

### 3. API Backend (`src/app/api/carta/route.ts`)

#### [NEW] [src/app/api/carta/route.ts](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/app/api/carta/route.ts)
- **`POST /api/carta`**:
  - Parsea el JSON de entrada (`nombre`, `ciudad`, `carta`).
  - Valida que los 3 campos existan, sean cadenas de texto y no estén vacíos tras `.trim()`.
  - Valida que `carta.trim().length <= 500` (y longitudes razonables para nombre y ciudad). Si falla, responde con HTTP `400` y un mensaje de error claro en español.
  - Llama a `await generarRespuesta({ nombre, ciudad, carta })`.
  - Guarda el registro en el almacén en memoria y responde con HTTP `201` devolviendo `{ carta: registro, respuesta }`.
- **`GET /api/carta`**:
  - Configurado con `export const dynamic = "force-dynamic";` para evitar cacheo estático en Next.js App Router.
  - Devuelve HTTP `200` con `{ cartas: obtenerCartasRecientes() }`.

---

### 4. Interfaz Principal (`src/app/page.tsx`) y Componentes

#### [NEW] [src/components/CorrespondenciaSanta.tsx](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/components/CorrespondenciaSanta.tsx)
Componente cliente (`"use client"`) renderizado desde `src/app/page.tsx` con diseño de dos paneles responsivos:
- **Panel Izquierdo — Formulario de Carta**:
  - Campos con `<label>` asociados, `required`, `font-size >= 16px` (evita zoom automático en iOS) y áreas táctiles mínimas de `48px`:
    1. `"Tu nombre"` (`input[type="text"]`, `name="nombre"`)
    2. `"Tu ciudad"` (`input[type="text"]`, `name="ciudad"`)
    3. `"Tu carta para Santa"` (`textarea`, `name="carta"`, `maxLength={500}`, contador visible de caracteres `0/500`)
  - **Chips de sugerencias rápidas** (`type="button"`): al pulsar un chip (p. ej. *"Quiero pedir un libro de aventuras"*, *"Gracias por los regalos del año pasado"*, *"Deseo mucha salud para mi familia"*), inserta o completa la sugerencia en el campo de la carta.
  - **Botón principal**: `"Enviar carta al Polo Norte"` (`type="submit"`), deshabilitado únicamente durante el envío en curso para evitar envíos duplicados.
  - Manejo de errores accesible con `role="alert"` y foco al primer campo inválido si aplica.
- **Panel Derecho — Buzón Postal Navideño**:
  - Dos pestañas accesibles (`role="tablist"`, `role="tab"`, `aria-selected`, `role="tabpanel"` y navegación con flechas):
    - **"Postal de Santa"**:
      - Estado inicial amigable invitando a enviar una carta.
      - Estado de carga (`role="status"`, `aria-live="polite"`) mostrando el mensaje exacto `"Los elfos están entregando tu carta..."` con animación sutil.
      - Estado de respuesta: tarjeta en formato de **postal navideña** con sello del Polo Norte, fecha, destinatario (`Para: <nombre>, <ciudad>`), el texto de respuesta de Santa y firma festiva.
    - **"Cartas recientes"**:
      - Lista de cartas enviadas recientemente (cargadas al montar con `GET /api/carta` y actualizadas automáticamente al enviar una nueva).
      - Muestra remitente, ciudad, extracto de la carta y respuesta resumida o expandible.

#### [MODIFY] [src/app/page.tsx](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/app/page.tsx)
- Página principal (Server Component) con encabezado festivo cálido y el contenedor de `CorrespondenciaSanta`.

---

### 5. Configuración para Google Cloud Run y Git

#### [NEW] [Dockerfile](file:///t:/experiments/12-days-gemini/correspondencia-santa/Dockerfile)
Dockerfile multi-etapa para producción basado en `node:22-alpine`:
1. **`deps`**: instala dependencias con `npm ci`.
2. **`builder`**: copia el código y ejecuta `npm run build` (generando `.next/standalone`).
3. **`runner`**: imagen ligera con usuario no-root (`nextjs:nodejs`), copia `.next/standalone`, `.next/static` y `public` (si existe), define `ENV NODE_ENV=production`, `ENV PORT=8080`, `ENV HOSTNAME="0.0.0.0"`, expone el puerto `8080` y arranca con `CMD ["node", "server.js"]`.

#### [NEW] [.dockerignore](file:///t:/experiments/12-days-gemini/correspondencia-santa/.dockerignore)
Excluye `node_modules`, `.next`, `.git`, `.env*`, logs y artefactos innecesarios.

#### [NEW] [.gcloudignore](file:///t:/experiments/12-days-gemini/correspondencia-santa/.gcloudignore)
Excluye `node_modules`, `.next`, `.git`, `.env*` y archivos locales de desarrollo al desplegar con `gcloud run deploy`.

#### [NEW/MODIFY] [.gitignore](file:///t:/experiments/12-days-gemini/correspondencia-santa/.gitignore)
Configuración estándar de Next.js excluyendo `node_modules`, `.next`, `out`, `build`, `.env*`, etc.

---

## Plan de Verificación

### Pruebas Automatizadas / Build
1. **Verificación de tipos y lint**:
   ```bash
   npm run lint
   npx tsc --noEmit
   ```
2. **Compilación de producción (modo standalone)**:
   ```bash
   npm run build
   ```
   Confirmar que se genera `.next/standalone/server.js`.

### Verificación Manual / Funcional
1. Iniciar el servidor de desarrollo (`npm run dev`) o el servidor standalone (`PORT=8080 HOSTNAME=0.0.0.0 node .next/standalone/server.js`).
2. Probar la API:
   - `POST /api/carta` con campos vacíos o carta > 500 caracteres -> debe devolver `400`.
   - `POST /api/carta` con datos válidos -> debe devolver `201` con la respuesta de Santa en español mencionando nombre, ciudad, elfos/Rodolfo/trineo.
   - `GET /api/carta` -> debe devolver la carta recién guardada en la lista.
3. Probar la UI en navegador (vista escritorio de 2 paneles y vista móvil responsiva):
   - Usar chips de sugerencias rápidas, enviar una carta, observar `"Los elfos están entregando tu carta..."`, ver la postal de respuesta y cambiar a la pestaña `"Cartas recientes"`.
