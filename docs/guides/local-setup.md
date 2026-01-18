# Installation de l'environnement local

Ce guide détaille l'installation complète de l'environnement de développement pour Sqale.

## Prérequis

### Node.js 20+

Vérifie ta version :

```bash
node --version  # Doit afficher v20.x.x ou supérieur
```

Installation recommandée via [nvm](https://github.com/nvm-sh/nvm) :

```bash
nvm install 20
nvm use 20
```

### pnpm 9+

pnpm est le gestionnaire de packages utilisé pour le monorepo.

```bash
# Via corepack (recommandé, inclus avec Node.js)
corepack enable pnpm

# Ou via npm
npm install -g pnpm

# Vérifier l'installation
pnpm --version  # Doit afficher 9.x.x
```

### Git

```bash
git --version  # Doit être installé

# Configurer ton identité (si pas déjà fait)
git config --global user.name "Ton Nom"
git config --global user.email "ton@email.com"
```

## Installation du projet

### 1. Cloner le repository

```bash
git clone <url-du-repo>
cd sqale
```

### 2. Installer les dépendances

```bash
pnpm install
```

Cette commande :

- Installe toutes les dépendances du monorepo
- Configure Husky pour les git hooks
- Link les packages internes (`@sqale/*`)

### 3. Vérifier l'installation

```bash
# Vérifier que TypeScript compile
pnpm typecheck

# Vérifier que le linter fonctionne
pnpm lint

# Lancer le serveur de dev
pnpm dev
```

L'application devrait être accessible sur [http://localhost:3000](http://localhost:3000).

## Structure des dossiers

Après installation, tu devrais avoir :

```
sqale/
├── node_modules/           # Dépendances (gitignored)
├── apps/
│   └── web/
│       └── node_modules/   # Dépendances de l'app web
├── packages/
│   ├── eslint-config/
│   └── typescript-config/
└── pnpm-lock.yaml          # Lockfile des dépendances
```

## Éditeur recommandé

### VS Code

Extensions recommandées :

- **ESLint** — Linting en temps réel
- **Prettier** — Formatage automatique
- **Tailwind CSS IntelliSense** — Autocomplétion Tailwind
- **TypeScript Vue Plugin (Volar)** — Support TypeScript amélioré

Settings recommandés (`.vscode/settings.json`) :

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  }
}
```

## Dépannage

### `pnpm: command not found`

```bash
corepack enable pnpm
# ou
npm install -g pnpm
```

### Erreurs de types après `pnpm install`

```bash
# Nettoyer et réinstaller
pnpm clean
pnpm install
```

### Le serveur de dev ne démarre pas

Vérifie que le port 3000 n'est pas déjà utilisé :

```bash
lsof -i :3000
```

### Problèmes de cache Turbo

```bash
rm -rf .turbo apps/*/.turbo
pnpm typecheck
```
