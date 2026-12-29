import { routes, type VercelConfig } from "@vercel/config/v1";

export const config: VercelConfig = {
  git: {
    deploymentEnabled: false,
  },
  ignoreCommand: "npx turbo-ignore",
  headers: [
    // Vite puts a hash of the contents in these names, so they never change.
    routes.cacheControl("/assets/(.*)", {
      public: true,
      maxAge: "1year",
      immutable: true,
    }),
  ],
  // A missing asset must be a 404. As the page, a phone could keep it under
  // the name of a script.
  rewrites: [routes.rewrite("/((?!assets/).*)", "/")],
};
