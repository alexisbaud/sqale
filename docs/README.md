# Documentation Sqale

## Structure

```
docs/
├── architecture/      # Décisions d'architecture (ADR)
├── frontend/          # Documentation frontend (web, mobile)
├── services/          # Documentation des microservices
├── infrastructure/    # Docker, déploiement, sécurité
├── guides/            # Guides de démarrage et conventions
└── templates/         # Templates de documentation
```

## Liens rapides

### Guides

- [Guide de démarrage](./guides/getting-started.md)
- [Installation locale](./guides/local-setup.md)
- [Conventions de code](./guides/coding-conventions.md)
- [Workflow Git](./guides/git-workflow.md)

### Architecture

- [Vue d'ensemble](./architecture/overview.md)
- [ADR-001 : Monorepo Turborepo](./architecture/decisions/001-monorepo-turborepo.md)
- [ADR-002 : Espace colorimétrique OKLCH](./architecture/decisions/002-oklch-color-space.md)

### Frontend

- [Application web](./frontend/web/README.md)
- [Design System (composants)](./frontend/shared/components.md)

### Infrastructure

- [Configuration Docker](./infrastructure/docker.md)

### Ressources

- [Templates de documentation](./templates/)

## Conventions

- **Langue** : Français (termes techniques en anglais)
- **Format** : Markdown avec Mermaid pour les diagrammes
- **Nommage** : kebab-case pour les fichiers
