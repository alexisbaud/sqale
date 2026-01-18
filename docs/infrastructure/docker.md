# Infrastructure Docker

> Configuration Docker pour le développement et la production

## Structure des fichiers

```
infrastructure/
├── docker/
│   ├── docker-compose.yml          # Base commune
│   ├── docker-compose.dev.yml      # Overrides développement
│   ├── docker-compose.prod.yml     # Overrides production
│   └── services/
│       ├── auth.Dockerfile
│       ├── users.Dockerfile
│       └── gateway.Dockerfile
├── database/
│   ├── init.sql                    # Script init databases
│   └── backup.sh                   # Script de backup
└── scripts/
    ├── deploy.sh                   # Script de déploiement
    └── restore-db.sh               # Restauration backup
```

---

## Docker Compose — Configuration de base

```yaml
# infrastructure/docker/docker-compose.yml

services:
  # ─────────────────────────────────────────────────────────
  # DATABASES
  # ─────────────────────────────────────────────────────────
  postgres:
    image: postgres:16-alpine
    container_name: postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_ADMIN_USER}
      POSTGRES_PASSWORD: ${POSTGRES_ADMIN_PASSWORD}
      POSTGRES_DB: postgres
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./database/init.sql:/docker-entrypoint-initdb.d/init.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_ADMIN_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - backend

  redis:
    image: redis:7-alpine
    container_name: redis
    restart: unless-stopped
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - backend

  # ─────────────────────────────────────────────────────────
  # SERVICES
  # ─────────────────────────────────────────────────────────
  gateway:
    build:
      context: ../../
      dockerfile: infrastructure/docker/services/gateway.Dockerfile
    container_name: gateway
    restart: unless-stopped
    environment:
      - NODE_ENV=${NODE_ENV}
      - PORT=4000
    depends_on:
      auth:
        condition: service_healthy
      users:
        condition: service_healthy
    networks:
      - backend
      - frontend

  auth:
    build:
      context: ../../
      dockerfile: infrastructure/docker/services/auth.Dockerfile
    container_name: auth-service
    restart: unless-stopped
    environment:
      - NODE_ENV=${NODE_ENV}
      - DATABASE_URL=postgresql://auth_service:${AUTH_DB_PASSWORD}@postgres:5432/auth_db
      - REDIS_URL=redis://redis:6379
      - JWT_SECRET=${JWT_SECRET}
      - JWT_REFRESH_SECRET=${JWT_REFRESH_SECRET}
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:4001/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    networks:
      - backend

  users:
    build:
      context: ../../
      dockerfile: infrastructure/docker/services/users.Dockerfile
    container_name: users-service
    restart: unless-stopped
    environment:
      - NODE_ENV=${NODE_ENV}
      - DATABASE_URL=postgresql://users_service:${USERS_DB_PASSWORD}@postgres:5432/users_db
      - REDIS_URL=redis://redis:6379
    depends_on:
      postgres:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:4002/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    networks:
      - backend

networks:
  backend:
    driver: bridge
  frontend:
    driver: bridge

volumes:
  postgres_data:
  redis_data:
```

---

## Docker Compose — Override développement

```yaml
# infrastructure/docker/docker-compose.dev.yml

services:
  postgres:
    ports:
      - "5432:5432" # Exposé pour outils locaux (pgAdmin, DBeaver)

  redis:
    ports:
      - "6379:6379"

  pgadmin:
    image: dpage/pgadmin4:latest
    container_name: pgadmin
    environment:
      PGADMIN_DEFAULT_EMAIL: ${PGADMIN_EMAIL}
      PGADMIN_DEFAULT_PASSWORD: ${PGADMIN_PASSWORD}
    ports:
      - "5050:80"
    depends_on:
      - postgres
    networks:
      - backend

  # En dev, les services utilisent le code local avec hot-reload
  auth:
    build:
      target: development
    volumes:
      - ../../services/auth:/app
      - /app/node_modules
    command: pnpm dev

  users:
    build:
      target: development
    volumes:
      - ../../services/users:/app
      - /app/node_modules
    command: pnpm dev
```

---

## Docker Compose — Override production

```yaml
# infrastructure/docker/docker-compose.prod.yml

services:
  postgres:
    # PAS de ports exposés — accès uniquement via réseau Docker
    expose:
      - "5432"

  redis:
    expose:
      - "6379"

  gateway:
    # Seul point d'entrée exposé
    ports:
      - "4000:4000"
    environment:
      - NODE_ENV=production

  auth:
    build:
      target: production
    environment:
      - NODE_ENV=production

  users:
    build:
      target: production
    environment:
      - NODE_ENV=production
```

---

## Dockerfile multi-stage

