import { createFileRoute } from "@tanstack/react-router";
import HomePage from "@/components/features/Home/HomePage";

// The public website. Telegram opens the app at /home.
export const Route = createFileRoute("/")({ component: HomePage });
