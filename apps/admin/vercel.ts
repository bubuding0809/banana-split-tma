import { routes, type VercelConfig } from "@vercel/config/v1";

export const config: VercelConfig = {
  framework: "vite",
  git: {
    deploymentEnabled: false,
  },
  ignoreCommand: "npx turbo-ignore",
  // Pages exist only in the browser. Without this, reloading one is a 404.
  rewrites: [routes.rewrite("/((?!api/).*)", "/index.html")],
  regions: ["sin1"],
};
