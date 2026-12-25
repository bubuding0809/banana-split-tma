import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@dko/trpc";

export type Person =
  inferRouterOutputs<AppRouter>["admin"]["wrapList"]["people"][number];

export const personName = ({
  firstName,
  lastName,
}: Pick<Person, "firstName" | "lastName">) =>
  [firstName, lastName].filter(Boolean).join(" ");

/** Still has something to get: the message, or at least the banner. */
export const isWaiting = ({ message, canMessage, releasedAt }: Person) =>
  message !== "sent" && (canMessage || !releasedAt);

export const willMessage = (person: Person) =>
  person.canMessage && person.message !== "sent";

export const statusLabel = ({ message, canMessage, releasedAt }: Person) => {
  if (message === "sent") return "Sent";
  if (message === "failed") return "Message failed";
  if (releasedAt) return "Banner only";
  return canMessage ? "Not sent" : "Not sent, can't be messaged";
};
