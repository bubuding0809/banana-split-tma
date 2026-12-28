import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { platformLook, setLook } from "@repo/ui/lib/platform";
import App from "./App";
import "./index.css";

setLook(
  platformLook(
    new URLSearchParams(location.search).get("platform") ?? undefined
  )
);

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
