import "@repo/wrapped/text.css";
import "@repo/wrapped/title.css";
import "@repo/wrapped/hand.css";
import "@repo/wrapped/wrapped.css";
import "./door.css";
import { useEffect, useRef, useState } from "react";
import {
  hapticFeedback,
  initData,
  openTelegramLink,
  requestWriteAccess,
  themeParams,
  useSignal,
  viewport,
} from "@telegram-apps/sdk-react";
import Banana, { type BananaName, preloadBanana } from "@repo/wrapped/Banana";
import { at, fitted, u } from "@repo/wrapped/parts";
import { cn } from "@/utils/cn";
import { paintTelegram } from "@/utils/paintTelegram";
import { leave } from "./leave";

const CORAL = "#ff5a3c";
const PAPER = "#fffdf3";
/** How long the name tag stays, and how long of it with the stamp. */
const TAG_MS = 2600;
const STAMP_MS = 1300;
/** Not every way back from a chat tells the page that it is seen again. */
const LOOK_MS = 2500;

type Step = "hi" | "ask" | "no" | "stillNo" | "chat" | "oops" | "in";

/** One screen. Only these parts of it change. */
const STEPS: Record<
  Step,
  { mark: "!" | "?"; banana: BananaName; line?: string; button?: string }
> = {
  hi: { mark: "!", banana: "sparkly-eyes", button: "Hi Banana!" },
  ask: {
    mark: "!",
    banana: "sparkly-eyes",
    line: "Allow Banana to interact with you",
    button: "Allow",
  },
  no: {
    mark: "?",
    banana: "peeling-mask-off",
    line: "Please let me interact with you?",
    button: "Try again",
  },
  stillNo: {
    mark: "?",
    banana: "sarcasm-sign",
    line: "Pretty, pretty please?",
    button: "Try again",
  },
  chat: {
    mark: "!",
    banana: "sparkly-eyes",
    line: "Say hi in the chat to get in",
    button: "Open the chat",
  },
  oops: {
    mark: "?",
    banana: "sparkly-eyes",
    line: "That didn’t go through",
    button: "Try again",
  },
  in: { mark: "!", banana: "confetti" },
};

/** Fades out what it said, and then in what it says now. */
const Words = ({ children }: { children: string }) => {
  const [shown, setShown] = useState(children);
  const changes = shown !== children;
  useEffect(() => {
    if (!changes) return;
    const timer = setTimeout(() => setShown(children), 130);
    return () => clearTimeout(timer);
  }, [changes, children]);
  return (
    <span className="door-swap block" data-out={changes || undefined}>
      {shown}
    </span>
  );
};

/** The new face comes in over the old one, once it has loaded. */
const Faces = ({ name }: { name: BananaName }) => {
  const [faces, setFaces] = useState([name]);
  const [ready, setReady] = useState([name]);
  const [shown, setShown] = useState(name);
  if (!faces.includes(name)) setFaces([...faces, name]);
  if (shown !== name && ready.includes(name)) setShown(name);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFaces([shown]);
      setReady([shown]);
    }, 450);
    return () => clearTimeout(timer);
  }, [shown]);

  return faces.map((face) => (
    <div
      key={face}
      data-banana={face === shown || undefined}
      data-out={face !== shown || undefined}
      className="door-face absolute"
      // These two lean to the right.
      style={at({
        l: face === "peeling-mask-off" || face === "sarcasm-sign" ? -4 : 0,
        t: 0,
        w: 94,
      })}
    >
      <Banana
        name={face}
        className=""
        onReady={() => setReady((all) => [...all, face])}
      />
    </div>
  ));
};

