# Composants UI

> Documentation du Design System

---

## [ComponentName]

[Description courte du composant]

**Fichier** : `packages/ui/src/[component-name].tsx`

### Props

| Prop       | Type                       | Défaut      | Description    |
| ---------- | -------------------------- | ----------- | -------------- |
| `variant`  | `'primary' \| 'secondary'` | `'primary'` | Style visuel   |
| `size`     | `'sm' \| 'md' \| 'lg'`     | `'md'`      | Taille         |
| `disabled` | `boolean`                  | `false`     | État désactivé |
| `children` | `ReactNode`                | -           | Contenu        |

### Exemples

```tsx
// Usage standard
<ComponentName>Contenu</ComponentName>

// Avec variantes
<ComponentName variant="secondary" size="sm">
  Petit secondaire
</ComponentName>

// État désactivé
<ComponentName disabled>Désactivé</ComponentName>
```

### Notes d'accessibilité

- [Règle d'accessibilité 1]
- [Règle d'accessibilité 2]

---
