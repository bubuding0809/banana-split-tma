import { useEffect, useState } from "react";
import { drawCard } from "./shareCard";
import type { Card } from "./wrappedCopy";

/** The picture to share. Drawn ahead, so that sharing can start on a tap. */
export const useCard = (card: Card, link: string) => {
  const [picture, setPicture] = useState<{ file: File; url: string }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url: string | undefined;
    let stale = false;
    drawCard(card, link)
      .then((blob) => {
        if (stale) return;
        const file = new File([blob], "banana-wrapped.png", {
          type: "image/png",
        });
        url = URL.createObjectURL(blob);
        setPicture({ file, url });
      })
      .catch(() => !stale && setFailed(true));
    return () => {
      stale = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [card, link]);

  const alt = [
    [card.intro, card.title, card.quote].filter(Boolean).join(" "),
    ...card.rows.map((row) => row.join(": ")),
  ].join(", ");
  return { picture, failed, alt };
};
