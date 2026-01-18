# Service [Nom]

## Responsabilité

[Une phrase décrivant la responsabilité unique de ce service]

## Dépendances

- **Base de données** : PostgreSQL (`[name]_db`)
- **Services appelés** : [liste ou "Aucun"]
- **Services consommateurs** : [liste]

## Variables d'environnement

| Variable       | Description          | Exemple              |
| -------------- | -------------------- | -------------------- |
| `DATABASE_URL` | Connexion PostgreSQL | `postgresql://...`   |
| `REDIS_URL`    | Connexion Redis      | `redis://redis:6379` |
| `JWT_SECRET`   | Clé de signature JWT | -                    |

## Lancer en local

```bash
pnpm --filter @project/[name]-service dev
```

## Endpoints principaux

Voir [api.md](./api.md) pour la documentation complète.

| Type     | Nom               | Description        |
| -------- | ----------------- | ------------------ |
| Query    | `example`         | Description courte |
| Mutation | `exampleMutation` | Description courte |

## Flux métier

- [Nom du flux](./flows/example.md)
