import { useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Steps } from "@repo/ui/components/steps";

const STEPS = ["Amount", "Paid by", "Split"];

export default function Example() {
  const [current, setCurrent] = useState(0);
  return (
    <div className="grid gap-6 p-4">
      <Steps steps={STEPS} current={current} />
      <Button onClick={() => setCurrent((current + 1) % STEPS.length)}>
        Continue
      </Button>
    </div>
  );
}
