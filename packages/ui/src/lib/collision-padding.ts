import { type ReactNode, useState } from "react";

const EDGE = 16;

/** `--inset-top` is the height of a header that the app has over the page. */
const read = () => ({
  top:
    EDGE +
    (parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue("--inset-top")
    ) || 0),
  right: EDGE,
  bottom: EDGE,
  left: EDGE,
});

/** Inside a portal, so it reads the page when the popup opens. */
export const CollisionPadding = ({
  children,
}: {
  children: (padding: ReturnType<typeof read>) => ReactNode;
}) => {
  const [padding] = useState(read);
  return children(padding);
};
