import {
  mainButton,
  secondaryButton,
  themeParams,
  useSignal,
} from "@telegram-apps/sdk-react";
import { useEffect, useRef } from "react";

type Kind = "main" | "secondary";
const buttonOf = (kind: Kind) =>
  kind === "main" ? mainButton : secondaryButton;

/** How many drawers, dialogs or keyboards want the buttons out of the way. */
let hiders = 0;
/** What to show again once nothing hides the buttons. */
const wanted: Record<Kind, boolean> = { main: false, secondary: false };

const setVisible = (kind: Kind, isVisible: boolean) =>
  buttonOf(kind).setParams.ifAvailable({ isVisible });

/**
 * Hides Telegram's own bottom buttons while `active`. Telegram draws them over
 * the page, so they would cover a drawer and still react to taps.
 */
export const useHideBottomButtons = (active: boolean) => {
  useEffect(() => {
    if (!active) return;
    if (hiders++ === 0)
      for (const kind of ["main", "secondary"] as const) {
        wanted[kind] = buttonOf(kind).isVisible();
        if (wanted[kind]) setVisible(kind, false);
      }
    return () => {
      if (--hiders > 0) return;
      for (const kind of ["main", "secondary"] as const)
        if (wanted[kind]) setVisible(kind, true);
    };
  }, [active]);
};

interface BottomButtonOptions {
  text: string;
  onClick: () => void;
  visible?: boolean;
  enabled?: boolean;
  /** Shows a spinner, and ignores taps. */
  loading?: boolean;
  /** `success` is the green, shiny button that saves a form. */
  variant?: "default" | "success" | "destructive";
  /** A light that runs over the button. `success` has it anyway. */
  shine?: boolean;
  /** Where the secondary button is, next to the main one. */
  position?: "left" | "right" | "top" | "bottom";
}

const SUCCESS = "#00A86B";

/** Telegram's own button at the bottom. Goes away with the page. */
export const useBottomButton = (
  kind: Kind,
  {
    text,
    onClick,
    visible = true,
    enabled = true,
    loading = false,
    variant = "default",
    shine = variant === "success",
    position = "left",
  }: BottomButtonOptions
) => {
  const buttonColor = useSignal(themeParams.buttonColor);
  const buttonTextColor = useSignal(themeParams.buttonTextColor);
  const cardColor = useSignal(themeParams.sectionBackgroundColor);
  const destructiveColor = useSignal(themeParams.destructiveTextColor);
  const isEnabled = enabled && !loading;

  const latest = useRef(onClick);
  useEffect(() => {
    latest.current = onClick;
  });

  useEffect(() => {
    wanted[kind] = visible;
    buttonOf(kind).setParams.ifAvailable({
      text,
      isEnabled,
      isLoaderVisible: loading,
      isVisible: visible && hiders === 0,
      hasShineEffect: shine && isEnabled,
      ...(kind === "secondary" && { position }),
      backgroundColor:
        kind === "secondary"
          ? // Telegram's default is the color of the page.
            cardColor
          : variant === "success"
            ? SUCCESS
            : buttonColor,
      textColor:
        variant === "destructive"
          ? destructiveColor
          : kind === "main"
            ? buttonTextColor
            : buttonColor,
    });
  }, [
    kind,
    text,
    visible,
    isEnabled,
    loading,
    variant,
    shine,
    position,
    buttonColor,
    buttonTextColor,
    cardColor,
    destructiveColor,
  ]);

  // The next page may set only some of these, so leave the defaults behind.
  const defaults = useRef({ buttonColor, buttonTextColor });
  useEffect(() => {
    defaults.current = { buttonColor, buttonTextColor };
  });
  useEffect(
    () => () => {
      const colors = defaults.current;
      wanted[kind] = false;
      buttonOf(kind).setParams.ifAvailable({
        isVisible: false,
        isEnabled: true,
        isLoaderVisible: false,
        hasShineEffect: false,
        ...(kind === "main"
          ? { backgroundColor: colors.buttonColor }
          : { position: "left" }),
        textColor:
          kind === "main" ? colors.buttonTextColor : colors.buttonColor,
      });
    },
    [kind]
  );

  const clickable = visible && isEnabled;
  useEffect(() => {
    if (!clickable) return;
    const off = buttonOf(kind).onClick.ifAvailable(() => latest.current());
    return () => off?.();
  }, [kind, clickable]);
};
