import payNowLogo from "@/assets/paynow-logo.svg";
import { extractMobileNumber, isValidSgMobile } from "@/utils/paynow";
import { generatePayNowQRString } from "@/utils/paynow-qr";
import { isSignificantAmount } from "@/utils/financial";
import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";

const PAYNOW_PURPLE = "#7C1A78";
/**
 * Share of the QR code's width. Tested with four QR readers at level M: at 0.2
 * one of them could no longer read the code, so check before making it bigger.
 */
const LOGO_WIDTH = 0.16;

/** Draws the PayNow logo on a white box in the middle of the QR code. */
function drawLogo(canvas: HTMLCanvasElement, logo: HTMLImageElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const width = canvas.width * LOGO_WIDTH;
  const height = width * (logo.naturalHeight / logo.naturalWidth);
  const x = (canvas.width - width) / 2;
  const y = (canvas.height - height) / 2;
  const padding = canvas.width * 0.015;

  ctx.save();
  // QRCodeCanvas leaves its own scale on the context
  ctx.resetTransform();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(
    x - padding,
    y - padding,
    width + padding * 2,
    height + padding * 2
  );
  ctx.drawImage(logo, x, y, width, height);
  ctx.restore();
}

interface PayNowQRProps {
  phoneNumber: string;
  amount: number;
  merchantName: string;
}

/**
 * Renders a PayNow QR code for the given phone number and amount.
 * Returns null if the phone number is not a valid SG mobile number, or if there
 * is nothing to pay: the QR code spec does not allow an amount of 0.00.
 */
const PayNowQR = ({ phoneNumber, amount, merchantName }: PayNowQRProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [qrImageSrc, setQrImageSrc] = useState<string | null>(null);

  const qrString = generatePayNowQRString({
    mobileNumber: extractMobileNumber(phoneNumber),
    amount,
    merchantName,
    editable: true,
  });

  const canShow = isValidSgMobile(phoneNumber) && isSignificantAmount(amount);

  // Add the logo to the hidden canvas, then make the image from it
  useEffect(() => {
    if (!canShow) return;

    let cancelled = false;
    setQrImageSrc(null);

    const finish = (logo?: HTMLImageElement) => {
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      if (logo) drawLogo(canvas, logo);
      setQrImageSrc(canvas.toDataURL("image/png"));
    };

    const logo = new Image();
    logo.onload = () => finish(logo);
    // Still a working QR code without the logo
    logo.onerror = () => finish();
    logo.src = payNowLogo;

    return () => {
      cancelled = true;
    };
  }, [qrString, canShow]);

  if (!canShow) return null;

  const handleSave = async () => {
    if (!qrImageSrc) return;

    try {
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
          marginSize={4}
          fgColor={PAYNOW_PURPLE}
          className="hidden"
          ref={canvasRef}
        />

        {/* An image, so a long press can save it */}
        {qrImageSrc ? (
          <img
            src={qrImageSrc}
            alt="PayNow QR code"
            width={240}
            height={240}
            className="rounded-[16px]"
          />
        ) : (
          <Skeleton className="size-[240px] rounded-[16px]" />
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
