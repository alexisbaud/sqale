# Guide de démarrage

Bienvenue sur Sqale ! Ce guide te permettra de comprendre le projet et de commencer à contribuer rapidement.

## Qu'est-ce que Sqale ?

Sqale est un générateur d'échelles de couleurs basé sur l'espace colorimétrique OKLCH. Il permet de créer des palettes de couleurs harmonieuses en utilisant des courbes de Bézier pour contrôler la luminosité (L), la chrominance (C) et la teinte (H).

### Pourquoi OKLCH ?

OKLCH est un espace colorimétrique perceptuellement uniforme, ce qui signifie que :

- Les changements de valeurs correspondent à des changements visuels cohérents
- Les couleurs générées sont plus harmonieuses que celles créées en RGB ou HSL
- Il est idéal pour créer des Design Systems accessibles

## Structure du projet

```
sqale/
├── apps/
│   └── web/                 # Application frontend React
├── packages/
│   ├── eslint-config/       # Configuration ESLint partagée
│   └── typescript-config/   # Configuration TypeScript partagée
├── services/                # Microservices backend (à venir)
└── docs/                    # Documentation
```

## Stack technique

| Catégorie | Technologies                 |
| --------- | ---------------------------- |
| Frontend  | React 19, Vite 6, TypeScript |
| Styling   | Tailwind CSS 4, CVA          |
| Monorepo  | Turborepo, pnpm              |
| Qualité   | ESLint 9, Prettier, Husky    |

## Premiers pas

1. **Installation** : Voir [local-setup.md](./local-setup.md)
2. **Architecture** : Voir [architecture/overview.md](../architecture/overview.md)
3. **Frontend** : Voir [frontend/web/README.md](../frontend/web/README.md)

## Commandes utiles

```bash
pnpm dev        # Lance le serveur de développement
pnpm build      # Build de production
pnpm typecheck  # Vérifie les types TypeScript
pnpm lint       # Lance ESLint
pnpm format     # Formate le code avec Prettier
```

## Ressources

- [OKLCH Color Space](https://oklch.com/) — Playground interactif
- [Tailwind CSS v4](https://tailwindcss.com/docs) — Documentation officielle
- [CVA](https://cva.style/docs) — Class Variance Authority
