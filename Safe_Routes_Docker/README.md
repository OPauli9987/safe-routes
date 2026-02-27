# Safe Routes 🗺️

Plataforma para reportar y visualizar incidentes de seguridad en el mapa.

## Tecnologías

- **Backend:** Flask + PostgreSQL + JWT
- **Frontend:** React + Vite + Leaflet
- **Infraestructura:** Docker + Docker Compose

## Inicio rápido

### 1. Configura las variables de entorno

```bash
cp .env.example .env
# Edita .env con tus valores reales
```

### 2. Levanta los servicios

```bash
docker compose up --build
```

### 3. Frontend (desarrollo local)

```bash
cd front
cp .env.example .env
npm install
npm run dev
```

## Endpoints del API

| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| POST | /auth/register | Crear usuario | No |
| POST | /auth/login | Iniciar sesión | No |
| GET | /auth/me | Info del usuario | Sí |
| GET | /incidents/ | Listar incidentes | Sí |
| POST | /incidents/ | Crear incidente | Sí |
| DELETE | /incidents/:id | Eliminar incidente | Sí |

## Estructura del proyecto

```
Safe_Routes/
├── backend/
│   ├── app/
│   │   ├── models.py          # User + Incident
│   │   ├── routes/
│   │   │   ├── auth.py
│   │   │   └── incidents.py
│   │   └── services/
│   │       └── user_service.py
│   ├── config.py
│   └── requirements.txt
├── front/
│   └── src/
│       ├── pages/
│       ├── components/
│       └── services/
├── .env.example
└── docker-compose.yml
```
