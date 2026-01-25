// Bezier utilities
export {
  evaluateCubicBezier,
  getAbsoluteHandles,
  getYAtX,
  generateCurvePath,
  sampleCurve,
  clampToLimits,
  roundToPrecision,
  isCurveWithinLimits,
  constrainHandleToLimits,
  calculateHandlePushForMonotonicity,
  calculateColorPositions,
} from "./bezier";

// Color utilities
export {
  oklchToHex,
  hexToOklch,
  isInGamut,
  clampToGamut,
  calculateApca,
  calculateApcaFromOklch,
  isValidHex,
  normalizeHex,
  generateColorAtX,
  interpolateOklch,
  ColorConversionError,
  ApcaCalculationError,
  // Extended HEX normalization
  normalizeExtendedHex,
  isValidExtendedHexInput,
  isHexWithinOklchLimits,
  validateHexForControlPoint,
} from "./color";

// APCA constraint utilities (legacy - adjusts L)
export {
  findLForApca,
  resolveApcaConstraints,
  isApcaReachable,
  getApcaRange,
} from "./apca-constraint";
export type { ApcaConstraintResult, FindLForApcaOptions } from "./apca-constraint";

// APCA X constraint utilities (new - adjusts X position)
export {
  getOklchAtX,
  getApcaAtX,
  sampleCurveForApca,
  findValidApcaRange,
  findCrossingIntervals,
  refineCrossing,
  resolveXForSingleConstraint,
  resolveXForDualConstraints,
  resolveXConstraints,
  isApcaReachableOnCurves,
  // Segment-based approach (v2)
  findValidSegments,
  refineBoundary,
  intersectSegments,
  areSameSign,
  // Positioning logic (Phase 2)
  positionForSameSignConstraints,
  positionForOppositeSignConstraints,
  // API v2 with segments
  resolveXConstraintsWithSegments,
} from "./apca-x-constraint";

// DOM utilities
export { isElement, capturePointer, releasePointer } from "./dom";
