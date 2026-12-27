import { miniApp, useSignal, viewport } from "@telegram-apps/sdk-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { preloadBanana } from "@repo/wrapped/Banana";
import Zap from "@repo/wrapped/Zap";
import { cn } from "@/utils/cn";
import { paintTelegram } from "@/utils/paintTelegram";
import {
  type Moment,
  MomentContext,
  type MomentName,
  MOMENTS,
} from "./useMoment";

const isHex = (color: string): color is `#${string}` => color.startsWith("#");

const MomentScreen = ({
  moment,
  onDone,
}: {
  moment: Moment;
  onDone: () => void;
}) => {
  const isFullscreen = useSignal(viewport.isFullscreen);
  const scene = MOMENTS[moment.name];

  useEffect(() => {
    // Not the color of the theme: Wrapped, with its own, can be below it.
    const before = miniApp.headerColor();
    paintTelegram(scene.page);
    return () => {
      if (isHex(before)) paintTelegram(before);
    };
  }, [scene.page]);

  return createPortal(
    // Above the drawer it often comes from, which closes behind it.
    <Zap
      scene={scene}
      note={moment.note}
      onDone={onDone}
      className={cn(
        "z-90 fixed inset-0 pb-[env(safe-area-inset-bottom)]",
        isFullscreen && "pt-24"
      )}
    />,
    document.body
  );
};

/** Lives above the pages, so a moment survives leaving a form. */
const MomentProvider = ({ children }: { children: ReactNode }) => {
  const [moment, setMoment] = useState<Moment | null>(null);
  const [landingId, setLandingId] = useState<string>();
  const value = useMemo(
    () => ({
      show: setMoment,
      prepare: (name: MomentName) => preloadBanana(MOMENTS[name].banana),
      landingId,
      setLandingId,
    }),
    [landingId]
  );
  return (
    <MomentContext value={value}>
      {children}
      {moment && (
        <MomentScreen moment={moment} onDone={() => setMoment(null)} />
      )}
    </MomentContext>
  );
};

export default MomentProvider;
