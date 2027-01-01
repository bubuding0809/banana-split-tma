import { Suspense, lazy } from "react";
import { useIsTouring } from "./tour";

// Only for who comes from the bot's message, and it brings its own font.
const HomeTour = lazy(() => import("./HomeTour"));

/** Around all pages, because it goes from one to the other. */
const Tour = () =>
  useIsTouring() && (
    <Suspense>
      <HomeTour />
    </Suspense>
  );

export default Tour;
