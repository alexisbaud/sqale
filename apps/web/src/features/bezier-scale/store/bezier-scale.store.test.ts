import { useBezierScaleStore } from "./bezier-scale.store";
import { DEFAULT_COLOR_DEFINITIONS, MAX_COLORS, MIN_COLORS } from "../constants";

// Reset le store avant chaque test
beforeEach(() => {
  useBezierScaleStore.getState().reset();
});

// =============================================================================
// Tests: État initial
// =============================================================================

describe("État initial", () => {
  it("a les courbes par défaut", () => {
    const { curves } = useBezierScaleStore.getState();

    expect(curves.L.controlPoints).toHaveLength(2);
    expect(curves.C.controlPoints).toHaveLength(2);
    expect(curves.H.controlPoints).toHaveLength(2);
  });

  it("a les couleurs par défaut", () => {
    const { colorDefinitions } = useBezierScaleStore.getState();

    expect(colorDefinitions).toHaveLength(DEFAULT_COLOR_DEFINITIONS.length);
  });

  it("a la couleur de référence par défaut (blanc)", () => {
    const { referenceColor } = useBezierScaleStore.getState();

    expect(referenceColor).toBe("#FFFFFF");
  });

  it("n'a pas de point sélectionné", () => {
    const { selectedPointIndex } = useBezierScaleStore.getState();

    expect(selectedPointIndex).toBeNull();
  });
});

// =============================================================================
// Tests: setControlPointY
// =============================================================================

describe("setControlPointY", () => {
  it("modifie la position Y d'un point de contrôle", () => {
    const { setControlPointY, curves } = useBezierScaleStore.getState();
    const initialY = curves.L.controlPoints[0]?.position.y ?? 0;

    setControlPointY("L", 0, 50);

    const { curves: updatedCurves } = useBezierScaleStore.getState();
    expect(updatedCurves.L.controlPoints[0]?.position.y).toBe(50);
    expect(updatedCurves.L.controlPoints[0]?.position.y).not.toBe(initialY);
  });

  it("clamp la valeur aux limites de la composante", () => {
    const { setControlPointY } = useBezierScaleStore.getState();

    setControlPointY("L", 0, 150); // Au-dessus de 100

    const { curves } = useBezierScaleStore.getState();
    expect(curves.L.controlPoints[0]?.position.y).toBe(100);
  });

  it("clamp les valeurs négatives", () => {
    const { setControlPointY } = useBezierScaleStore.getState();

    setControlPointY("L", 0, -10);

    const { curves } = useBezierScaleStore.getState();
    expect(curves.L.controlPoints[0]?.position.y).toBe(0);
  });

  it("ne modifie pas les autres courbes", () => {
    const { curves: initialCurves } = useBezierScaleStore.getState();
    const initialCY = initialCurves.C.controlPoints[0]?.position.y;

    useBezierScaleStore.getState().setControlPointY("L", 0, 50);

    const { curves } = useBezierScaleStore.getState();
    expect(curves.C.controlPoints[0]?.position.y).toBe(initialCY);
  });
});

// =============================================================================
// Tests: setHandle
// =============================================================================

