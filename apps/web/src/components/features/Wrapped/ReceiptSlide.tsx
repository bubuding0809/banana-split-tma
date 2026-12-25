import { useEffect, useState } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Switch } from "@repo/ui/components/switch";
import { drawReceipt } from "./receiptImage";
import type { Wrapped } from "./types";
import { receiptRows } from "./wrappedCopy";

const link = (import.meta.env.VITE_TELEGRAM_BOT_DEEP_LINK ?? "")
  .replace("https://", "")
  .replace(/\?.*$/, "");

const ReceiptSlide = ({ data }: { data: Wrapped }) => {
  const { show } = useSnackbar();
  const [showAmounts, setShowAmounts] = useState(false);
  const [picture, setPicture] = useState<{ file: File; url: string }>();
  const [failed, setFailed] = useState(false);

  // Drawn ahead, because sharing has to start right when the user taps.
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
  }, [data, showAmounts]);

  const canShare =
    !!picture && !!navigator.canShare?.({ files: [picture.file] });

  const share = async () => {
    if (!picture) return;
    hapticFeedback.impactOccurred.ifAvailable("light");
    try {
      await navigator.share({ files: [picture.file] });
    } catch (error) {
      // Closing the share sheet also ends up here.
      if (error instanceof DOMException && error.name === "AbortError") return;
      show({
        title: "Couldn't share it",
        description: "Hold the picture to save it instead.",
      });
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-4">
      <div className="-mx-6 flex min-h-0 flex-1 items-center">
        {picture && (
          <img
            src={picture.url}
            alt={receiptRows(data, showAmounts)
              .map(([label, value]) => `${label}: ${value}`)
              .join(", ")}
            className="max-h-full max-w-full select-auto object-contain"
          />
        )}
        {failed && (
          <p className="text-body">Your receipt could not be drawn.</p>
        )}
      </div>
      <label className="text-body flex min-h-11 w-full items-center justify-between font-medium">
        Show amounts
        <Switch checked={showAmounts} onCheckedChange={setShowAmounts} />
      </label>
      {canShare ? (
        <button
          type="button"
          onClick={() => void share()}
          className="text-body min-h-12 w-full rounded-full bg-[#1d1a12] font-semibold text-[#ffd83d] active:opacity-80"
        >
          Share
        </button>
      ) : (
        <p className="text-callout flex min-h-12 items-center">
          Hold the picture to save or send it.
        </p>
      )}
    </div>
  );
};

export default ReceiptSlide;
