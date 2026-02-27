# Safe Routes 🛡️🗺️

Aplicación web para reportar incidentes de seguridad urbana de forma colaborativa y calcular rutas que evitan zonas de peligro en tiempo real.

> Proyecto personal construido con Flask, React y Docker.

---

## ¿Qué hace?

- 📍 Visualiza incidentes reportados por usuarios en un mapa interactivo
- 🛣️ Calcula rutas que priorizan la seguridad, ponderando tipo y recencia de incidentes
- 🤝 Permite a la comunidad reportar robos, accidentes, baches y problemas de iluminación
- 📊 Muestra estadísticas de incidentes por categoría y período
- 🔐 Autenticación con JWT para proteger los datos

---

## Stack

| Capa | Tecnología |
|------|-----------|
| Backend | Python · Flask · PostgreSQL · JWT |
| Frontend | React · Vite · Leaflet |
| Ruteo | OSRM (OpenStreetMap Routing Machine) |
| Infraestructura | Docker · Docker Compose |

---

## Cómo funciona el ruteo seguro

El algoritmo evalúa cada incidente contra **todos los segmentos** de la ruta (no puntos aislados), calculando la distancia mínima real mediante proyección geométrica. Cada incidente se pondera por:

- **Categoría** → robo (3×), accidente (2.5×), iluminación (1.5×), otro (1×)
- **Recencia** → últimos 7 días (1.5×), último mes (1.2×), últimos 3 meses (1×), más antiguo (0.6×)
- **Proximidad** → más cerca de la ruta = mayor peso

El resultado clasifica la ruta como ✅ segura, ⚠️ precaución o 🚨 peligrosa.

---

## Inicio rápido

### Requisitos

- Docker y Docker Compose instalados

### 1. Variables de entorno

```bash
cp .env.example .env
# Edita .env con tu SECRET_KEY, JWT_SECRET_KEY y DATABASE_URL
```

### 2. Levantar servicios

```bash
docker compose up --build
```

La app queda disponible en `http://localhost:5173` (frontend) y `http://localhost:5000` (API).

### 3. Desarrollo local del frontend (opcional)

```bash
cd front
cp .env.example .env
npm install
npm run dev
```

---

## API endpoints

| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| POST | `/auth/register` | Registrar usuario | No |
| POST | `/auth/login` | Iniciar sesión | No |
| GET | `/auth/me` | Info del usuario actual | Sí |
| GET | `/incidents/` | Listar incidentes | Sí |
| POST | `/incidents/` | Crear incidente | Sí |
| DELETE | `/incidents/:id` | Eliminar incidente | Sí |
| POST | `/routing/route` | Calcular ruta segura | Sí |

### Ejemplo — calcular ruta

```bash
POST /routing/route
Authorization: Bearer <token>

{
  "origin": [19.4326, -99.1332],
  "destination": [19.4200, -99.1450]
}
```

```json
{
  "coordinates": [[...], ...],
  "distance_km": 2.4,
  "danger_score": 5.7,
  "danger_level": "precaucion"
}
```

---

## Estructura del proyecto

```
Safe_Routes/
├── backend/
│   ├── app/
│   │   ├── models.py              # Modelos User e Incident
│   │   ├── routes/
│   │   │   ├── auth.py            # Registro y login
│   │   │   ├── incidents.py       # CRUD de incidentes
│   │   │   └── routing.py         # Lógica de ruteo seguro
│   │   └── services/
│   │       └── user_service.py
│   ├── config.py
│   └── requirements.txt
├── front/
│   └── src/
│       ├── pages/
│       │   ├── Dashboard.jsx      # Mapa principal
│       │   ├── Login.jsx
│       │   └── Register.jsx
│       ├── components/
│       └── services/
│           └── api.js
├── .env.example
└── docker-compose.yml
```

---
