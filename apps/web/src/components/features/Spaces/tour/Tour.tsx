import { Suspense, lazy } from "react";
import { useTour } from "./tour";

// Only for who comes from the bot's message.
const HomeTour = lazy(() => import("./HomeTour"));

/** Around all pages, because it goes from one to the other. */
const Tour = () => {
  const run = useTour();
  if (!run) return null;
  return (
    <Suspense>
      <HomeTour key={run} />
    </Suspense>
  );
};

export default Tour;
