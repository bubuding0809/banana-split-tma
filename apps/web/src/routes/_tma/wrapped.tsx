import { createFileRoute } from "@tanstack/react-router";
import WrappedPage from "@/components/features/Wrapped/WrappedPage";

export const Route = createFileRoute("/_tma/wrapped")({
  component: WrappedPage,
});
