import { useEffect, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { useLaunchParams } from "@telegram-apps/sdk-react";
import { useStartParams } from "@/hooks";
import { useMyGroups } from "../useMyGroups";
import { groupOf, isMe } from "./pages";
import { sawItAnywhere, sawItHere } from "./seen";
import { startTour } from "./tour";

/** Starts the walkthrough as soon as they are at a page that it is about. */
const Starter = () => {
  const { pathname } = useLocation();
  const groups = useMyGroups().data?.groups.length ?? 0;
  const isReady = groups > 0 && (isMe(pathname) || !!groupOf(pathname));

  useEffect(() => {
    // It can have been started from the settings in the meantime.
    if (isReady && !sawItHere()) startTour();
  }, [isReady]);
  return null;
};

/**
 * Shows people around once, the first time they just open the app. Who comes
 * for an expense, or anything else a link leads to, is left alone until later.
 */
const FirstVisit = () => {
  const { startParam } = useLaunchParams();
  const params = useStartParams();
  const isJustOpened = !startParam || (!!params && !params.entity_id);
  const [isFirst, setFirst] = useState(false);

  useEffect(() => {
    if (!isJustOpened) return;
    let gone = false;
    void sawItAnywhere().then((saw) => gone || setFirst(!saw));
    return () => {
      gone = true;
    };
  }, [isJustOpened]);

  return isFirst && <Starter />;
};

export default FirstVisit;
