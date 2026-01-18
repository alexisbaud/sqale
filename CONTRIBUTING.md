# Contribuer à Sqale

Merci de ton intérêt pour contribuer à Sqale ! Ce document explique comment participer au projet.

## Table des matières

- [Code de conduite](#code-de-conduite)
- [Comment contribuer](#comment-contribuer)
- [Environnement de développement](#environnement-de-développement)
- [Process de contribution](#process-de-contribution)
- [Standards de qualité](#standards-de-qualité)
- [Ressources](#ressources)

## Code de conduite

Ce projet adopte un environnement respectueux et inclusif. Toute contribution doit se faire dans le respect mutuel.

## Comment contribuer

### Reporter un bug

1. Vérifie que le bug n'a pas déjà été reporté dans les [Issues](../../issues)
2. Crée une nouvelle issue avec :
   - Description claire du problème
   - Étapes pour reproduire
   - Comportement attendu vs observé
   - Screenshots si applicable
   - Environnement (OS, navigateur, versions)

### Proposer une fonctionnalité

1. Vérifie que la feature n'a pas déjà été proposée
2. Ouvre une issue "Feature Request" avec :
   - Description de la fonctionnalité
   - Cas d'usage
   - Proposition d'implémentation (optionnel)

### Soumettre du code

1. Fork le repository
2. Crée une branche depuis `main`
3. Développe ta contribution
4. Soumets une Pull Request

## Environnement de développement

### Prérequis

- Node.js 20+
- pnpm 9+
- Git

### Installation

```bash
# Cloner ton fork
git clone https://github.com/<ton-username>/sqale.git
cd sqale

# Installer les dépendances
pnpm install

# Lancer le serveur de dev
pnpm dev
```

Voir [docs/guides/local-setup.md](docs/guides/local-setup.md) pour plus de détails.

## Process de contribution

### 1. Créer une branche

```bash
git checkout -b feature/ma-contribution
```

Conventions de nommage :

- `feature/` — Nouvelle fonctionnalité
- `fix/` — Correction de bug
- `docs/` — Documentation
- `refactor/` — Refactoring

### 2. Développer

- Suis les [conventions de code](docs/guides/coding-conventions.md)
- Écris des tests pour les nouvelles fonctionnalités
- Mets à jour la documentation si nécessaire

### 3. Vérifier la qualité

```bash
# Vérifier les types
pnpm typecheck

# Lancer le linter
pnpm lint

# Formater le code
pnpm format

# Lancer les tests (quand disponibles)
pnpm test
```

### 4. Commiter

Suis les [conventions de commit](docs/guides/git-workflow.md) :

```bash
git commit -m "feat(scope): description courte"
```

Types : `feat`, `fix`, `docs`, `refactor`, `test`, `chore`

### 5. Pousser et créer une PR

```bash
git push -u origin feature/ma-contribution
```

Puis crée une Pull Request sur GitHub avec :

- Description claire des changements
- Référence à l'issue liée (si applicable)
- Screenshots pour les changements UI

## Standards de qualité

### Code

- [ ] TypeScript strict (pas de `any`)
- [ ] Pas de warnings ESLint
- [ ] Code formaté avec Prettier
- [ ] Tests pour les nouvelles fonctionnalités

### Commits

- [ ] Messages de commit conventionnels
- [ ] Commits atomiques (un changement logique par commit)

### Pull Request

- [ ] Branche à jour avec `main`
- [ ] Description complète
- [ ] Tous les checks CI passent

## Ressources

- [Guide de démarrage](docs/guides/getting-started.md)
- [Installation locale](docs/guides/local-setup.md)
- [Conventions de code](docs/guides/coding-conventions.md)
- [Workflow Git](docs/guides/git-workflow.md)
- [Architecture](docs/architecture/overview.md)

## Questions ?

Si tu as des questions, n'hésite pas à :

- Ouvrir une issue avec le label "question"
- Commenter sur une issue/PR existante

Merci de contribuer à Sqale !
