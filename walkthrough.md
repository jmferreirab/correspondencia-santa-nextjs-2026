# Walkthrough: La Correspondencia de Santa

Se implementó desde cero la aplicación web **La Correspondencia de Santa** con **Next.js 16.5.1 (App Router)**, **TypeScript** y **Tailwind CSS v4**, configurada para desplegarse en **Google Cloud Run**.

## Cambios Realizados

### 1. Interfaz Principal y Estética Navideña
- [src/app/layout.tsx](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/app/layout.tsx): Configura `<html lang="es">`, metadatos y tipografías `Plus Jakarta Sans` y `Lora`.
- [src/app/globals.css](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/app/globals.css): Define la paleta cálida navideña de alto contraste, foco visible accesible, validación `:user-invalid` y el borde decorativo `.airmail-border` para la postal.
- [src/app/page.tsx](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/app/page.tsx) y [src/components/CorrespondenciaSanta.tsx](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/components/CorrespondenciaSanta.tsx):
  - **Panel izquierdo**: Formulario responsivo con los campos **"Tu nombre"**, **"Tu ciudad"** y **"Tu carta para Santa"** (límite de 500 caracteres con contador en vivo), chips de sugerencias rápidas y botón **"Enviar carta al Polo Norte"**.
  - **Panel derecho**: Buzón postal navideño con pestañas accesibles (**"Postal de Santa"** y **"Cartas recientes"**), estado de carga `"Los elfos están entregando tu carta..."` y tarjeta en formato de postal navideña.

### 2. Backend y Lógica de Respuestas
- [src/lib/santa.ts](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/lib/santa.ts): Implementa `generarRespuesta({ nombre, ciudad, carta })` con 4 plantillas festivas en español que personalizan nombre y ciudad, agradecen la carta y mencionan a los elfos, a Rodolfo y al trineo. Su firma asíncrona facilita reemplazarla en el futuro por una llamada a un modelo de IA.
- [src/lib/store.ts](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/lib/store.ts): Almacén en memoria del servidor (`globalThis`) con límite de hasta 30 cartas recientes.
- [src/app/api/carta/route.ts](file:///t:/experiments/12-days-gemini/correspondencia-santa/src/app/api/carta/route.ts):
  - `POST /api/carta`: Valida que los 3 campos no estén vacíos y que la carta no supere los 500 caracteres; guarda en memoria y retorna la respuesta de Santa (`201`).
  - `GET /api/carta`: Usa `connection()` de `next/server` para ejecutarse bajo demanda y devolver las cartas recientes (`200`).

### 3. Configuración para Google Cloud Run
- [next.config.ts](file:///t:/experiments/12-days-gemini/correspondencia-santa/next.config.ts): Configura `output: "standalone"`.
- [Dockerfile](file:///t:/experiments/12-days-gemini/correspondencia-santa/Dockerfile): Construcción multi-etapa con `node:22-alpine`, usuario no-root `nextjs`, `HOSTNAME="0.0.0.0"`, `PORT=8080` y arranque con `node server.js`.
- [.dockerignore](file:///t:/experiments/12-days-gemini/correspondencia-santa/.dockerignore), [.gcloudignore](file:///t:/experiments/12-days-gemini/correspondencia-santa/.gcloudignore) y [.gitignore](file:///t:/experiments/12-days-gemini/correspondencia-santa/.gitignore): Excluyen `node_modules`, `.next`, `.git` y `.env*`.

---

## Verificación Ejecutada

| Verificación | Comando / Prueba | Resultado |
| :--- | :--- | :--- |
| Tipos TypeScript | `npx.cmd tsc --noEmit` | Exitoso (0 errores) |
| Linter ESLint | `npm.cmd run lint` | Exitoso (0 errores) |
| Compilación Standalone | `npm.cmd run build` | Exitoso (`/` estático, `/api/carta` dinámico) |
| Servidor Standalone (`0.0.0.0:8080`) | `GET /` | HTTP `200` |
| Validación campos vacíos | `POST /api/carta` (`nombre=""`) | HTTP `400` |
| Validación límite 500 caracteres | `POST /api/carta` (501 caracteres) | HTTP `400` |
| Envío y lectura en memoria | `POST /api/carta` + `GET /api/carta` | HTTP `201` con respuesta de Santa y `GET_COUNT=1` |
