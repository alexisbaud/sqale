import "@testing-library/jest-dom/vitest";

// Mock ResizeObserver (non disponible dans jsdom)
class ResizeObserverMock implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

// Assigner le mock à globalThis sans redéclaration de type
Object.defineProperty(globalThis, "ResizeObserver", {
  writable: true,
  configurable: true,
  value: ResizeObserverMock,
});
