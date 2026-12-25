import { useEffect, useState } from "react";
import { drawReceipt } from "./receiptImage";
import type { Wrapped } from "./types";
import { receiptRank, receiptRows } from "./wrappedCopy";

/** The picture to share. Drawn ahead, so that sharing can start on a tap. */
export const useReceipt = (
  data: Wrapped,
  { showAmounts, link }: { showAmounts: boolean; link: string }
) => {
  const [picture, setPicture] = useState<{ file: File; url: string }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url: string | undefined;
    let stale = false;
    drawReceipt(data, { showAmounts, link })
      .then((blob) => {
        if (stale) return;
        const name = `banana-splitz-${data.year}.png`;
        const file = new File([blob], name, { type: "image/png" });
        url = URL.createObjectURL(blob);
        setPicture({ file, url });
      })
      .catch(() => !stale && setFailed(true));
    return () => {
      stale = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, showAmounts, link]);

  const alt = [
    ...receiptRows(data, showAmounts).map((row) => row.join(": ")),
    receiptRank(data),
  ]
    .filter(Boolean)
    .join(", ");
  return { picture, failed, alt };
};
