import { Button } from "@/components/ui";

export function App() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold text-primary-700">Sqale</h1>
      <p className="text-lg text-foreground/70">Générateur d'échelles de couleurs OKLCH</p>
      <div className="flex gap-3">
        <Button variant="primary">Commencer</Button>
        <Button variant="outline">En savoir plus</Button>
      </div>
    </main>
  );
}
