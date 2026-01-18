# Workflow Git

Ce document décrit le workflow Git et les conventions de commit pour le projet Sqale.

## Branches

### Structure des branches

| Branche      | Description                             | Protection             |
| ------------ | --------------------------------------- | ---------------------- |
| `main`       | Production, toujours déployable         | Protégée, merge via PR |
| `develop`    | Intégration des features (optionnel)    | Protégée               |
| `feature/*`  | Nouvelles fonctionnalités               | —                      |
| `fix/*`      | Corrections de bugs                     | —                      |
| `refactor/*` | Refactoring sans changement fonctionnel | —                      |
| `docs/*`     | Documentation uniquement                | —                      |

### Nommage des branches

```bash
# Format
<type>/<description-courte>

# Exemples
feature/curve-editor
feature/export-css
fix/color-interpolation
refactor/bezier-utils
docs/api-reference
```

### Cycle de vie

```mermaid
gitGraph
    commit id: "initial"
    branch feature/curve-editor
    commit id: "feat: add curve canvas"
    commit id: "feat: add point dragging"
    checkout main
    merge feature/curve-editor id: "merge PR #1"
    branch fix/color-clamp
    commit id: "fix: clamp chroma values"
    checkout main
    merge fix/color-clamp id: "merge PR #2"
```

## Commits

### Format des messages

```
<type>(<scope>): <description>

[corps optionnel]

[footer optionnel]
```

### Types de commit

| Type       | Description                             | Exemple                                         |
| ---------- | --------------------------------------- | ----------------------------------------------- |
| `feat`     | Nouvelle fonctionnalité                 | `feat(editor): add bezier curve controls`       |
| `fix`      | Correction de bug                       | `fix(color): handle out-of-gamut values`        |
| `refactor` | Refactoring sans changement fonctionnel | `refactor(utils): simplify interpolation logic` |
| `style`    | Formatage, pas de changement de code    | `style: format with prettier`                   |
| `docs`     | Documentation uniquement                | `docs: add API reference`                       |
| `test`     | Ajout ou modification de tests          | `test(color): add oklch parsing tests`          |
| `chore`    | Maintenance, config, dépendances        | `chore: update dependencies`                    |
| `perf`     | Amélioration de performance             | `perf(render): memoize color calculations`      |

### Scope (optionnel)

Le scope indique la partie du code affectée :

- `editor` — Éditeur de courbes
- `color` — Utilitaires couleur
- `ui` — Composants UI
- `export` — Fonctionnalités d'export
- `api` — Backend API (futur)

### Exemples de messages

```bash
# ✅ Bons messages
feat(editor): add drag-and-drop for control points
fix(color): prevent negative chroma values
refactor(ui): extract button variants to CVA
docs: update installation guide
chore: upgrade vite to v6.1

# ❌ Mauvais messages
update code                    # Trop vague
fix stuff                      # Non descriptif
WIP                           # Ne pas commiter du WIP
feat: Add new feature         # Pas de majuscule après le type
```

### Règles

1. **Impératif présent** : "add" pas "added" ou "adds"
2. **Pas de majuscule** après le type
3. **Pas de point** à la fin de la description
4. **Longueur** : max 72 caractères pour la première ligne
5. **Corps** : expliquer le "pourquoi" si nécessaire

## Pull Requests

### Création d'une PR

1. **Créer la branche**

   ```bash
   git checkout -b feature/ma-feature
   ```

2. **Développer et commiter**

   ```bash
   git add .
   git commit -m "feat(scope): description"
   ```

3. **Pousser la branche**

   ```bash
   git push -u origin feature/ma-feature
   ```

4. **Créer la PR** via GitHub

### Template de PR

```markdown
## Description

[Décris ce que fait cette PR]

## Type de changement

- [ ] Nouvelle fonctionnalité (feat)
- [ ] Correction de bug (fix)
- [ ] Refactoring (refactor)
- [ ] Documentation (docs)
- [ ] Autre

## Checklist

- [ ] Le code suit les conventions du projet
- [ ] Les tests passent (`pnpm test`)
- [ ] TypeScript compile (`pnpm typecheck`)
- [ ] Le linter passe (`pnpm lint`)

## Screenshots (si applicable)

[Captures d'écran des changements UI]
```

### Revue de code

- Au moins 1 approval requis pour merger
- Tous les checks CI doivent passer
- Résoudre tous les commentaires avant merge

## Hooks Git

### Pre-commit (via Husky)

À chaque commit, le hook `pre-commit` exécute automatiquement :

1. **lint-staged** sur les fichiers modifiés
   - ESLint avec auto-fix sur `.ts/.tsx`
   - Prettier sur tous les fichiers

Si le hook échoue, le commit est annulé. Corriger les erreurs et recommiter.

### Bypass (à éviter)

```bash
# Contourner les hooks (SEULEMENT si nécessaire)
git commit --no-verify -m "message"
```

## Commandes utiles

```bash
# Voir l'historique compact
git log --oneline -20

# Voir les branches
git branch -a

# Supprimer une branche locale après merge
git branch -d feature/ma-feature

# Mettre à jour depuis main
git checkout main
git pull
git checkout feature/ma-feature
git rebase main

# Annuler le dernier commit (garder les changements)
git reset --soft HEAD~1

# Modifier le dernier commit
git commit --amend

# Stash temporaire
git stash
git stash pop
```

## Résolution de conflits

1. **Identifier les conflits**

   ```bash
   git status
   ```

2. **Ouvrir les fichiers en conflit** et résoudre manuellement

3. **Marquer comme résolu**

   ```bash
   git add <fichier-resolu>
   ```

4. **Continuer le rebase/merge**
   ```bash
   git rebase --continue
   # ou
   git merge --continue
   ```
