# API — Service [Nom]

## Queries

### `queryName`

[Description courte]

**Authentification requise** : ✅ Oui / ❌ Non

**Arguments** :

| Argument | Type      | Requis | Description |
| -------- | --------- | ------ | ----------- |
| `arg1`   | `String!` | ✅     | Description |
| `arg2`   | `Int`     | ❌     | Description |

**Retour** : `TypeName`

**Exemple** :

```graphql
query {
  queryName(arg1: "value") {
    id
    field
  }
}
```

---

## Mutations

### `mutationName`

[Description courte]

**Authentification requise** : ✅ Oui / ❌ Non

**Arguments** :

| Argument | Type         | Requis | Description         |
| -------- | ------------ | ------ | ------------------- |
| `input`  | `InputType!` | ✅     | Données de création |

**Retour** : `ResultUnion` (union : `SuccessType | ErrorType`)

**Exemple** :

```graphql
mutation {
  mutationName(input: { field: "value" }) {
    ... on SuccessType {
      id
      field
    }
    ... on ErrorType {
      message
      code
    }
  }
}
```

**Erreurs possibles** :

| Type              | Description           |
| ----------------- | --------------------- |
| `ValidationError` | Input invalide        |
| `NotFoundError`   | Ressource non trouvée |
