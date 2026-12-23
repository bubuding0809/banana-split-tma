import { extractMobileNumber, isValidSgMobile } from "@/utils/paynow";
import { generatePayNowQRString } from "@/utils/paynow-qr";
import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";

interface PayNowQRProps {
  phoneNumber: string;
  amount: number;
  merchantName: string;
}

/**
 * Renders a PayNow QR code for the given phone number and amount.
 * Returns null if the phone number is not a valid SG mobile number.
 */
const PayNowQR = ({ phoneNumber, amount, merchantName }: PayNowQRProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [qrImageSrc, setQrImageSrc] = useState<string | null>(null);

  const qrString = generatePayNowQRString({
    mobileNumber: extractMobileNumber(phoneNumber),
    amount,
    merchantName: merchantName.slice(0, 25),
    editable: true,
  });

  // Generate the image source from the hidden canvas
  useEffect(() => {
    if (canvasRef.current && qrString) {
      setQrImageSrc(canvasRef.current.toDataURL("image/png"));
    }
  }, [qrString]);

  if (!isValidSgMobile(phoneNumber)) return null;
  if (!qrString) return null;

  const handleSave = async () => {
    if (!qrImageSrc) return;

    try {
      // Create a file from the base64 data
      const res = await fetch(qrImageSrc);
      const blob = await res.blob();
      const file = new File([blob], `paynow-${merchantName}.png`, {
        type: "image/png",
      });

      // Try the Web Share API first
      if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: "PayNow QR Code",
        });
        return;
      }
    } catch (error) {
      console.error("Error sharing via Web Share API:", error);
      // Fallback to standard download below
    }

    // Fallback: standard download
    const a = document.createElement("a");
    a.href = qrImageSrc;
    a.download = `paynow-${merchantName}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <Section>
      <SectionContent className="flex flex-col items-center px-6 pb-1.5 pt-5 text-center">
        {/* Only makes the image data URL. Large, so the saved file is sharp. */}
        <QRCodeCanvas
          value={qrString}
          size={500}
          level="M"
          includeMargin
          className="hidden"
          ref={canvasRef}
        />

        {/* An image, so a long press can save it */}
        {qrImageSrc ? (
          <img
            src={qrImageSrc}
            alt="PayNow QR code"
            width={200}
            height={200}
            className="rounded-[16px]"
          />
        ) : (
          <Skeleton className="size-[200px] rounded-[16px]" />
        )}

        <p className="text-footnote text-muted-foreground mt-3">
          Scan with any Singapore banking app to pay via PayNow
        </p>
        <Button
          variant="ghost"
          size="toolbar"
          disabled={!qrImageSrc}
          onClick={handleSave}
        >
          Save QR Code
        </Button>
      </SectionContent>
    </Section>
  );
};

export default PayNowQR;
