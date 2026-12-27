import { useSignal, viewport } from "@telegram-apps/sdk-react";
import { type ReactNode, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { preloadBanana } from "@repo/wrapped/Banana";
import Zap from "@repo/wrapped/Zap";
import { cn } from "@/utils/cn";
import ExpenseLanding from "./ExpenseLanding";
import {
  type Landing,
  type Moment,
  MomentContext,
  type MomentName,
  MOMENTS,
} from "./useMoment";
import { useTelegramColor } from "./useTelegramColor";

const MomentScreen = ({
  moment,
  onDone,
}: {
  moment: Moment;
  onDone: () => void;
}) => {
  const isFullscreen = useSignal(viewport.isFullscreen);
  const scene = MOMENTS[moment.name];

  useTelegramColor(scene.page);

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
  const [landing, setLanding] = useState<Landing | null>(null);
  const [missed, setMissed] = useState(false);
  const landingId = landing?.id;
  const value = useMemo(
    () => ({
      show: setMoment,
      prepare: (name: MomentName) => preloadBanana(MOMENTS[name].banana),
      land: (next: Landing) => {
        setMissed(false);
        setLanding(next);
      },
      landingId,
      missLanding: () => setMissed(true),
    }),
    [landingId]
  );
  return (
    <MomentContext value={value}>
      {children}
      {moment && (
        <MomentScreen moment={moment} onDone={() => setMoment(null)} />
      )}
      {landing && (
        <ExpenseLanding
          key={landing.id}
          landing={landing}
          missed={missed}
          onDone={() => setLanding(null)}
        />
      )}
    </MomentContext>
  );
};

export default MomentProvider;
