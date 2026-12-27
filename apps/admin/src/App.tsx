import { useMemo } from "react";
import { RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { trpcClient, trpcReact, queryClient } from "./utils/trpc";
import { LoginPage } from "./components/auth/LoginPage";
import { Toaster } from "@/components/ui/sonner";
import { useSession } from "./hooks/useSession";
import { buildRouter } from "./routes";

/** At the bottom of a phone are the buttons. */
const TOASTS = window.matchMedia("(max-width: 767px)").matches
  ? "top-center"
  : "bottom-right";

export function App() {
  const { state, refresh, logout } = useSession();

  const router = useMemo(
    () =>
      state.status === "authenticated"
        ? buildRouter(state.session, logout)
        : null,
    [state, logout]
  );

  if (state.status === "loading") {
    return (
      <div className="bg-background flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground text-sm">Loading…</p>
      </div>
    );
  }

  if (state.status === "unauthenticated") {
    return (
      <>
        <LoginPage
          telegramLogin={state.telegramLogin}
          onAuthenticated={refresh}
        />
        <Toaster richColors closeButton position={TOASTS} />
      </>
    );
  }

  return (
    <trpcReact.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        {router && <RouterProvider router={router} />}
        <Toaster richColors closeButton position={TOASTS} />
      </QueryClientProvider>
    </trpcReact.Provider>
  );
}
