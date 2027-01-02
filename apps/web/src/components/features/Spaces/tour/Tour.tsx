import { Suspense, lazy } from "react";
import FirstVisit from "./FirstVisit";
import { useTour } from "./tour";

// Most visits go without it.
const HomeTour = lazy(() => import("./HomeTour"));

/** Around all pages, because it goes from one to the other. */
const Tour = () => {
  const run = useTour();
  return (
    <>
      <FirstVisit />
      {run > 0 && (
        <Suspense>
          <HomeTour key={run} />
        </Suspense>
      )}
    </>
  );
};

export default Tour;
