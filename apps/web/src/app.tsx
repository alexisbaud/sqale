import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { Button } from "@/components/ui";
import { BezierScalePage } from "@/pages";

function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold text-primary-700">Sqale</h1>
      <p className="text-lg text-foreground/70">Générateur d'échelles de couleurs OKLCH</p>
      <div className="flex gap-3">
        <Link to="/bezier-scale">
          <Button intent="primary">Commencer</Button>
        </Link>
        <Button intent="outline">En savoir plus</Button>
      </div>
    </main>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/bezier-scale" element={<BezierScalePage />} />
      </Routes>
    </BrowserRouter>
  );
}
