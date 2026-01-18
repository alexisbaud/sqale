# Flux : [Nom du flux]

## Description

[Description en une phrase du flux]

## Acteurs

- **Utilisateur** : [description du rôle]
- **Système** : [services impliqués]

## Préconditions

- [Condition 1]
- [Condition 2]

## Flux principal

1. L'utilisateur [action]
2. Le frontend [action]
3. Le service [action]
4. La base de données [action]
5. Le service retourne [résultat]
6. Le frontend [mise à jour UI]

## Diagramme de séquence

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant G as Gateway
    participant S as Service
    participant DB as PostgreSQL

    U->>F: Action utilisateur
    F->>G: Request GraphQL
    G->>S: Forward
    S->>DB: Query/Mutation
    DB-->>S: Result
    S-->>G: Response
    G-->>F: Response
    F->>F: Update UI
```

## Cas alternatifs

### [Nom du cas alternatif]

1. [Étape différente]
2. Retourne `ErrorType`
3. Le frontend affiche [message]

## Postconditions

- [État final 1]
- [État final 2]
