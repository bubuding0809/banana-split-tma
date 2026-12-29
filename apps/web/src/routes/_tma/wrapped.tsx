import { useLayoutEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getLook, setLook } from "@repo/ui/lib/platform";
import Gate from "@/components/features/Onboarding/Gate";
import WrappedPage from "@/components/features/Wrapped/WrappedPage";

export const Route = createFileRoute("/_tma/wrapped")({
  component: WrappedRoute,
});

function WrappedRoute() {
  // The films place library parts by hand, at their iOS sizes.
  useLayoutEffect(() => {
    const look = getLook();
    setLook("ios");
    return () => setLook(look);
  }, []);
  return (
    <Gate hasOwnColors>
      <WrappedPage />
    </Gate>
  );
}
