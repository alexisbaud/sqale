// Types
export type {
  Point2D,
  BezierHandle,
  ControlPoint,
  SamplePoint,
  ConstrainedPoint,
  CurvePoint,
  ColorComponent,
  BezierCurve,
  CurveSet,
  OklchColor,
  GeneratedColor,
  ColorDefinition,
  BezierScaleState,
  HandleType,
  ComponentLimits,
} from "./types";

// Constants
export {
  LIGHTNESS_LIMITS,
  CHROMA_LIMITS,
  HUE_LIMITS,
  COMPONENT_LIMITS,
  MIN_COLORS,
  MAX_COLORS,
  MIN_CONTROL_POINTS,
  MAX_CONTROL_POINTS,
  APCA_RANGE,
  CANVAS_MIN_HEIGHT,
  CANVAS_PADDING,
  CONTROL_POINT_SIZE,
  SAMPLE_POINT_SIZE,
  CURVE_STROKE_WIDTH,
  HANDLE_STROKE_WIDTH,
  DEFAULT_HANDLE_LENGTH,
  EDITOR_COLORS,
  DEFAULT_REFERENCE_COLOR,
  DEFAULT_CURVES,
  DEFAULT_COLOR_DEFINITIONS,
  COMPONENT_LABELS,
  COMPONENT_UNITS,
} from "./constants";

// Utils
export {
  // Bezier
  evaluateCubicBezier,
  getAbsoluteHandles,
  getYAtX,
  generateCurvePath,
  sampleCurve,
  clampToLimits,
  roundToPrecision,
  isCurveWithinLimits,
  constrainHandleToLimits,
  calculateColorPositions,
  // Color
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
  // APCA Constraints
  findLForApca,
  resolveApcaConstraints,
  isApcaReachable,
  getApcaRange,
} from "./utils";
export type { ApcaConstraintResult, FindLForApcaOptions } from "./utils";

// Store
export {
  useBezierScaleStore,
  useGeneratedColors,
  useCurves,
  useReferenceColor,
  useSelectedPointIndex,
} from "./store/bezier-scale.store";

// Components
export {
  BezierCanvas,
  createScalers,
  BezierCurvePath,
  ControlPointDisplay,
  SamplePointDisplay,
  ColorSidebar,
  ColorItem,
  EditableValue,
  BezierScaleEditor,
} from "./components";
export type { CanvasDimensions } from "./components";

// Hooks
export { useDragPoint, useDragHandle, useCanvasInteractions } from "./hooks";
