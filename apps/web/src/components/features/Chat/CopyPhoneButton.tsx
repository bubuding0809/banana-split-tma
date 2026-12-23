import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useEffect, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { useSnackbar } from "@repo/ui/components/snackbar";

const CopyPhoneButton = ({ phoneNumber }: { phoneNumber: string }) => {
  const { show } = useSnackbar();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 900);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    try {
      await navigator.clipboard.writeText(phoneNumber);
      hapticFeedback.notificationOccurred.ifAvailable("success");
      setCopied(true);
    } catch (error) {
      console.error("Failed to copy to clipboard:", error);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: "Failed to copy the number. Please try again." });
    }
  };

  return (
    <Button variant="secondary" disabled={copied} onClick={handleCopy}>
      {copied ? "✅ Copied" : "Copy Phone No. 📲"}
    </Button>
  );
};

export default CopyPhoneButton;