describe("setHandle", () => {
  it("modifie la poignée handleOut", () => {
    const { setHandle } = useBezierScaleStore.getState();

    setHandle("L", 0, "out", { x: 0.3, y: -10 });

    const { curves } = useBezierScaleStore.getState();
    expect(curves.L.controlPoints[0]?.handleOut).toEqual({ x: 0.3, y: -10 });
  });

  it("applique la symétrie en DIRECTION sur handleIn (pas en longueur)", () => {
    const { setHandle } = useBezierScaleStore.getState();

    // D'abord, récupérer la longueur initiale de handleIn
    const initialCurves = useBezierScaleStore.getState().curves;
    const initialHandleIn = initialCurves.L.controlPoints[0]?.handleIn;
    const initialInLength = Math.sqrt(
      (initialHandleIn?.x ?? 0) ** 2 + (initialHandleIn?.y ?? 0) ** 2
    );

    // Définir handleOut
    setHandle("L", 0, "out", { x: 0.3, y: -10 });

    const { curves } = useBezierScaleStore.getState();
    const handleIn = curves.L.controlPoints[0]?.handleIn;
    const handleOut = curves.L.controlPoints[0]?.handleOut;

    // Vérifier que handleIn a la direction opposée de handleOut
    // La direction opposée de (0.3, -10) normalisé est (-0.3, 10) normalisé
    const outLength = Math.sqrt(0.3 ** 2 + 10 ** 2);
    const _expectedDirX = -0.3 / outLength;
    const _expectedDirY = 10 / outLength;

    // handleIn devrait avoir la même longueur qu'avant mais direction opposée
    const actualInLength = Math.sqrt((handleIn?.x ?? 0) ** 2 + (handleIn?.y ?? 0) ** 2);

    // La longueur de handleIn doit être conservée
    expect(actualInLength).toBeCloseTo(initialInLength, 5);

    // La direction doit être opposée (vérifier le produit scalaire normalisé = -1)
    if (actualInLength > 0 && outLength > 0) {
      const dotProduct =
        ((handleIn?.x ?? 0) * (handleOut?.x ?? 0) + (handleIn?.y ?? 0) * (handleOut?.y ?? 0)) /
        (actualInLength * outLength);
      expect(dotProduct).toBeCloseTo(-1, 5);
    }
  });

  it("fonctionne aussi avec handleIn (symétrie en direction)", () => {
    const { setHandle } = useBezierScaleStore.getState();

    // D'abord, récupérer la longueur initiale de handleOut
    const initialCurves = useBezierScaleStore.getState().curves;
    const initialHandleOut = initialCurves.L.controlPoints[1]?.handleOut;
    const initialOutLength = Math.sqrt(
      (initialHandleOut?.x ?? 0) ** 2 + (initialHandleOut?.y ?? 0) ** 2
    );

    setHandle("L", 1, "in", { x: -0.2, y: 5 });

    const { curves } = useBezierScaleStore.getState();
    const handleIn = curves.L.controlPoints[1]?.handleIn;
    const handleOut = curves.L.controlPoints[1]?.handleOut;

    // handleIn doit être exactement ce qu'on a défini
    expect(handleIn).toEqual({ x: -0.2, y: 5 });

    // handleOut doit avoir la même longueur qu'avant mais direction opposée à handleIn
    const actualOutLength = Math.sqrt((handleOut?.x ?? 0) ** 2 + (handleOut?.y ?? 0) ** 2);
    expect(actualOutLength).toBeCloseTo(initialOutLength, 5);

    // La direction doit être opposée
    const inLength = Math.sqrt(0.2 ** 2 + 5 ** 2);
    if (actualOutLength > 0 && inLength > 0) {
      const dotProduct =
        ((handleIn?.x ?? 0) * (handleOut?.x ?? 0) + (handleIn?.y ?? 0) * (handleOut?.y ?? 0)) /
        (actualOutLength * inLength);
      expect(dotProduct).toBeCloseTo(-1, 5);
    }
  });
});

// =============================================================================
// Tests: addColor
// =============================================================================

describe("addColor", () => {
  it("ajoute une couleur après l'index spécifié", () => {
    const { addColor, colorDefinitions: initial } = useBezierScaleStore.getState();

    addColor(0);

    const { colorDefinitions } = useBezierScaleStore.getState();
    expect(colorDefinitions).toHaveLength(initial.length + 1);
  });

  it("la nouvelle couleur est de type sample", () => {
    const { addColor } = useBezierScaleStore.getState();

    addColor(0);

    const { colorDefinitions } = useBezierScaleStore.getState();
    expect(colorDefinitions[1]?.pointType).toBe("sample");
  });

  it("ne dépasse pas le maximum de couleurs", () => {
    const { addColor } = useBezierScaleStore.getState();

    // Ajouter jusqu'au maximum
    for (let i = 0; i < MAX_COLORS; i++) {
      addColor(0);
    }

    const { colorDefinitions } = useBezierScaleStore.getState();
    expect(colorDefinitions.length).toBeLessThanOrEqual(MAX_COLORS);
  });

  it("crée une nouvelle couleur de type sample", () => {
    const { addColor } = useBezierScaleStore.getState();

    addColor(0);

    const { colorDefinitions } = useBezierScaleStore.getState();
    expect(colorDefinitions[1]?.pointType).toBe("sample");
  });

  it("met à jour les positions X des CP intermédiaires après ajout", () => {
    const { promoteToControlPoint, addColor, curves: _curves } = useBezierScaleStore.getState();

    // Promouvoir le sample du milieu en point de contrôle
    const middleSampleIndex = 2; // Index 2 dans les 5 couleurs par défaut
    promoteToControlPoint(middleSampleIndex);

    const { curves: curvesAfterPromote } = useBezierScaleStore.getState();
    // Avec 5 couleurs, le CP intermédiaire devrait être à X = 2/4 = 0.5
    expect(curvesAfterPromote.L.controlPoints[1]?.position.x).toBeCloseTo(0.5);

    // Maintenant ajouter une couleur après le premier CP
    addColor(0);

    const { curves: curvesAfterAdd } = useBezierScaleStore.getState();
    // Avec 6 couleurs, le CP intermédiaire (maintenant à l'index 3) devrait être à X = 3/5 = 0.6
    expect(curvesAfterAdd.L.controlPoints[1]?.position.x).toBeCloseTo(0.6);
  });
});

