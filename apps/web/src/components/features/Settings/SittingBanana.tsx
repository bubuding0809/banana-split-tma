import { useState } from "react";
import Banana from "@repo/wrapped/Banana";
import still from "@/assets/banana-sparkly.webp";
import { cn } from "@/utils/cn";

/** Banana, for on top of a card. A still picture until the moving one is there. */
const SittingBanana = ({ className }: { className?: string }) => {
  const [moving, setMoving] = useState(false);
  return (
    <div className={cn("relative h-24 w-[86px] flex-none", className)}>
      <img src={still} alt="" className={cn("h-full", moving && "invisible")} />
      {/* The animation has some space around it. The picture has none. */}
      <Banana
        name="sparkly-eyes"
        className="absolute -left-[7.4px] -top-[9.7px] size-[106px]"
        onReady={() => setMoving(true)}
      />
    </div>
  );
};

export default SittingBanana;
