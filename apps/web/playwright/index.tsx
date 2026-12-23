import { beforeMount } from "@playwright/experimental-ct-react/hooks";
import React from "react";
import "../src/index.css";

beforeMount(async ({ App }) => {
  return <App />;
});
