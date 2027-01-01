import { backButton } from "@telegram-apps/sdk-react";
import { useEffect, useRef } from "react";

type Handler = () => void;
const pages: Handler[] = [];
const overlays: Handler[] = [];

const press = () => (overlays.at(-1) ?? pages.at(-1))?.();

interface BackButtonOptions {
  active?: boolean;
  /** Overlays go before pages, whichever mounted first. */
  overlay?: boolean;
}

/**
 * Telegram's Back button. Only one handler runs per press, so an open drawer
 * closes first and the page behind it stays.
 *
 * The SDK calls every `backButton.onClick` listener. Do not mix this hook with
 * direct listeners on one page.
 */
export const useBackButton = (
  onBack: Handler,
  { active = true, overlay = false }: BackButtonOptions = {}
) => {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });

  useEffect(() => {
    if (!active) return;
    const handler = () => latest.current();
    const handlers = overlay ? overlays : pages;
    handlers.push(handler);
    if (pages.length + overlays.length === 1) {
      // A page that opens with its data at hand gets here before the layout,
      // which mounts the button too.
      if (!backButton.isMounted()) backButton.mount();
      backButton.onClick(press);
      backButton.show();
    }
    return () => {
      handlers.splice(handlers.indexOf(handler), 1);
      if (pages.length + overlays.length > 0) return;
      backButton.offClick(press);
      // When a page crashes, the layout unmounts the button first. Throwing here
      // would replace the real error.
      backButton.hide.ifAvailable();
    };
  }, [active, overlay]);
};