```dockerfile
# infrastructure/docker/services/auth.Dockerfile

# ══════════════════════════════════════════════════════════
# BASE
# ══════════════════════════════════════════════════════════
FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

# ══════════════════════════════════════════════════════════
# DEPENDENCIES
# ══════════════════════════════════════════════════════════
FROM base AS dependencies
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY services/auth/package.json ./services/auth/
COPY packages/ ./packages/
RUN pnpm install --frozen-lockfile

# ══════════════════════════════════════════════════════════
# DEVELOPMENT
# ══════════════════════════════════════════════════════════
FROM dependencies AS development
COPY services/auth/ ./services/auth/
WORKDIR /app/services/auth
CMD ["pnpm", "dev"]

# ══════════════════════════════════════════════════════════
# BUILD
# ══════════════════════════════════════════════════════════
FROM dependencies AS build
COPY services/auth/ ./services/auth/
WORKDIR /app/services/auth
RUN pnpm prisma generate
RUN pnpm build

# ══════════════════════════════════════════════════════════
# PRODUCTION
# ══════════════════════════════════════════════════════════
FROM node:20-alpine AS production
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

# Copier uniquement le nécessaire
COPY --from=build /app/services/auth/dist ./dist
COPY --from=build /app/services/auth/package.json ./
COPY --from=build /app/services/auth/prisma ./prisma
COPY --from=build /app/node_modules ./node_modules

# User non-root pour la sécurité
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
USER nodejs

EXPOSE 4001
CMD ["node", "dist/index.js"]
```

---

## Scripts d'initialisation Database

```sql
-- infrastructure/database/init.sql

-- Création des databases par service
CREATE DATABASE auth_db;
CREATE DATABASE users_db;
CREATE DATABASE notifications_db;
CREATE DATABASE core_db;

-- Création des users avec privilèges limités
CREATE USER auth_service WITH ENCRYPTED PASSWORD '${AUTH_DB_PASSWORD}';
GRANT ALL PRIVILEGES ON DATABASE auth_db TO auth_service;

CREATE USER users_service WITH ENCRYPTED PASSWORD '${USERS_DB_PASSWORD}';
GRANT ALL PRIVILEGES ON DATABASE users_db TO users_service;

CREATE USER notifications_service WITH ENCRYPTED PASSWORD '${NOTIFICATIONS_DB_PASSWORD}';
GRANT ALL PRIVILEGES ON DATABASE notifications_db TO notifications_service;

CREATE USER core_service WITH ENCRYPTED PASSWORD '${CORE_DB_PASSWORD}';
GRANT ALL PRIVILEGES ON DATABASE core_db TO core_service;
```

---

## Script de backup

```bash
#!/bin/bash
# infrastructure/database/backup.sh
set -e

BACKUP_DIR="/backups/postgres"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=7

mkdir -p $BACKUP_DIR

for DB in auth_db users_db notifications_db core_db; do
  echo "Backup de $DB..."
  docker exec postgres pg_dump -U admin $DB | gzip > "$BACKUP_DIR/${DB}_${DATE}.sql.gz"
done

# Supprimer les vieux backups
find $BACKUP_DIR -name "*.sql.gz" -mtime +$RETENTION_DAYS -delete

echo "Backup terminé : $DATE"
```

**Cron pour backup quotidien :**

```bash
crontab -e
# Ajouter :
0 3 * * * /home/deploy/app/infrastructure/database/backup.sh >> /var/log/backup.log 2>&1
```

---

## Script de déploiement

```bash
#!/bin/bash
# infrastructure/scripts/deploy.sh
set -e

echo "═══════════════════════════════════════════════════"
echo "Déploiement en production"
echo "═══════════════════════════════════════════════════"

cd /home/deploy/app

# 1. Pull des dernières modifications
echo "→ Git pull..."
git pull origin main

# 2. Build des images
echo "→ Build des images Docker..."
docker compose -f infrastructure/docker/docker-compose.yml \
               -f infrastructure/docker/docker-compose.prod.yml \
               build

# 3. Appliquer les migrations
echo "→ Migrations Prisma..."
docker compose exec -T auth pnpm prisma migrate deploy
docker compose exec -T users pnpm prisma migrate deploy

# 4. Redémarrer les services (zero-downtime)
echo "→ Redémarrage des services..."
docker compose -f infrastructure/docker/docker-compose.yml \
               -f infrastructure/docker/docker-compose.prod.yml \
               up -d --no-deps --build auth users gateway

# 5. Vérifier la santé
echo "→ Vérification santé..."
sleep 10
curl -f http://localhost:4000/health || exit 1

echo "═══════════════════════════════════════════════════"
echo "Déploiement terminé avec succès ✓"
echo "═══════════════════════════════════════════════════"
```

---

## Commandes utiles

```bash
# ═══════════════════════════════════════════════════
# DÉVELOPPEMENT LOCAL
# ═══════════════════════════════════════════════════

# Démarrer l'environnement complet
docker compose -f infrastructure/docker/docker-compose.yml \
               -f infrastructure/docker/docker-compose.dev.yml up -d

# Arrêter
docker compose down

# Logs d'un service
docker compose logs -f auth

# ═══════════════════════════════════════════════════
# BASE DE DONNÉES
# ═══════════════════════════════════════════════════

# Accéder à PostgreSQL
docker exec -it postgres psql -U admin

# Lister les databases
docker exec -it postgres psql -U admin -c "\l"

# ═══════════════════════════════════════════════════
# PRODUCTION
# ═══════════════════════════════════════════════════

# Build images production
docker compose -f infrastructure/docker/docker-compose.yml \
               -f infrastructure/docker/docker-compose.prod.yml build

# Redémarrer un service sans downtime
docker compose up -d --no-deps --build auth

# Vérifier l'état
docker compose ps
curl http://localhost:4000/health
```

---

## Health checks obligatoires

Chaque service DOIT exposer un endpoint `/health` :

```typescript
app.get("/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await redis.ping();

    res.status(200).json({
      status: "healthy",
      service: "auth-service",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: "unhealthy",
      error: error.message,
    });
  }
});
```
