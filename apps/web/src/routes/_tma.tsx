import { Outlet, createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import {
  backButton,
  initData,
  init as initTma,
  mainButton,
  miniApp,
  retrieveLaunchParams,
  secondaryButton,
  themeParams,
  useLaunchParams,
  useSignal,
  viewport,
} from "@telegram-apps/sdk-react";
import { Subheadline } from "@telegram-apps/telegram-ui";
import { useEffect } from "react";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { cn } from "@/utils/cn";
import { z } from "zod";

export const Route = createFileRoute("/_tma")({
  component: LayoutComponent,
  validateSearch: zodValidator(
    z.object({
      title: z.string().catch("🍌 Banana Splitz"),
    })
  ),
});

// Initialize telegram mini app sdk
try {
  initTma();
} catch (err) {
  console.error(err);
}

const NON_MOBILE_PLATFORMS = ["macos", "tdesktop", "weba", "web", "webk"];

function LayoutComponent() {
  const { title } = Route.useSearch();
  const isFullScreen = useSignal(viewport.isFullscreen);
  const isViewPortMounted = useSignal(viewport.isMounted);
  const launchParams = useLaunchParams();
  const isMiniAppMounted = useSignal(miniApp.isMounted);
  const pageColor = useSignal(themeParams.secondaryBackgroundColor);

  // Try to fullscreen the viewport when the component mounts
  useEffect(() => {
    if (
      isViewPortMounted &&
      !isFullScreen &&
      !NON_MOBILE_PLATFORMS.includes(launchParams.platform)
    ) {
      viewport.requestFullscreen();
    }
  }, [isFullScreen, isViewPortMounted, launchParams.platform]);

  // Mount Telegram Mini App components
  useEffect(() => {
    // Ensure initData is properly restored
    initData.restore();

    // Mount required tma components. Each `mount()` call is guarded
    // because React 19 StrictMode double-invokes this effect in dev —
    // the second pass hits a still-mounting / already-mounted SDK
    // component and throws "already mounting".
    if (!mainButton.isMounted()) mainButton.mount();
    if (!secondaryButton.isMounted()) secondaryButton.mount();
    if (!viewport.isMounted() && !viewport.isMounting())
      void viewport.mount().catch(() => {
        /* another mount call won the race — harmless */
      });
    if (!themeParams.isMounted()) themeParams.mount();
    if (!backButton.isMounted()) backButton.mount();
    if (!miniApp.isMounted()) miniApp.mount.ifAvailable();

    return () => {
      mainButton.unmount();
      secondaryButton.unmount();
      viewport.unmount();
      themeParams.unmount();
      backButton.unmount();
    };
  }, []);

  useEffect(() => {
    if (!isMiniAppMounted || !pageColor) return;
    // In full screen, Telegram for iOS draws the clock and battery white unless
    // the header has an exact color. A key such as "bg_color" is not enough.
    if (
      miniApp.setHeaderColor.isAvailable() &&
      miniApp.setHeaderColor.supports.rgb()
    )
      miniApp.setHeaderColor(pageColor);
    // Shows behind Telegram's own buttons. New versions of Telegram for iOS
    // have no bar there and show the background.
    miniApp.setBackgroundColor.ifAvailable(pageColor);
    miniApp.setBottomBarColor.ifAvailable(pageColor);
  }, [pageColor, isMiniAppMounted]);

  // Add css classes to enable sticky mode (Prevent downwards scroll closure)
  useEffect(() => {
    const enableSticky = () => {
      const lp = retrieveLaunchParams();

      // Some versions of Telegram don't need the classes above.
      if (NON_MOBILE_PLATFORMS.includes(lp.platform)) {
        return;
      }

      document.body.classList.add("mobile-body");
      document.getElementById("wrap")?.classList.add("mobile-wrap");
      document.getElementById("content")?.classList.add("mobile-content");
    };

    // Enable sticky mode
    enableSticky();
  }, []);

  return (
    <div id="wrap">
      <div id="content">
        {(title || isFullScreen) && (
          <div className={cn("relative z-20", isFullScreen && "h-24")}>
            <div className="flex h-full items-center justify-center pt-12">
              {/* Pages on @repo/ui set the color. Others inherit AppRoot's. */}
              <Subheadline
                weight="1"
                style={{ color: "var(--screen-title-color, inherit)" }}
              >
                {title}
              </Subheadline>
            </div>
          </div>
        )}
        <SnackbarProvider>
          <Outlet />
        </SnackbarProvider>
      </div>
    </div>
  );
}
