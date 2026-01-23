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

// APCA constraint utilities
export {
  findLForApca,
  resolveApcaConstraints,
  isApcaReachable,
  getApcaRange,
} from "./apca-constraint";
export type { ApcaConstraintResult, FindLForApcaOptions } from "./apca-constraint";

// DOM utilities
export { isElement, capturePointer, releasePointer } from "./dom";