// =============================================================================
// Tests: removeColor
// =============================================================================

describe("removeColor", () => {
  it("supprime une couleur à l'index spécifié", () => {
    const { removeColor, colorDefinitions: _initial } = useBezierScaleStore.getState();

    // Ajouter d'abord une couleur pour pouvoir la supprimer
    useBezierScaleStore.getState().addColor(0);
    const afterAdd = useBezierScaleStore.getState().colorDefinitions.length;

    removeColor(1);

    const { colorDefinitions } = useBezierScaleStore.getState();
    expect(colorDefinitions).toHaveLength(afterAdd - 1);
  });

  it("ne supprime pas en dessous du minimum", () => {
    // Supprimer jusqu'au minimum
    while (useBezierScaleStore.getState().colorDefinitions.length > MIN_COLORS) {
      const state = useBezierScaleStore.getState();
      // Trouver un point non-contrôle à supprimer
      const sampleIndex = state.colorDefinitions.findIndex((c) => c.pointType === "sample");
      if (sampleIndex !== -1) {
        state.removeColor(sampleIndex);
      } else {
        break;
      }
    }

    const { removeColor, colorDefinitions } = useBezierScaleStore.getState();
    const _lengthBefore = colorDefinitions.length;

    removeColor(0);

    const { colorDefinitions: after } = useBezierScaleStore.getState();
    expect(after.length).toBeGreaterThanOrEqual(MIN_COLORS);
  });
});

// =============================================================================
// Tests: setColorName
// =============================================================================

describe("setColorName", () => {
  it("modifie le nom d'une couleur", () => {
    const { setColorName } = useBezierScaleStore.getState();

    setColorName(0, "Primary");

    const { colorDefinitions } = useBezierScaleStore.getState();
    expect(colorDefinitions[0]?.name).toBe("Primary");
  });

  it("remet le nom par défaut si vide", () => {
    const { setColorName } = useBezierScaleStore.getState();

    setColorName(0, "   ");

    const { colorDefinitions } = useBezierScaleStore.getState();
    expect(colorDefinitions[0]?.name).toBe("001");
  });

  it("n'autorise pas les noms dupliqués", () => {
    const { setColorName, colorDefinitions } = useBezierScaleStore.getState();
    const originalName = colorDefinitions[0]?.name;

    // Essayer de donner le même nom à la couleur 1
    setColorName(1, originalName ?? "001");

    const { colorDefinitions: after } = useBezierScaleStore.getState();
    expect(after[1]?.name).not.toBe(originalName);
  });
});

// =============================================================================
// Tests: setReferenceColor
// =============================================================================

describe("setReferenceColor", () => {
  it("modifie la couleur de référence", () => {
    const { setReferenceColor } = useBezierScaleStore.getState();

    setReferenceColor("#000000");

    const { referenceColor } = useBezierScaleStore.getState();
    expect(referenceColor).toBe("#000000");
  });
});

// =============================================================================
// Tests: promoteToControlPoint
// =============================================================================

