# SPEC — La Correspondencia de Santa

## 1. Objetivo

**La Correspondencia de Santa** es una aplicación web interactiva con temática navideña que permite a cualquier persona escribir una carta dirigida a Santa Claus (indicando su nombre, ciudad y mensaje), recibir al instante una respuesta personalizada en formato de postal del Polo Norte y consultar las cartas enviadas recientemente en un buzón compartido.

El proyecto está diseñado desde cero para ejecutarse en producción como contenedor en **Google Cloud Run** y con una arquitectura modular que facilita incorporar inteligencia artificial y persistencia en base de datos en futuras iteraciones.

---

## 2. Stack técnico

- **Framework**: Next.js `16.5.1` (App Router, Turbopack, `output: "standalone"`).
- **Lenguaje**: TypeScript (`^5`).
- **UI y Estilos**: React `19.3.1`, Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), fuentes `Plus Jakarta Sans` y `Lora` vía `next/font/google`.
- **Backend / API**: Next.js Route Handlers (`src/app/api/carta/route.ts`).
- **Contenedorización y Despliegue**: Docker multi-etapa (`node:22-alpine`), puerto `8080`, `HOSTNAME="0.0.0.0"`, listo para Google Cloud Run.

---

## 3. Funcionalidades

### Formulario de envío
- Diseño responsivo en dos paneles (columna única en móvil, dos columnas en escritorio).
- Tres campos obligatorios con validación en cliente y servidor:
  - **Tu nombre** (`nombre`, máximo 100 caracteres).
  - **Tu ciudad** (`ciudad`, máximo 100 caracteres).
  - **Tu carta para Santa** (`carta`, máximo 500 caracteres con contador en vivo `0/500`).
- **Chips de sugerencias rápidas**: botones que rellenan el área de texto con mensajes navideños listos para personalizar.
- Botón **"Enviar carta al Polo Norte"** con prevención de envíos duplicados mientras la solicitud está en curso.

### Postal de Santa
- Al enviar el formulario, el panel derecho cambia automáticamente a la pestaña **"Postal de Santa"** y muestra el estado de carga accesible: *"Los elfos están entregando tu carta..."*.
- Al recibir la respuesta del servidor (`POST /api/carta`), se despliega una postal navideña con borde de correo aéreo, sello del Polo Norte, nombre y ciudad del destinatario, fecha, firma de Santa y el mensaje festivo generado.

### Cartas recientes
- Pestaña **"Cartas recientes"** con contador de cartas registradas.
- Al cargar la página consulta `GET /api/carta` y se actualiza automáticamente tras cada nuevo envío.
- Muestra para cada registro el nombre del remitente, su ciudad, la fecha, el texto de la carta enviada y la respuesta de Santa.

---

## 4. Estructura de archivos

```text
correspondencia-santa/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── carta/
│   │   │       └── route.ts             # Endpoints GET y POST /api/carta
│   │   ├── globals.css                  # Paleta navideña, estilos de foco y borde postal
│   │   ├── layout.tsx                   # Layout raíz (<html lang="es"> y fuentes)
│   │   └── page.tsx                     # Página principal de la aplicación
│   ├── components/
│   │   └── CorrespondenciaSanta.tsx     # Interfaz de dos paneles (formulario + buzón con pestañas)
│   └── lib/
│       ├── santa.ts                     # Función generarRespuesta({ nombre, ciudad, carta })
│       └── store.ts                     # Almacén en memoria (hasta 30 cartas recientes)
├── public/                              # Activos estáticos de Next.js
├── next.config.ts                       # Configuración de Next.js con output: "standalone"
├── Dockerfile                           # Build multi-etapa para Cloud Run (puerto 8080)
├── .dockerignore                        # Exclusiones para build de Docker
├── .gcloudignore                      # Exclusiones para despliegue con gcloud
├── .gitignore                           # Exclusiones estándar de Next.js y .env*
├── package.json
└── tsconfig.json
```

---

## 5. Cómo correr en local

1. **Instalar dependencias**:
   ```bash
   npm install
   ```

2. **Ejecutar en modo desarrollo**:
   ```bash
   npm run dev
   ```
   Abrir [http://localhost:3000](http://localhost:3000) en el navegador.

3. **Probar la compilación de producción (`standalone`) en el puerto 8080**:
   ```bash
   npm run build
   ```
   En PowerShell (Windows):
   ```powershell
   $env:PORT="8080"; $env:HOSTNAME="0.0.0.0"; node .next/standalone/server.js
   ```
   En Linux/macOS:
   ```bash
   PORT=8080 HOSTNAME=0.0.0.0 node .next/standalone/server.js
   ```

---

## 6. Cómo desplegar en Cloud Run

### Opción A: Despliegue directo desde el código fuente
```bash
gcloud run deploy correspondencia-santa \
  --source . \
  --region us-central1 \
  --allow-unauthenticated
```
Cloud Run detectará el `Dockerfile` en la raíz, ignorará los archivos indicados en `.gcloudignore` y expondrá el servicio en el puerto `8080`.

### Opción B: Construyendo la imagen Docker manualmente
```bash
docker build -t correspondencia-santa .
docker run -p 8080:8080 correspondencia-santa
```

---

## 7. Decisiones tomadas

- **Respuestas prediseñadas en español**: En lugar de acoplar desde el inicio un SDK de IA, `generarRespuesta({ nombre, ciudad, carta })` en `src/lib/santa.ts` selecciona entre 4 plantillas festivas que personalizan nombre y ciudad, agradecen la carta y mencionan a los elfos, a Rodolfo y al trineo. La función ya es asíncrona (`Promise<string>`) para poder sustituir su implementación sin cambiar el contrato de la API.
- **Almacenamiento en memoria del servidor**: Las cartas se guardan en `globalThis.__santaCartasStore` (`src/lib/store.ts`) con un máximo de 30 entradas recientes. Esto evita dependencias de base de datos en esta primera versión; como contrapartida, los datos se reinician si el contenedor se reinicia o escala a múltiples instancias.
- **Modo `standalone` y `connection()` en Next.js 16**: Se habilitó `output: "standalone"` en `next.config.ts` para reducir el tamaño de la imagen Docker. Dado que la plantilla de Next.js 16 incluye `cacheComponents: true`, el endpoint `GET /api/carta` invoca `await connection()` de `next/server` para garantizar ejecución dinámica bajo demanda sin cacheo estático.
- **Accesibilidad y compatibilidad móvil**: Inputs de mínimo `48px` de altura y `16px` de fuente, atributos `aria-invalid`/`aria-live`/`role="tablist"` y contraste alto sobre fondo crema pergamino.

---

## 8. Pendientes

- **Conectar un modelo de IA**: Reemplazar el cuerpo de `generarRespuesta` en `src/lib/santa.ts` por una llamada a un modelo generativo (por ejemplo, Gemini) para redactar respuestas únicas adaptadas al contenido específico de cada carta, manteniendo un fallback a plantillas en caso de error.
- **Persistencia permanente**: Reemplazar el almacén en memoria (`src/lib/store.ts`) por una base de datos persistente (como Cloud Firestore o Cloud SQL / PostgreSQL) para conservar las cartas entre reinicios y compartirlas entre réplicas en Cloud Run.
- **Moderación y protección anti-abuso**: Agregar filtrado de contenido y limitación de tasa (*rate limiting*) en `POST /api/carta` antes de abrir el servicio al público con IA conectada.
