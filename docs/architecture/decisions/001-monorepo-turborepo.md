# ADR-001 : Utilisation d'un monorepo avec Turborepo

**Date** : 2025-01-18
**Statut** : Accepté

## Contexte

Le projet Sqale nécessite plusieurs composants :

- Une application web frontend (React)
- Un backend avec plusieurs microservices (à venir)
- Des packages partagés (configs, utils, UI)

Nous devons décider comment organiser le code source : plusieurs repositories séparés (polyrepo) ou un repository unique (monorepo).

## Décision

Utiliser un **monorepo** géré par **Turborepo** avec **pnpm workspaces** pour la gestion des dépendances.

## Options considérées

### Option A : Polyrepo (repositories séparés)

- ✅ Isolation complète entre projets
- ✅ CI/CD indépendants
- ✅ Permissions granulaires par repo
- ❌ Partage de code difficile (packages npm à publier)
- ❌ Synchronisation des versions complexe
- ❌ Changements cross-repo nécessitent plusieurs PRs

### Option B : Monorepo avec Nx

- ✅ Tooling mature et complet
- ✅ Cache distribué intégré
- ✅ Générateurs de code puissants
- ❌ Courbe d'apprentissage importante
- ❌ Configuration complexe
- ❌ Overhead pour un projet de taille moyenne

### Option C : Monorepo avec Turborepo

- ✅ Configuration minimale
- ✅ Cache intelligent des builds
- ✅ Intégration native avec pnpm
- ✅ Facile à comprendre et maintenir
- ❌ Moins de fonctionnalités que Nx
- ❌ Pas de générateurs intégrés

### Option D : Monorepo avec pnpm workspaces seul

- ✅ Aucune dépendance supplémentaire
- ✅ Simple à configurer
- ❌ Pas de cache de build
- ❌ Pas d'orchestration intelligente des tâches
- ❌ Builds lents à mesure que le projet grandit

## Justification

**Turborepo** a été choisi car :

1. **Simplicité** : Configuration minimale (`turbo.json`), idéal pour démarrer rapidement
2. **Performance** : Cache local intelligent qui accélère significativement les builds répétés
3. **Évolutivité** : Peut scaler avec le projet sans changement majeur de tooling
4. **Compatibilité** : S'intègre parfaitement avec pnpm workspaces
5. **Courbe d'apprentissage** : Facile à comprendre pour tout développeur rejoignant le projet

Pour un projet de taille moyenne comme Sqale, Turborepo offre le meilleur équilibre entre fonctionnalités et simplicité.

## Conséquences

### Positives

- Partage de code facilité entre apps et packages via les workspaces
- Une seule PR pour les changements cross-packages
- Configs (TypeScript, ESLint) centralisées et réutilisables
- Cache des builds réduisant le temps de CI

### Négatives

- Tous les développeurs doivent comprendre la structure monorepo
- Le repository peut devenir volumineux avec le temps
- Clone initial plus long qu'un polyrepo spécifique

### Risques

- **Conflits fréquents sur pnpm-lock.yaml** : Mitigation en rebasant régulièrement et en communiquant sur les changements de dépendances
- **Builds longs si le cache est invalidé** : Mitigation via le cache remote Turborepo (Vercel) si nécessaire

## Références

- [Turborepo Documentation](https://turbo.build/repo/docs)
- [pnpm Workspaces](https://pnpm.io/workspaces)
- [Monorepo vs Polyrepo](https://monorepo.tools/)
