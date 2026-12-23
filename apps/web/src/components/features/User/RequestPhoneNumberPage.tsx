import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import MessageScreen from "@/components/telegram/MessageScreen";
import { useRequestContact } from "@/hooks";
import { useBottomButton } from "@/hooks/useBottomButton";
import { trpc } from "@/utils/trpc";

/** Asked once. The app opens as soon as the answer is saved. */
const RequestPhoneNumberPage = () => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const { show } = useSnackbar();
  const { requestContactInfo, isLoading, error, isSupported } =
    useRequestContact();

  const utils = trpc.useUtils();
  const updateUser = trpc.user.updateUser.useMutation({
    onSuccess: (_, { phoneNumber }) => {
      utils.user.getUser.setData(
        { userId },
        (user) =>
          user && {
            ...user,
            phoneNumber: phoneNumber ?? user.phoneNumber,
            phoneNumberRequested: true,
          }
      );
      void utils.user.getUser.invalidate({ userId });
    },
  });

  const save = async (phoneNumber?: string) => {
    try {
      await updateUser.mutateAsync({
        userId,
        phoneNumber,
        phoneNumberRequested: true,
      });
    } catch (error) {
      console.error("Failed to save the phone number answer", error);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: "Could not save that", description: "Please try again." });
    }
  };
  const handleShare = async () => {
    const phoneNumber = await requestContactInfo();
    if (phoneNumber) await save(phoneNumber);
  };

  const busy = isLoading || updateUser.isPending;
  useBottomButton("main", {
    text: isSupported ? "Share phone number" : "Continue",
    shine: isSupported,
    visible: !busy,
    onClick: () => void (isSupported ? handleShare() : save()),
  });
  useBottomButton("secondary", {
    text: "Skip for now",
    position: "bottom",
    visible: isSupported && !busy,
    onClick: () => void save(),
  });

  if (busy)
    return (
      <LoadingScreen>
        {isLoading ? "Requesting contact info..." : "Updating your profile..."}
      </LoadingScreen>
    );
  return (
    <MessageScreen
      title={
        isSupported ? "📱 Share your phone number" : "📱 Phone number optional"
      }
      description={
        <>
          {isSupported ? "Share" : "We wanted"} your phone number so group
          members can easily access your contact info for payments via PayNow,
          PayLah, and more.
        </>
      }
    >
      {isSupported ? (
        error && (
          <p
            role="alert"
            className="text-callout text-destructive mx-8 text-center"
          >
            Your phone number was not shared. You can try again or skip.
          </p>
        )
      ) : (
        <p className="text-callout text-muted-foreground mx-8 text-center">
          Your version of Telegram doesn&apos;t support contact sharing.
        </p>
      )}
    </MessageScreen>
  );
};

export default RequestPhoneNumberPage;