const Intro = () => (
  <div
    className="wr-hand wr-up absolute"
    style={at(
      { l: 13, t: 113, w: 74, size: 7.6, turn: -2, delay: 0.1 },
      {
        padding: "0.55em 0.6em 0.6em",
        background: PAPER,
        lineHeight: 1.1,
        boxShadow: `0 ${u(1.4)} 0 rgb(0 0 0 / 0.22)`,
      }
    )}
  >
    <p style={{ color: "#1240c4", fontSize: "1.25em" }}>I am Banana!</p>
    {[
      ["🍜", "You log a bill"],
      ["✂️", "I split it"],
      ["🤝", "You settle up"],
    ].map(([emoji, text]) => (
      <p key={text} className="mt-[0.32em] flex gap-[0.5em] whitespace-nowrap">
        <span aria-hidden>{emoji}</span>
        {text}
      </p>
    ))}
  </div>
);

const NameTag = ({ name, isIn }: { name: string; isIn: boolean }) => (
  <>
    <div
      data-goes
      className="wr-hand wr-up text-center"
      style={at(
        { l: 13, t: 114, w: 74, turn: -4, delay: 0.15 },
        { background: PAPER }
      )}
    >
      <div
        className="wr-fat"
        style={{
          background: "#1240c4",
          color: PAPER,
          fontSize: u(10),
          lineHeight: 1.1,
          padding: "0.35em 0 0.3em",
        }}
      >
        HELLO
        <p
          style={{
            font: '800 0.42em/1.3 "Figtree Variable", system-ui, sans-serif',
          }}
        >
          my name is
        </p>
      </div>
      <p
        className="truncate"
        style={{
          height: u(28),
          fontSize: u(fitted(name, 20, 68)),
          lineHeight: u(26),
        }}
      >
        {name}
      </p>
    </div>
    {isIn && (
      <p
        data-goes
        role="status"
        className="wr-fat wr-stamp whitespace-nowrap text-center"
        style={at(
          { l: 44, t: 164, w: 52, size: 10, turn: -8 },
          {
            border: "0.14em solid #d7263d",
            borderRadius: "0.3em",
            background: PAPER,
            color: "#d7263d",
            padding: "0.25em 0.1em 0.3em",
          }
        )}
      >
        You’re in!
      </p>
    )}
  </>
);

interface DoorProps {
  /** They did not have Banana's welcome yet. */
  isNew: boolean;
  /** The bot can message them already, so there is nothing to ask. */
  isAllowed: boolean;
  /** The server says that they can come in. */
  isIn: boolean;
  /** The page behind this colors Telegram's bars by itself. */
  hasOwnColors?: boolean;
  /** Has the server find out. Resolves to whether they can come in. */
  onEnter: () => Promise<boolean>;
  /** Looks again. Resolves to whether that worked. */
  onCheck: () => Promise<boolean>;
  onLeft: () => void;
}

