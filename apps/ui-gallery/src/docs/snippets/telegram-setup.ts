import {
  backButton,
  init,
  mainButton,
  miniApp,
  secondaryButton,
  themeParams,
} from "@telegram-apps/sdk-react";

init();
backButton.mount();
mainButton.mount();
secondaryButton.mount();
themeParams.mount();
miniApp.mount.ifAvailable();
