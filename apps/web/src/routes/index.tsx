import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: Index });

export function Index() {
  return (
    <div className="bg-linear-to-br flex h-screen items-center justify-center from-emerald-500 to-emerald-900">
      <h1 className="text-2xl font-semibold text-white">🍌 Banana Splitz</h1>
    </div>
  );
}
