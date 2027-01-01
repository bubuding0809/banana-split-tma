import { expect, it, vi } from "vitest";
import { useLeaveToChat } from "./useLeaveToChat";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));

it("goes back to the group it was in, however the app was opened", () => {
  useLeaveToChat(-100)({ title: "" });
  expect(navigate).toHaveBeenLastCalledWith({
    to: "/chat/$chatId",
    params: { chatId: "-100" },
    search: { title: "" },
  });
  useLeaveToChat(7)({ title: "" });
  expect(navigate).toHaveBeenLastCalledWith({
    to: "/chat",
    search: { title: "" },
  });
});