/** Banana at the door, until they let the bot message them. */
const Door = ({
  isNew,
  isAllowed,
  isIn,
  hasOwnColors,
  onEnter,
  onCheck,
  onLeft,
}: DoorProps) => {
  // Not anymore once they are in, but the poster is still the same one.
  const [hasIntro] = useState(isNew);
  const isFullscreen = useSignal(viewport.isFullscreen);
  const themeColor = useSignal(themeParams.secondaryBackgroundColor);
  const name = useSignal(initData.user)?.firstName || "you";
  const [step, setStep] = useState<Step>(isNew ? "hi" : "ask");
  const [visitsChat, setVisitsChat] = useState(false);
  const poster = useRef<HTMLDivElement>(null);
  const askedAt = useRef(0);
  const tagSince = useRef(0);
  const isLeaving = useRef(false);

  // They started the bot in its chat, or on another phone.
  if (isIn && step !== "in") setStep("in");
  const { mark, banana, line, button } = STEPS[step];

  useEffect(() => {
    paintTelegram(CORAL);
    preloadBanana("peeling-mask-off");
    preloadBanana("confetti");
  }, []);
  useEffect(() => {
    if (step === "no") preloadBanana("sarcasm-sign");
    if (step === "in") {
      tagSince.current = Date.now();
      hapticFeedback.notificationOccurred.ifAvailable("success");
    }
  }, [step]);

  const latest = useRef({ onCheck, onLeft, themeColor });
  useEffect(() => {
    latest.current = { onCheck, onLeft, themeColor };
  });

  // Back from the chat, they come in by themselves.
  useEffect(() => {
    if (!visitsChat || isIn) return;
    const look = () => {
      if (document.visibilityState === "visible") void latest.current.onCheck();
    };
    const timer = setInterval(look, LOOK_MS);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [visitsChat, isIn]);

  const goIn = async () => {
    if (isLeaving.current || !poster.current) return;
    isLeaving.current = true;
    const { themeColor } = latest.current;
    if (themeColor && !hasOwnColors) paintTelegram(themeColor);
    // Decoration never keeps anybody out.
    await leave(poster.current).catch(() => {});
    latest.current.onLeft();
  };
  const goInRef = useRef(goIn);
  useEffect(() => {
    if (!isIn) return;
    const spent = Date.now() - tagSince.current;
    const timer = setTimeout(
      () => void goInRef.current(),
      Math.max(STAMP_MS, TAG_MS - spent)
    );
    return () => clearTimeout(timer);
  }, [isIn]);

  const enter = async () => {
    setStep("in");
    try {
      if (!(await onEnter())) return setStep("chat");
      if (!(await onCheck())) setStep("oops");
    } catch {
      setStep("oops");
    }
  };

  const ask = async () => {
    // Telegram's own popup takes a moment to come.
    if (Date.now() - askedAt.current < 1500) return;
    askedAt.current = Date.now();
    try {
      // Throws in old versions of Telegram. Also when it is still asking, so
      // when the popup never came, a second tap leads to the chat.
      const status = await requestWriteAccess();
      askedAt.current = 0;
      if (status === "allowed") return void enter();
      hapticFeedback.notificationOccurred.ifAvailable("warning");
      setStep((now) => (now === "no" || now === "stillNo" ? "stillNo" : "no"));
    } catch {
      setStep("chat");
    }
  };

  const press = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    if (step === "hi" && !isAllowed) setStep("ask");
    else if (step === "hi" || step === "oops") void enter();
    else if (step === "chat") {
      setVisitsChat(true);
      openTelegramLink(
        `${import.meta.env.VITE_TELEGRAM_BOT_DEEP_LINK}?start=register`
      );
    } else void ask();
  };

  return (
    <div
      ref={poster}
      className={cn(
        "wr z-100 fixed inset-0 pb-[env(safe-area-inset-bottom)]",
        isFullscreen ? "pt-26" : "pt-4"
      )}
      style={{ backgroundColor: CORAL }}
      // The name tag needs no waiting for, once the server is done.
      onClick={() => isIn && void goIn()}
    >
      <div className="wr-frame">
        <div className="wr-stage">
          <h1
            data-goes
            aria-label={`Hey${mark}`}
            className="wr-fat whitespace-nowrap text-center"
            style={at({ l: 0, t: 10, w: 100, size: 41 }, { color: PAPER })}
          >
            Hey
            <span className="inline-block w-[0.36em] -indent-[0.03em]">
              <Words>{mark}</Words>
            </span>
          </h1>
          <div
            aria-hidden
            className="wr-up"
            style={at({ l: 3, t: 33, w: 94, h: 94 })}
          >
            <Faces name={banana} />
          </div>
          <div
            data-goes
            className="wr-floor"
            style={{ height: u(72), bottom: 0, background: "#c93018" }}
          />
          <p
            data-goes
            aria-live="polite"
            className="wr-fat text-balance"
            style={at({ l: 7, t: 128, w: 88, size: 12 }, { color: PAPER })}
          >
            <Words>{line ?? ""}</Words>
          </p>
          {hasIntro && (
            <div
              aria-hidden={step !== "hi"}
              className="door-swap inset-0"
              data-out={step !== "hi" || undefined}
            >
              <Intro />
            </div>
          )}
          {step === "in" && <NameTag name={name} isIn={isIn} />}
          {button && (
            <button
              type="button"
              onClick={press}
              className="wr-button"
              style={at({ b: 9, w: 56 }, { paddingInline: 0 })}
            >
              <Words>{button}</Words>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Door;