describe("promoteToControlPoint", () => {
  it("transforme un point sample en point de contrôle", () => {
    const { promoteToControlPoint, colorDefinitions } = useBezierScaleStore.getState();

    // Trouver un point sample
    const sampleIndex = colorDefinitions.findIndex((c) => c.pointType === "sample");

    if (sampleIndex !== -1) {
      promoteToControlPoint(sampleIndex);

      const { colorDefinitions: after } = useBezierScaleStore.getState();
      expect(after[sampleIndex]?.pointType).toBe("control");
    }
  });

  it("ajoute un point de contrôle aux courbes", () => {
    const { curves: initialCurves, colorDefinitions } = useBezierScaleStore.getState();
    const initialControlCount = initialCurves.L.controlPoints.length;

    const sampleIndex = colorDefinitions.findIndex((c) => c.pointType === "sample");

    if (sampleIndex !== -1) {
      useBezierScaleStore.getState().promoteToControlPoint(sampleIndex);

      const { curves } = useBezierScaleStore.getState();
      expect(curves.L.controlPoints.length).toBe(initialControlCount + 1);
      expect(curves.C.controlPoints.length).toBe(initialControlCount + 1);
      expect(curves.H.controlPoints.length).toBe(initialControlCount + 1);
    }
  });

  it("ne dépasse pas le maximum de points de contrôle", () => {
    const { colorDefinitions } = useBezierScaleStore.getState();

    // Promouvoir jusqu'au maximum
    colorDefinitions.forEach((_, index) => {
      useBezierScaleStore.getState().promoteToControlPoint(index);
    });

    const { curves } = useBezierScaleStore.getState();
    expect(curves.L.controlPoints.length).toBeLessThanOrEqual(3);
  });

  it("place le nouveau CP à la bonne position X dans les courbes", () => {
    const { colorDefinitions } = useBezierScaleStore.getState();
    const sampleIndex = colorDefinitions.findIndex((c) => c.pointType === "sample");

    if (sampleIndex !== -1) {
      useBezierScaleStore.getState().promoteToControlPoint(sampleIndex);

      const { curves } = useBezierScaleStore.getState();
      // Avec 5 couleurs, l'index 1 → X = 1/4 = 0.25
      // l'index 2 → X = 2/4 = 0.5
      // l'index 3 → X = 3/4 = 0.75
      const expectedX = sampleIndex / (colorDefinitions.length - 1);
      expect(curves.L.controlPoints[1]?.position.x).toBeCloseTo(expectedX);
    }
  });
});

// =============================================================================
// Tests: demoteFromControlPoint
// =============================================================================

describe("demoteFromControlPoint", () => {
  it("transforme un point de contrôle central en sample", () => {
    // D'abord promouvoir un point pour avoir 3 points de contrôle
    const { colorDefinitions } = useBezierScaleStore.getState();
    const sampleIndex = colorDefinitions.findIndex((c) => c.pointType === "sample");

    if (sampleIndex !== -1) {
      useBezierScaleStore.getState().promoteToControlPoint(sampleIndex);

      // Maintenant dégrader ce point
      useBezierScaleStore.getState().demoteFromControlPoint(sampleIndex);

      const { colorDefinitions: after } = useBezierScaleStore.getState();
      expect(after[sampleIndex]?.pointType).toBe("sample");
    }
  });

  it("ne dégrade pas le premier point de contrôle", () => {
    const { demoteFromControlPoint, colorDefinitions } = useBezierScaleStore.getState();
    const firstControlIndex = colorDefinitions.findIndex((c) => c.pointType === "control");

    demoteFromControlPoint(firstControlIndex);

    const { colorDefinitions: after } = useBezierScaleStore.getState();
    expect(after[firstControlIndex]?.pointType).toBe("control");
  });

  it("ne dégrade pas le dernier point de contrôle", () => {
    const { demoteFromControlPoint, colorDefinitions } = useBezierScaleStore.getState();

    // Trouver le dernier point de contrôle
    let lastControlIndex = -1;
    for (let i = colorDefinitions.length - 1; i >= 0; i--) {
      if (colorDefinitions[i]?.pointType === "control") {
        lastControlIndex = i;
        break;
      }
    }

    if (lastControlIndex !== -1) {
      demoteFromControlPoint(lastControlIndex);

      const { colorDefinitions: after } = useBezierScaleStore.getState();
      expect(after[lastControlIndex]?.pointType).toBe("control");
    }
  });

  it("remet le point à son type sample", () => {
    // Promouvoir d'abord un point
    const { colorDefinitions } = useBezierScaleStore.getState();
    const sampleIndex = colorDefinitions.findIndex((c) => c.pointType === "sample");

    if (sampleIndex !== -1) {
      useBezierScaleStore.getState().promoteToControlPoint(sampleIndex);
      useBezierScaleStore.getState().demoteFromControlPoint(sampleIndex);

      const { colorDefinitions: after } = useBezierScaleStore.getState();
      expect(after[sampleIndex]?.pointType).toBe("sample");
    }
  });

  it("supprime le CP des courbes et met à jour les positions", () => {
    // Setup: promouvoir le point à l'index 2 pour avoir 3 CP
    const middleIndex = 2;
    useBezierScaleStore.getState().promoteToControlPoint(middleIndex);

    // Vérifier qu'on a bien 3 CP dans les courbes
    const { curves: curvesAfterPromote } = useBezierScaleStore.getState();
    expect(curvesAfterPromote.L.controlPoints).toHaveLength(3);

    // Démiser le point de contrôle central
    useBezierScaleStore.getState().demoteFromControlPoint(middleIndex);

    // On devrait avoir 2 CP dans les courbes
    const { curves: after } = useBezierScaleStore.getState();
    expect(after.L.controlPoints).toHaveLength(2);

    // Les CP restants devraient être à X=0 et X=1
    expect(after.L.controlPoints[0]?.position.x).toBe(0);
    expect(after.L.controlPoints[1]?.position.x).toBe(1);
  });
});

