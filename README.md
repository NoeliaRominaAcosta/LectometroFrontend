# Lectómetro — Reading Wrapped Frontend

Aplicación web progresiva (**PWA**, *mobile-first*) para gestionar tu biblioteca personal, colaborar en el catálogo comunitario de libros e importar tu historial de **Goodreads** o **The StoryGraph** para generar tu **Reading Wrapped** anual estilo *Stories*.

> Para el detalle arquitectónico completo y backlog técnico, ver [FRONTEND_SPEC.md](./FRONTEND_SPEC.md).

---

## Stack Tecnológico

- **UI & Lenguaje:** React 18, TypeScript 5.6
- **Build & PWA:** Vite 5, `vite-plugin-pwa`
- **Estilos:** Tailwind CSS 3 con paleta personalizada de verdes botánicos, crema y tonos `warning`/`danger` definida en `src/index.css`
- **Animaciones e íconos:** Framer Motion 11, Lucide React
- **Exportación de tarjetas:** `html-to-image` + Web Share API (`navigator.share`)
- **APIs nativas del navegador:** Web Crypto API (`SHA-256` para CSV) y HTML5 `<canvas>` (compresión de portadas en cliente)
- **Testing:** Vitest 2 + React Testing Library + `jsdom`

---

## Funcionalidades Implementadas

### 1. Navegación y Sesión sin Fricción
- **Mobile App Shell (`App.tsx`, `MobileHeader.tsx`, `MobileFooter.tsx`):** vista vertical optimizada (`max-w-[430px]`) con 4 pestañas: **Home**, **Wrapped**, **Catálogo** y **Perfil**.
- **Sesión anónima firmada (`wrappedClient.ts`):** bootstrap automático vía `POST /api/v1/auth/guest-session` (JWT HS256 + `signedGuestId`), persistido en `localStorage`, con renovación automática y reintento ante `401 Unauthorized`.
- **Parseo uniforme de errores:** soporte RFC 7807 `ProblemDetail` (`ApiProblemError`) incluyendo `fieldErrors`.

### 2. Home (`HomeFeed.tsx`)
- Banner principal y feed de tarjetas de actividad lectora.
- Botón **Por leer** sincronizado con la biblioteca del usuario (`GET /api/v1/catalog/books/my-library?status=TO_READ`, alta y remoción).
- Botón **Like** con transición a corazón y ráfaga animada de corazoncitos (`framer-motion`).

### 3. Reading Wrapped e Importación CSV (`WrappedTab.tsx`, `uploader/`, `stories/`)
- **Importador CSV (`CsvDropzone.tsx`, `ProgressBar.tsx`):**
  - Selector de formato (`Auto-detectar`, `Goodreads`, `StoryGraph`) con cambio de paleta visual de la card según la pestaña activa (`brand-neutral-90`, `brand-success-pressed`, `brand-warning-main`).
  - Carga por clic o *Drag & Drop* (`.csv`, `> 0 bytes`, `<= 5 MB`), cálculo de hash `SHA-256` en el navegador (`fileHash.ts`), flujo *Claim Check* con URL prefirmada a S3, manejo idempotente de `409 Conflict` y *polling* de progreso cada 2s con persistencia en `sessionStorage` y tolerancia a fallos de red.
- **Deck de Stories (`StoryDeck.tsx`, `SlideSummary.tsx`, `SlideGenres.tsx`, `SlideArchetype.tsx`):**
  - 3 diapositivas estilizadas con la paleta verde/crema/warning:
    1. **Tu año en páginas (`SlideSummary`):** libros leídos, páginas totales, páginas/día, rating promedio y extremos (más largo vs. más corto).
    2. **Tu ADN Literario (`SlideGenres`):** gráfico mensual, mes pico en español, racha más larga, top 5 géneros y top 5 autores.
    3. **Arquetipo Lector (`SlideArchetype`):** tarjeta coleccionable con los 6 arquetipos del backend, exportación a PNG (`shareCard.ts`) y copiado de enlace público (`/share/{shareToken}`).
  - Avance/retroceso por tap, swipe horizontal y teclado (`ArrowLeft`, `ArrowRight`, `Escape`), pausa al mantener presionado y vista pública de solo lectura en `/share/{shareToken}`.

### 4. Catálogo Comunitario y Biblioteca (`catalog/`)
- **Pestaña Catálogo (`CatalogTab.tsx`):**
  - Buscador con *debounce* (300ms) por título, autor o ISBN (`GET /api/v1/catalog/books/search?q=...`).
  - Estanterías desplegables por estado de lectura: **Leídos**, **Leyendo**, **Pendientes por leer** y **Abandonados**.
  - Cambio de estado inline (`TO_READ`, `READING`, `READ`, `ABANDONED`) sin abrir el formulario completo; al elegir **Leído** despliega una card compacta para fecha y calificación (1–5 ★) que recalcula el Wrapped.
- **Ficha de detalle (`BookDetailModal.tsx`):** vista de solo lectura para libros existentes con selector de estado, fecha/calificación y opción de quitar de la biblioteca.
- **Alta manual (`ManualBookForm.tsx`):**
  - Validación en cliente de **ISBN-10** (incluyendo dígito `X`) e **ISBN-13** (prefijo `978`/`979` y dígito verificador) en `src/utils/isbnValidator.ts`, permitiendo dejarlo vacío para generar `SYNTH-*`.
  - Compresión de portadas en cliente (`src/utils/imageCompressor.ts` → WebP/JPEG `<= 600x900 px` y `<= 1 MB`) y subida directa a S3 vía URL prefirmada.
  - Eliminación con confirmación previa para libros creados por el usuario actual (`DELETE /api/v1/catalog/books/{id}`).

