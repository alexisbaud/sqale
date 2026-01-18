# ADR-002 : Utilisation de l'espace colorimétrique OKLCH

**Date** : 2025-01-18
**Statut** : Accepté

## Contexte

Sqale est un générateur d'échelles de couleurs. Le choix de l'espace colorimétrique est fondamental car il détermine :

- La qualité perceptuelle des palettes générées
- La prédictibilité des modifications (luminosité, saturation, teinte)
- La compatibilité avec les navigateurs modernes

## Décision

Utiliser **OKLCH** comme espace colorimétrique principal pour la génération et la manipulation des couleurs.

## Options considérées

### Option A : RGB / Hex

- ✅ Universellement supporté
- ✅ Familier pour tous les développeurs
- ❌ Non perceptuellement uniforme
- ❌ Modifications de luminosité imprévisibles
- ❌ Interpolation produisant des couleurs "boueuses"

### Option B : HSL

- ✅ Intuitif (teinte, saturation, luminosité)
- ✅ Supporté nativement en CSS
- ❌ Non perceptuellement uniforme
- ❌ Luminosité perçue varie selon la teinte (jaune vs bleu)
- ❌ Saturation inconsistante

### Option C : LAB / LCH

- ✅ Perceptuellement uniforme
- ✅ Basé sur la perception humaine
- ❌ Gamut non limité (couleurs hors sRGB possibles)
- ❌ Support CSS limité

### Option D : OKLCH

- ✅ Perceptuellement uniforme (amélioration de LCH)
- ✅ Luminosité consistante quelle que soit la teinte
- ✅ Support CSS natif (`oklch()`)
- ✅ Gamut mapping prévisible
- ✅ Idéal pour les Design Systems
- ❌ Moins familier pour les développeurs
- ❌ Nécessite conversion pour certains outils

## Justification

**OKLCH** a été choisi car :

1. **Uniformité perceptuelle** : Un changement de L (luminosité) produit le même effet visuel quelle que soit la couleur, contrairement à HSL où le jaune paraît plus lumineux que le bleu à même valeur L.

2. **Interpolation propre** : Les dégradés et transitions entre couleurs restent harmonieux sans passer par des teintes "boueuses".

3. **Support CSS natif** : Tailwind CSS 4 et les navigateurs modernes supportent `oklch()` nativement.

4. **Adapté aux Design Systems** : La génération d'échelles de couleurs (50, 100, 200... 900) est plus prévisible et harmonieuse.

5. **Courbes de Bézier significatives** : Manipuler L, C, H indépendamment via des courbes a du sens perceptuellement.

## Conséquences

### Positives

- Palettes générées visuellement cohérentes
- Contrôle précis et prévisible de la luminosité (accessibilité)
- Compatibilité native avec Tailwind CSS 4
- Les courbes de Bézier sur L, C, H produisent des résultats intuitifs

### Négatives

- Courbe d'apprentissage pour les utilisateurs habitués à RGB/HSL
- Certaines couleurs OKLCH peuvent être hors gamut sRGB
- Conversion nécessaire pour exporter en formats legacy (Hex, RGB)

### Risques

- **Couleurs hors gamut** : Mitigation via gamut mapping automatique vers sRGB lors de l'export
- **Confusion utilisateur** : Mitigation via documentation et prévisualisation en temps réel

## Références

- [OKLCH Color Picker](https://oklch.com/)
- [OKLCH in CSS](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch)
- [A perceptual color space for image processing (Björn Ottosson)](https://bottosson.github.io/posts/oklab/)
- [Why OKLCH is the future of color in CSS](https://evilmartians.com/chronicles/oklch-in-css-why-quit-rgb-hsl)