// =============================================================================
// Tests: setSelectedPoint
// =============================================================================

describe("setSelectedPoint", () => {
  it("sélectionne un point", () => {
    const { setSelectedPoint } = useBezierScaleStore.getState();

    setSelectedPoint(2);

    const { selectedPointIndex } = useBezierScaleStore.getState();
    expect(selectedPointIndex).toBe(2);
  });

  it("désélectionne avec null", () => {
    const { setSelectedPoint } = useBezierScaleStore.getState();

    setSelectedPoint(2);
    setSelectedPoint(null);

    const { selectedPointIndex } = useBezierScaleStore.getState();
    expect(selectedPointIndex).toBeNull();
  });
});

// =============================================================================
// Tests: getGeneratedColors
// =============================================================================

describe("getGeneratedColors", () => {
  it("génère les couleurs à partir des courbes", () => {
    const { getGeneratedColors, colorDefinitions } = useBezierScaleStore.getState();

    const colors = getGeneratedColors();

    expect(colors).toHaveLength(colorDefinitions.length);
  });

  it("chaque couleur a les propriétés requises", () => {
    const { getGeneratedColors } = useBezierScaleStore.getState();

    const colors = getGeneratedColors();
    const firstColor = colors[0];

    expect(firstColor).toBeDefined();
    expect(firstColor?.id).toBeDefined();
    expect(firstColor?.name).toBeDefined();
    expect(firstColor?.hex).toMatch(/^#[0-9a-f]{6}$/i);
    expect(firstColor?.oklch).toBeDefined();
    expect(firstColor?.apca).toBeGreaterThanOrEqual(0);
    expect(typeof firstColor?.isOutOfGamut).toBe("boolean");
  });

  it("les positions X sont ordonnées", () => {
    const { getGeneratedColors } = useBezierScaleStore.getState();

    const colors = getGeneratedColors();

    for (let i = 1; i < colors.length; i++) {
      const current = colors[i];
      const previous = colors[i - 1];
      if (current && previous) {
        expect(current.x).toBeGreaterThanOrEqual(previous.x);
      }
    }
  });
});

// =============================================================================
// Tests: reset
// =============================================================================

describe("reset", () => {
  it("remet l'état initial", () => {
    const { setControlPointY, addColor, setReferenceColor, setSelectedPoint, reset } =
      useBezierScaleStore.getState();

    // Modifier l'état
    setControlPointY("L", 0, 50);
    addColor(0);
    setReferenceColor("#000000");
    setSelectedPoint(2);

    // Reset
    reset();

    const state = useBezierScaleStore.getState();
    expect(state.referenceColor).toBe("#FFFFFF");
    expect(state.selectedPointIndex).toBeNull();
    expect(state.colorDefinitions).toHaveLength(DEFAULT_COLOR_DEFINITIONS.length);
  });
});

// =============================================================================
// Tests: Contraintes APCA
// =============================================================================

describe("setApcaConstraint", () => {
  it("définit une contrainte APCA sur un point sample", () => {
    const { setApcaConstraint } = useBezierScaleStore.getState();

    // Index 1 est un sample (pas un point de contrôle)
    setApcaConstraint(1, 60);

    const state = useBezierScaleStore.getState();
    const color = state.colorDefinitions[1];

    expect(color?.pointType).toBe("constrained");
    expect(color?.targetApca).toBe(60);
  });

  it("ne modifie pas un point de contrôle", () => {
    const { setApcaConstraint } = useBezierScaleStore.getState();

    // Index 0 est un point de contrôle
    setApcaConstraint(0, 60);

    const state = useBezierScaleStore.getState();
    const color = state.colorDefinitions[0];

    expect(color?.pointType).toBe("control");
    expect(color?.targetApca).toBeUndefined();
  });

  it("ignore les valeurs APCA invalides (< 0)", () => {
    const { setApcaConstraint } = useBezierScaleStore.getState();

    setApcaConstraint(1, -10);

    const state = useBezierScaleStore.getState();
    const color = state.colorDefinitions[1];

    expect(color?.pointType).toBe("sample");
  });

  it("ignore les valeurs APCA invalides (> 108)", () => {
    const { setApcaConstraint } = useBezierScaleStore.getState();

    setApcaConstraint(1, 120);

    const state = useBezierScaleStore.getState();
    const color = state.colorDefinitions[1];

    expect(color?.pointType).toBe("sample");
  });

  it("ignore les index invalides", () => {
    const { setApcaConstraint } = useBezierScaleStore.getState();

    // Ne devrait pas lever d'erreur
    setApcaConstraint(100, 60);

    const state = useBezierScaleStore.getState();
    expect(state.colorDefinitions).toHaveLength(DEFAULT_COLOR_DEFINITIONS.length);
  });
});

describe("removeApcaConstraint", () => {
  it("supprime une contrainte APCA et remet en sample", () => {
    const { setApcaConstraint, removeApcaConstraint } = useBezierScaleStore.getState();

    // D'abord définir une contrainte
    setApcaConstraint(1, 60);

    let state = useBezierScaleStore.getState();
    expect(state.colorDefinitions[1]?.pointType).toBe("constrained");

    // Puis la supprimer
    removeApcaConstraint(1);

    state = useBezierScaleStore.getState();
    const color = state.colorDefinitions[1];

    expect(color?.pointType).toBe("sample");
    expect(color?.targetApca).toBeUndefined();
  });

  it("ne fait rien si le point n'est pas contraint", () => {
    const { removeApcaConstraint } = useBezierScaleStore.getState();

    // Index 1 est un sample par défaut
    removeApcaConstraint(1);

    const state = useBezierScaleStore.getState();
    const color = state.colorDefinitions[1];

    expect(color?.pointType).toBe("sample");
  });

  it("ne fait rien sur un point de contrôle", () => {
    const { removeApcaConstraint } = useBezierScaleStore.getState();

    // Index 0 est un point de contrôle
    removeApcaConstraint(0);

    const state = useBezierScaleStore.getState();
    const color = state.colorDefinitions[0];

    expect(color?.pointType).toBe("control");
  });
});

describe("Génération de couleurs avec contraintes APCA", () => {
  it("applique la contrainte APCA lors de la génération", () => {
    const { setApcaConstraint, getGeneratedColors } = useBezierScaleStore.getState();

    // Définir une contrainte APCA de 60
    setApcaConstraint(2, 60);

    const colors = getGeneratedColors();
    const constrainedColor = colors[2];

    // L'APCA devrait être proche de la cible
    expect(constrainedColor?.pointType).toBe("constrained");
    expect(constrainedColor?.targetApca).toBe(60);
    expect(Math.abs((constrainedColor?.apca ?? 0) - 60)).toBeLessThan(1);
  });

  it("les points non contraints utilisent la valeur L de la courbe", () => {
    const { getGeneratedColors, setApcaConstraint } = useBezierScaleStore.getState();

    // Contraindre un seul point
    setApcaConstraint(2, 60);

    const colors = getGeneratedColors();

    // Vérifier que les autres points ne sont pas affectés
    const sampleColor = colors[1]; // Sample non contraint
    expect(sampleColor?.pointType).toBe("sample");
    expect(sampleColor?.targetApca).toBeUndefined();
  });
});

// =============================================================================
// Tests: Contraintes X et Swap avec points de contrôle intermédiaires
// =============================================================================

describe("Contraintes X et Swap", () => {
  it("trie les couleurs par X croissant après résolution des contraintes", () => {
    const { addConstraintColumn, setApcaXConstraint, colorDefinitions } =
      useBezierScaleStore.getState();

    // Ajouter une colonne de contraintes
    addConstraintColumn("#FFFFFF");

    // Définir une contrainte sur le point à l'index 3 (sample)
    // avec une valeur APCA qui devrait le déplacer vers la gauche
    const colorId = colorDefinitions[3]?.id;
    if (colorId) {
      setApcaXConstraint(colorId, 0, 90, true);
    }

    const colors = useBezierScaleStore.getState().getGeneratedColors();

    // Vérifier que les couleurs sont triées par X croissant
    for (let i = 1; i < colors.length; i++) {
      expect(colors[i]!.x).toBeGreaterThanOrEqual(colors[i - 1]!.x);
    }
  });

  it("ajuste les X des points de contrôle intermédiaires après un swap", () => {
    // Setup: créer un point de contrôle intermédiaire
    const { promoteToControlPoint, addConstraintColumn, setApcaXConstraint } =
      useBezierScaleStore.getState();

    // Promouvoir le point à l'index 2 en point de contrôle
    promoteToControlPoint(2);

    let state = useBezierScaleStore.getState();
    expect(state.colorDefinitions[2]?.pointType).toBe("control");

    // Ajouter une colonne de contraintes avec une couleur de référence
    addConstraintColumn("#FFFFFF");

    // Définir une contrainte sur le point après le point de contrôle
    // avec une valeur APCA élevée qui devrait le déplacer vers la gauche
    // (les APCA élevées correspondent aux couleurs sombres, donc X plus grand)
    state = useBezierScaleStore.getState();
    const targetColorId = state.colorDefinitions[3]?.id;

    if (targetColorId) {
      // Contrainte APCA 95 = très sombre = proche de X=1
      // Le point à l'index 3 (X initial ~0.75) devrait rester à droite
      // Essayons une contrainte faible pour le pousser vers la gauche
      setApcaXConstraint(targetColorId, 0, 20, true);
    }

    const colors = useBezierScaleStore.getState().getGeneratedColors();

    // Vérifier que toutes les couleurs sont triées par X croissant
    for (let i = 1; i < colors.length; i++) {
      expect(colors[i]!.x).toBeGreaterThanOrEqual(colors[i - 1]!.x);
    }
  });

  it("redistribue les samples entre les points fixes après résolution", () => {
    const { addConstraintColumn, setApcaXConstraint, colorDefinitions } =
      useBezierScaleStore.getState();

    // Ajouter une colonne
    addConstraintColumn("#FFFFFF");

    // Définir une contrainte sur un point
    const colorId = colorDefinitions[2]?.id;
    if (colorId) {
      setApcaXConstraint(colorId, 0, 60, true);
    }

    const colors = useBezierScaleStore.getState().getGeneratedColors();

    // Les samples non contraints devraient être répartis uniformément
    // entre les points fixes (control + constrained)
    const samples = colors.filter((c) => c.pointType === "sample");

    // Les samples devraient avoir des positions X distinctes et ordonnées
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i]!.x).toBeGreaterThan(samples[i - 1]!.x);
    }
  });

  it("les premier et dernier points restent à X=0 et X=1", () => {
    const { addConstraintColumn, setApcaXConstraint, colorDefinitions } =
      useBezierScaleStore.getState();

    addConstraintColumn("#FFFFFF");

    // Définir des contraintes sur plusieurs points
    const colorId1 = colorDefinitions[1]?.id;
    const colorId2 = colorDefinitions[2]?.id;

    if (colorId1) setApcaXConstraint(colorId1, 0, 30, true);
    if (colorId2) setApcaXConstraint(colorId2, 0, 70, true);

    const colors = useBezierScaleStore.getState().getGeneratedColors();

    // Premier point toujours à X=0
    expect(colors[0]!.x).toBe(0);

    // Dernier point toujours à X=1
    expect(colors[colors.length - 1]!.x).toBe(1);
  });
});
