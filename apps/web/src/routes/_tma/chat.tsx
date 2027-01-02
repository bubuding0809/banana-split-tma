import { Fragment } from "react";
import { Outlet, createFileRoute } from "@tanstack/react-router";
import Gate from "@/components/features/Onboarding/Gate";
import Tour from "@/components/features/Spaces/tour/Tour";
import usePicturesSlot from "@/components/features/Spaces/usePicturesSlot";
import { useStartParams } from "@/hooks";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_tma/chat")({
  component: ChatIndexRoute,
});

function ChatIndexRoute() {
  const { chat_id } = useStartParams() ?? {};
  trpc.chat.getChat.usePrefetchQuery({ chatId: chat_id ?? 0 });

  const hasPicturesUp = usePicturesSlot();

  return (
    <Gate>
      <Fragment key={hasPicturesUp ? "up" : "beside"}>
        <Outlet />
      </Fragment>
      <Tour />
    </Gate>
  );
}
