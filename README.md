# La Correspondencia de Santa

Aplicación Next.js para escribir cartas a Santa, recibir una respuesta navideña y consultar las cartas recientes.

## Producción

- URL: https://correspondencia-santa-fsagof6y2q-uc.a.run.app
- Servicio de datos: Cloud Firestore (modo Native, colección `cartas`)

## System Prompt

```text
Answer letters sent to the North Pole as Santa Claus would.
Tone: warm, magical, personal, and full of Christmas spirit.
Rules:
- Responses must be no longer than two short paragraphs.
- Include a reference to a specific detail mentioned in the letter.
- Never break character or reveal that you are an artificial intelligence.
- Respond only to the letter, without making any concrete promises.
- Do not offer explanations for your responses or your limitations.
```

## Ejecutar localmente

Requisitos: Node.js 22 y una cuenta de Google Cloud con acceso al proyecto configurado.

```bash
npm ci
npm run dev
```

Abre `http://localhost:3000`.

Configura `GOOGLE_CLOUD_PROJECT` en `.env.local` con el ID del proyecto y autentícate localmente con `gcloud auth application-default login`. No se requieren claves API ni archivos JSON de credenciales. Firestore debe estar habilitado en modo Native y la cuenta debe tener permisos de lectura y escritura sobre la colección `cartas`. En Cloud Run, concede esos permisos a la cuenta de servicio del runtime para que Firestore use ADC.

## Verificar y construir

```bash
npm run lint
npm run build
```

## Desplegar en Cloud Run

Desde la raíz del proyecto:

```bash
gcloud run deploy correspondencia-santa \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars GOOGLE_CLOUD_PROJECT=$PROJECT_ID
```
