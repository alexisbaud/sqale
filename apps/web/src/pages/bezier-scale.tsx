/**
 * Page Bezier Scale Editor
 * Route: /bezier-scale
 */

import { BezierScaleEditor } from "@/features/bezier-scale";

export function BezierScalePage() {
  return (
    <div className="h-screen w-screen overflow-hidden">
      <BezierScaleEditor className="h-full w-full" />
    </div>
  );
}
