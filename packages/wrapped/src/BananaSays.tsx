import "@fontsource/gaegu/latin-700.css";
import "./wrapped.css";
import Banana, { type BananaName } from "./Banana";

/** Banana next to a piece of paper with one line on it. */
const BananaSays = ({
  banana,
  text,
  className,
}: {
  banana: BananaName;
  text: string;
  className?: string;
}) => (
  <div className={`flex items-center gap-1 ${className ?? ""}`}>
    {/* A size of its own, so nothing moves when the sticker arrives. */}
    <Banana
      key={banana}
      name={banana}
      className="size-24 flex-none [@media(max-height:700px)]:size-16"
    />
    <p
      key={text}
      className="wr-hand -rotate-1 bg-[#fffdf3] px-4 py-2.5 text-[24px] leading-tight text-[#1c1606] shadow-[0_1px_6px_rgb(0_0_0/0.08)] motion-safe:[animation:wr-says_0.25s_ease-out] [@media(max-height:700px)]:py-1.5 [@media(max-height:700px)]:text-[20px]"
    >
      {text}
    </p>
  </div>
);

export default BananaSays;
