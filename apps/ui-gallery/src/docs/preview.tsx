import { type ComponentType, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Screen } from "@repo/ui/components/screen";
import "../index.css";

const examples = import.meta.glob<{ default: ComponentType }>(
  "./examples/*.tsx"
);

const id = location.hash.replace(/^#\/?/, "");
const load = examples[`./examples/${id}.tsx`];
const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
if (!load) throw new Error(`No example "${id}"`);

const params = new URLSearchParams(location.search);
document.documentElement.classList.toggle(
  "dark",
  params.get("theme") === "dark"
);
// iOS only applies :active when a touch listener exists.
document.addEventListener("touchstart", () => {}, { passive: true });

void load().then(({ default: Example }) =>
  createRoot(root).render(
    <StrictMode>
      {id === "screen" ? (
        <Example />
      ) : (
        <Screen className="min-h-dvh py-8">
          <Example />
        </Screen>
      )}
    </StrictMode>
  )
);
