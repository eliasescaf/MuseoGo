# MuseoGo – Exploradores del Museo 🏛️

**App móvil para recorrer el museo resolviendo misiones por salas** (QR, trivia y explicaciones con IA).

---

## 📦 Instalación (para compañeros/profesores)

1. Descargá el **APK** desde el enlace que te pasó el integrante del equipo.
2. En tu celular Android, permití la instalación de aplicaciones de origen desconocido:
   - **Configuración > Apps > Instalar apps desconocidas** (o "Orígenes desconocidos", según la versión de Android).
3. Abrí el archivo `.apk` descargado e instalalo.
4. Abrí la app **MuseoGo**.

> 💡 **No necesitás computadora ni backend local:** la app ya se conecta al servidor remoto.

---

## 🔐 Acceso de administrador

El panel está protegido con JWT: al iniciar sesión el backend devuelve un token firmado que la app guarda en SecureStore y envía en el header `Authorization: Bearer <token>` en cada operación de escritura.

Las credenciales **no** se publican en este repo. La contraseña inicial del admin se define con la variable de entorno `ADMIN_PASSWORD` (ver `backend/.env.example`) y se carga en la base con `pnpm prisma db seed` desde la carpeta `backend/`.

Desde el panel podés **crear caminos, misiones, activar/desactivar multijugador, ver rankings** y más.

---

## 🚶 Flujo rápido de visitante

1. Ingresá tu **alias** al abrir la app.
2. Elegí un **camino** disponible.
3. Resolvé las misiones **en orden**:
   - 🔍 **QR:** enfocá el código del objeto.
   - ❓ **Trivia:** elegí la opción correcta.
   - ✍️ **Explicación:** escribí tu respuesta con tus palabras.
4. Al terminar, mirá tus **resultados e insignias** ganadas.

---

## 👥 Multijugador (salas grupales)

Un visitante puede **crear una sala con un PIN de 6 dígitos** y compartirlo con sus compañeros para que se unan al mismo camino y vean el **ranking en vivo**.

---

## 📝 Notas

- ⏳ La primera vez que se abre la app puede tardar unos segundos en cargar (el servidor se "despierta").
- 🔄 Si una pantalla no responde, cerrá la app y volvé a abrirla.

---


## 🛠️ Desarrollo local

Requisitos: Node.js 22+, `pnpm`.

**Backend** (Express + Prisma + Postgres en Supabase):

```bash
cd backend
pnpm install
cp .env.example .env   # completar DATABASE_URL, GROQ_API_KEY, JWT_SECRET y ADMIN_PASSWORD
pnpm prisma migrate deploy
pnpm prisma db seed    # crea/actualiza el admin con ADMIN_PASSWORD
pnpm dev               # API en http://localhost:3000/api
```

**App** (Expo + React Native):

```bash
cd exploradores-museo
pnpm install
npx expo start
```

En desarrollo la app detecta la IP de tu PC automáticamente y apunta al backend local; los builds de EAS apuntan al servidor desplegado. Ver [PRIVACY.md](PRIVACY.md) para la política de privacidad.

Última versión instalable: [releases en GitHub](https://github.com/eliasescaf/MuseoGo/releases).

> **Decisión de diseño:** la app se mantiene en orientación vertical. Las misiones están pensadas para jugarse caminando con el teléfono en una mano (cámara QR en vertical), y girar rompería ese flujo. Queda documentado como decisión consciente frente al criterio de accesibilidad de orientación (WCAG 2.1, 1.3.4).

---

Desarrollado con Expo + React Native + Node.js + Supabase.