### 5. Perfil (`ProfileTab.tsx`)
- Cabecera de sesión anónima con insignia del arquetipo lector anual del usuario.
- **Mi Biblioteca** filtrable por estado (`Todos`, `Por leer`, `Leyendo`, `Leído`, `Abandonado`), con cambio de estado inline y accesos directos al Wrapped y al Catálogo.

---

## Estructura del Proyecto

```text
frontend/
├── amplify.jsonc                      # Configuración de deploy en AWS Amplify
├── FRONTEND_SPEC.md                   # Especificación técnica y backlog de diseño
├── index.html
├── package.json
├── tailwind.config.js
├── vite.config.ts                     # Proxy /api -> http://localhost:8080 y PWA
├── vitest.config.ts
├── public/
│   ├── icon-192.png
│   └── icon-512.png
└── src/
    ├── App.tsx
    ├── index.css                      # Variables CSS de la paleta y tipografías
    ├── main.tsx
    ├── api/
    │   └── wrappedClient.ts           # Cliente HTTP autenticado + RFC 7807
    ├── assets/icons/                  # Íconos SVG, banner y portadas de ejemplo
    ├── components/
    │   ├── catalog/
    │   │   ├── BookDetailModal.tsx
    │   │   ├── BookSearchModal.tsx
    │   │   ├── CatalogTab.tsx
    │   │   └── ManualBookForm.tsx
    │   ├── home/
    │   │   └── HomeFeed.tsx
    │   ├── layout/
    │   │   ├── MobileFooter.tsx
    │   │   └── MobileHeader.tsx
    │   ├── profile/
    │   │   └── ProfileTab.tsx
    │   ├── stories/
    │   │   ├── SlideArchetype.tsx
    │   │   ├── SlideGenres.tsx
    │   │   ├── SlideSummary.tsx
    │   │   └── StoryDeck.tsx
    │   ├── uploader/
    │   │   ├── CsvDropzone.tsx
    │   │   └── ProgressBar.tsx
    │   └── wrapped/
    │       └── WrappedTab.tsx
    ├── utils/
    │   ├── fileHash.ts
    │   ├── imageCompressor.ts
    │   ├── isbnValidator.ts
    │   └── shareCard.ts
    └── __tests__/
        ├── components.test.tsx
        ├── fileHash.test.ts
        ├── imageCompressor.test.ts
        ├── isbnValidator.test.ts
        ├── navigation.test.tsx
        ├── stateMachines.test.ts
        └── wrappedClient.test.ts
```

---

## Desarrollo Local

### Requisitos
- Node.js 20+ y npm
- Backend de Lectómetro corriendo en `http://localhost:8080` (o definir `VITE_API_BASE_URL` apuntando al entorno remoto)

### Instalación y comandos

```bash
# Instalar dependencias
npm install

# Levantar servidor de desarrollo (http://localhost:5173)
npm run dev

# Ejecutar suite de tests (7 suites / 41 tests)
npm test

# Tests en modo watch
npm run test:watch

# Verificar tipos TypeScript y generar build de producción + PWA en dist/
npm run build

# Previsualizar build de producción
npm run preview
```

### Variables de entorno
- `VITE_API_BASE_URL` *(opcional)*: URL base del backend (por ejemplo `https://api.tu-dominio.com`). Si no se define, Vite proxea `/api/*` automáticamente a `http://localhost:8080` según `vite.config.ts`.

---

## Endpoints del Backend Consumidos

| Método | Ruta | Uso |
| :--- | :--- | :--- |
| `POST` | `/api/v1/auth/guest-session` | Emitir o renovar sesión anónima firmada (JWT + `signedGuestId`) |
| `POST` | `/api/v1/imports/presigned-url` | Solicitar URL prefirmada de S3 para CSV (`201` / `409`) |
| `GET` | `/api/v1/imports/{jobId}/status` | Polling del estado de importación del CSV |
| `GET` | `/api/v1/wrapped/{year}` | Obtener payload anual de Reading Wrapped |
| `POST` | `/api/v1/wrapped/{year}/share` | Generar/obtener enlace público `/share/{shareToken}` |
| `GET` | `/api/v1/wrapped/shared/{shareToken}` | Ver Wrapped compartido en modo visitante |
| `GET` | `/api/v1/catalog/books/search?q=` | Buscar libros en el catálogo comunitario |
| `GET` | `/api/v1/catalog/books/my-library?status=` | Listar biblioteca personal filtrada por estado (`ALL` o `ReadingStatus`) |
| `POST` | `/api/v1/catalog/books/cover-upload-url` | Solicitar URL prefirmada de S3 para subir portada |
| `POST` | `/api/v1/catalog/books` | Alta de libro comunitario y registro opcional de lectura |
| `PATCH` | `/api/v1/catalog/books/{id}/status` | Actualizar estado de lectura (`TO_READ`, `READING`, `READ`, `ABANDONED`) |
| `DELETE` | `/api/v1/catalog/books/{id}` | Eliminar libro propio / quitar de la biblioteca |

---

## Despliegue

El repositorio incluye [amplify.jsonc](./amplify.jsonc) configurado para desplegar el build estático (`npm ci && npm run build`, directorio `dist/`) con SPA fallback a `/index.html`.

---

## Pendientes / Roadmap UI

- **Ilustraciones SVG de los 6 arquetipos lectores** (`TOME_DEVOURER`, `SPRINTER_READER`, `GENRE_SPECIALIST`, `AUTHOR_LOYALIST`, `HARSH_CRITIC`, `ECLECTIC_EXPLORER`) para `SlideArchetype.tsx`, exportación PNG y avatar en `ProfileTab.tsx`.
- **Vitrina de avatares desbloqueables por retos** con barras de progreso (V1.2 Post-MVP).
