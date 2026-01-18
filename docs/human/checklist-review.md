# Checklist de Review

Avant de valider du code généré, vérifie :

## Code Général

- [ ] Types explicites, pas de `any`
- [ ] Erreurs gérées (try/catch, error boundaries)
- [ ] Inputs validés avec Zod
- [ ] Pas de secrets hardcodés
- [ ] Logs structurés (pas de console.log)
- [ ] Tests pour la logique métier critique

## Architecture

- [ ] Séparation Resolver → Service → Repository respectée
- [ ] Pas d'import entre services (isolation)
- [ ] Pas de données serveur dupliquées dans Zustand
- [ ] Communication inter-services via GraphQL/événements uniquement

## Base de Données

- [ ] Schéma Prisma avec `@@map` pour les tables (snake_case)
- [ ] Index sur les colonnes fréquemment recherchées
- [ ] Relations et cascades explicites
- [ ] Pas d'exposition de champs sensibles (passwordHash)
- [ ] Migration nommée de façon descriptive

## Infrastructure & Sécurité

- [ ] Variables d'environnement pour tous les secrets
- [ ] Health check endpoint implémenté
- [ ] Dockerfile multi-stage (dev/prod)
- [ ] Ports sensibles non exposés publiquement
- [ ] DATABASE_URL spécifique au service (pas de DB partagée)

## Performance

- [ ] Pas de requêtes N+1 (utiliser `include` ou DataLoader)
- [ ] Mémoisation React si nécessaire
- [ ] Pagination pour les listes

## Documentation

- [ ] README du service mis à jour si nouveau service
- [ ] api.md mis à jour si nouveau resolver/mutation
- [ ] data-model.md mis à jour si changement de schéma
- [ ] ADR créé si décision d'architecture importante
