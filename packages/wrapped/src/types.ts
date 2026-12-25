import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@dko/trpc";

export type Wrapped = NonNullable<
  inferRouterOutputs<AppRouter>["wrapped"]["getMyWrapped"]["wrapped"]
>;
