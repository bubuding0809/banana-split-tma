import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { Check } from "lucide-react";
import Banana from "@repo/wrapped/Banana";
import {
  Banner,
  BannerClose,
  BannerContent,
  BannerDescription,
  BannerTitle,
} from "@repo/ui/components/banner";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useRequestContact } from "@/hooks";
import { useSaveUser } from "@/hooks/useSaveSettings";
import { trpc } from "@/utils/trpc";

interface PayNowRowProps {
  /** A friend had the bot ask, so it is there even after they closed it. */
  wasAsked?: boolean;
}

/** Offers to add a number, so that friends can scan and pay. */
const PayNowRow = ({ wasAsked = false }: PayNowRowProps) => {
  const navigate = useNavigate();
  const userId = useSignal(initData.user)?.id ?? 0;
  const { data: me } = trpc.user.getUser.useQuery(
    { userId },
    { enabled: userId > 0 }
  );
  const save = useSaveUser(userId);
  const { requestContactInfo, isLoading, isSupported } = useRequestContact();
  const [state, setState] = useState<"added" | "closed" | null>(null);

  const isWanted =
    !!me && !me.phoneNumber && (wasAsked || !me.phoneNumberRequested);
  if (state === "closed" || (!state && !isWanted)) return null;
  if (!isSupported && !wasAsked) return null;

  const add = async () => {
    // That page says why it does not work.
    if (!isSupported)
      return void navigate({
        to: "/chat/$chatId/settings/account",
        params: { chatId: String(userId) },
      });
    const phoneNumber = await requestContactInfo();
    if (!phoneNumber) return;
    setState("added");
    save.mutate(
      { userId, phoneNumber, phoneNumberRequested: true },
      { onError: () => setState(null) }
    );
  };
  const close = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    setState("closed");
    save.mutate(
      { userId, phoneNumberRequested: true },
      { onError: () => setState(null) }
    );
  };

  const isAdded = state === "added";
  return (
    <Section className="mb-4">
      <SectionContent>
        <Banner className="relative items-center py-2.5">
          <span data-lands="banana" aria-hidden className="size-11 flex-none">
            <Banana name="cash" className="size-full" />
          </span>
          <BannerContent
            role={isAdded ? "status" : undefined}
            key={String(isAdded)}
            className="starting:opacity-0 transition-opacity duration-300"
          >
            <BannerTitle>
              {isAdded ? (
                "Number added"
              ) : (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void add()}
                  // The whole row, up to the button that closes it.
                  className="focus-visible:after:ring-primary/60 text-left outline-none after:absolute after:inset-y-0 after:left-0 after:right-12 focus-visible:after:ring-2"
                >
                  Get paid by PayNow
                </button>
              )}
            </BannerTitle>
            <BannerDescription className={isAdded ? undefined : "text-primary"}>
              {isAdded ? "Friends can scan to pay" : "Add your number"}
            </BannerDescription>
          </BannerContent>
          {isAdded ? (
            <span className="grid size-11 flex-none place-items-center">
              <Check aria-hidden className="text-success size-6" />
            </span>
          ) : (
            <BannerClose onClick={close} className="my-0" />
          )}
        </Banner>
      </SectionContent>
    </Section>
  );
};

export default PayNowRow;
