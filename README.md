# Sqale

Générateur d'échelles de couleurs OKLCH avec courbes de Bézier.

## Prérequis

- Node.js 20+
- pnpm 9+

## Installation

```bash
# Installer pnpm si nécessaire
corepack enable pnpm

# Installer les dépendances
pnpm install
```

## Développement

```bash
# Lancer le serveur de dev
pnpm dev

# Vérifier les types
pnpm typecheck

# Linter le code
pnpm lint

# Formater le code
pnpm format
```

## Structure du projet

```
sqale/
├── apps/
│   └── web/           # Application React (Vite)
├── packages/
│   ├── eslint-config/       # Config ESLint partagée
│   └── typescript-config/   # Config TypeScript partagée
├── services/          # Microservices backend (à venir)
└── docs/              # Documentation
```

## Stack technique

- **Frontend** : React 19, Vite 6, Tailwind CSS 4
- **Styling** : CVA (Class Variance Authority)
- **Monorepo** : Turborepo, pnpm workspaces
- **Qualité** : ESLint, Prettier, Husky

## Licence

MIT
