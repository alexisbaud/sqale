# Architecture Overview

## Vue d'ensemble

Sqale est structuré en monorepo avec Turborepo, permettant de gérer plusieurs applications et packages partagés dans un seul repository.

```mermaid
graph TB
    subgraph "Apps"
        WEB[apps/web<br/>React Frontend]
    end

    subgraph "Packages partagés"
        TSC[packages/typescript-config]
        ESL[packages/eslint-config]
    end

    subgraph "Services (à venir)"
        API[services/api<br/>GraphQL Gateway]
        AUTH[services/auth<br/>Authentification]
    end

    WEB --> TSC
    WEB --> ESL
    API --> TSC
    API --> ESL
    AUTH --> TSC
    AUTH --> ESL
```

## Principes architecturaux

### 1. Monorepo avec Turborepo

**Pourquoi ?**

- Partage de code facilité entre apps et packages
- Build incrémental intelligent (cache)
- Gestion unifiée des dépendances
- CI/CD simplifié

**Structure :**

```
sqale/
├── apps/           # Applications déployables
├── packages/       # Packages partagés (configs, utils, UI)
└── services/       # Microservices backend
```

### 2. Séparation Frontend / Backend

Le frontend est une SPA React qui communiquera avec le backend via GraphQL.

**Phase actuelle (frontend-only) :**

- Application React standalone
- Pas de persistance serveur
- Export local (JSON, CSS)

**Phase future (avec backend) :**

- GraphQL API avec Apollo Server
- Authentification JWT
- Persistance PostgreSQL
- Sauvegarde et partage de palettes

### 3. Design System avec CVA

Les composants UI utilisent [Class Variance Authority](https://cva.style/docs) pour gérer les variantes de manière type-safe.

```tsx
const buttonVariants = cva("base-classes", {
  variants: {
    variant: { primary: "...", secondary: "..." },
    size: { sm: "...", md: "...", lg: "..." },
  },
});
```

## Stack technique détaillée

### Frontend (`apps/web`)

| Couche        | Technologie    | Rôle                              |
| ------------- | -------------- | --------------------------------- |
| Framework     | React 19       | UI déclarative                    |
| Bundler       | Vite 6         | Dev server rapide, build optimisé |
| Styling       | Tailwind CSS 4 | Utility-first CSS                 |
| Variantes     | CVA            | Gestion type-safe des variantes   |
| State (futur) | Zustand        | État UI local                     |
| Data (futur)  | Apollo Client  | Cache GraphQL                     |

### Packages partagés

| Package                    | Contenu                                |
| -------------------------- | -------------------------------------- |
| `@sqale/typescript-config` | Configs TypeScript (base, react, node) |
| `@sqale/eslint-config`     | Configs ESLint (react, node)           |

### Backend (à venir)

| Service       | Responsabilité                     |
| ------------- | ---------------------------------- |
| `api-gateway` | Point d'entrée GraphQL, agrégation |
| `auth`        | Authentification, sessions         |
| `palettes`    | CRUD palettes, export              |

## Flux de données

### Phase actuelle (frontend-only)

```mermaid
flowchart LR
    UI[Interface utilisateur] --> STATE[État local React]
    STATE --> CALC[Calculs OKLCH]
    CALC --> PREVIEW[Prévisualisation]
    STATE --> EXPORT[Export JSON/CSS]
```

### Phase future (avec backend)

```mermaid
flowchart LR
    UI[Interface utilisateur] --> APOLLO[Apollo Client]
    APOLLO --> GQL[GraphQL API]
    GQL --> DB[(PostgreSQL)]
    APOLLO --> CACHE[Cache local]
```

## Conventions

### Nommage des fichiers

| Type       | Convention           | Exemple            |
| ---------- | -------------------- | ------------------ |
| Composants | kebab-case           | `color-picker.tsx` |
| Hooks      | camelCase avec `use` | `useColorScale.ts` |
| Utils      | kebab-case           | `bezier-utils.ts`  |
| Types      | kebab-case           | `color.types.ts`   |

### Structure d'un composant

```
components/
├── ui/              # Primitives (Button, Input)
├── features/        # Composants métier
│   └── color-scale/ # Feature "échelle de couleurs"
│       ├── curve-editor.tsx
│       ├── color-preview.tsx
│       └── index.ts
└── layouts/         # Layouts de pages
```

## Évolutions prévues

1. **Court terme** : Éditeur de courbes Bézier pour L, C, H
2. **Moyen terme** : Export multi-format (CSS, JSON, Figma tokens)
3. **Long terme** : Backend avec sauvegarde et partage
