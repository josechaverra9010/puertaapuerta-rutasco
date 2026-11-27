# Despliegue RutasCo (web)

## Arquitectura

| Parte | Dónde | Motivo |
|-------|--------|--------|
| **Frontend** (React + TanStack Start) | **Vercel** | SSR con preset Nitro `vercel` |
| **API** (PHP 8.2 + MySQL) | **Render** (Docker) | Vercel no ejecuta PHP+MySQL de forma fiable |
| **MySQL** | Render / PlanetScale / Railway | Ejecutar `backend/schema.sql` + migraciones |

## 1. Repositorio

El código vive en GitHub. Clona y trabaja desde `main`.

## 2. Base de datos

1. Crea una base MySQL (utf8mb4).
2. Importa `backend/schema.sql`.
3. Opcional: `php backend/migrate_driver.php`, `migrate_boarded.php`, `migrate_driver_incident.php`, `migrate_push.php` (con `composer install` en `backend/`).

## 3. API en Render

**Atajo:** [Deploy blueprint en Render](https://render.com/deploy?repo=https://github.com/josechaverra9010/puertaapuerta-rutasco) (usa `render.yaml` del repo).

1. O bien [render.com](https://render.com) → **New** → **Blueprint** → conecta el repo.
2. Rellena variables `DB_*` y `CORS_ORIGIN` = URL de tu frontend en Vercel (ej. `https://tu-app.vercel.app`).
3. Anota la URL del servicio (ej. `https://rutasco-api.onrender.com`). Las rutas van en la raíz (`/auth/login`, `/trips`, …).

## 4. Frontend en Vercel

**Producción actual:** [https://puertaapuerta-rutasco.vercel.app](https://puertaapuerta-rutasco.vercel.app)  
**Repo:** [github.com/josechaverra9010/puertaapuerta-rutasco](https://github.com/josechaverra9010/puertaapuerta-rutasco)

> El **backend PHP + MySQL no puede correr en Vercel** (solo el frontend TanStack Start). La API va en **Render** (Docker) u otro host con PHP.

1. Importa el repo en [vercel.com](https://vercel.com) o usa `npx vercel deploy --prod`.
2. **Environment variables** (Production) — obligatorio para login/viajes:
   - `VITE_API_URL` = URL del API en Render (sin `/` final), ej. `https://rutasco-api.onrender.com`.
   - `VERCEL` = `1` (ya va en `vercel.json` para el build).
3. Tras cambiar `VITE_API_URL`, **vuelve a desplegar** (el valor se embebe en el build).

## 5. Probar

- Abre la URL de Vercel → registro / login debe hablar con el API.
- Si ves error CORS, corrige `CORS_ORIGIN` en el backend.
- El plan gratis de Render **apaga** el API por inactividad; la primera petición puede tardar ~1 min.

## Local

```bash
npm install && npm run dev
# API: XAMPP en backend/ o php -S localhost:8000 -t backend
# .env: VITE_API_URL=http://localhost:8000
```