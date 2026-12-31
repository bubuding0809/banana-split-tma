import { describe, it, expect, vi } from "vitest";
import { transferCommands } from "./transfer.js";

vi.mock("../output.js", () => ({
  success: vi.fn((data) => data),
  error: vi.fn((code, message) => ({ code, message })),
  run: vi.fn(async (cmd, fn) => {
    try {
      return await fn();
    } catch (err: any) {
      return { code: "api_error", message: err.message };
    }
  }),
}));

vi.mock("../scope.js", () => ({
  resolveChatId: vi.fn(async (_trpc, chatId) =>
    chatId ? Number(chatId) : 12345
  ),
}));

// Who may do what is tested in own-debts.test.ts.
vi.mock("../caller.js", async (original) => ({
  ...(await original<typeof import("../caller.js")>()),
  getCallerId: async () => null,
  resolveCreatorId: async (_trpc: unknown, id?: number) => id,
  assertCallerIsParty: async () => {},
  getAccessibleChat: (
    trpc: { chat: { getChat: { query: (input: unknown) => unknown } } },
    chatId: number
  ) => trpc.chat.getChat.query({ chatId }),
}));

describe("transfer commands", () => {
  it("list-transfers calls trpc.debtTransfer.getAllByChat", async () => {
    const cmd = transferCommands.find((c) => c.name === "list-transfers");
    const queryMock = vi.fn().mockResolvedValue([]);
    const trpcMock = {
      debtTransfer: { getAllByChat: { query: queryMock } },
    } as any;

    await cmd?.execute({ "chat-id": "111" }, trpcMock);

    expect(queryMock).toHaveBeenCalledWith({ chatId: 111 });
  });

  it("delete-transfer fails when --transfer-id is missing", async () => {
    const cmd = transferCommands.find((c) => c.name === "delete-transfer");
    const trpcMock = {} as any;

    expect(await cmd?.execute({}, trpcMock)).toMatchObject({
      code: "missing_option",
      message: "--transfer-id is required",
    });
  });

  it("delete-transfer calls trpc.debtTransfer.deleteTransfer with the id", async () => {
    const cmd = transferCommands.find((c) => c.name === "delete-transfer");
    const mutateMock = vi.fn().mockResolvedValue({ success: true });
    const trpcMock = {
      debtTransfer: { deleteTransfer: { mutate: mutateMock } },
    } as any;

    await cmd?.execute({ "transfer-id": "tr-123" }, trpcMock);

    expect(mutateMock).toHaveBeenCalledWith({ transferId: "tr-123" });
  });
});

describe("transfer commands (create)", () => {
  it("create-transfer fails when required options are missing", async () => {
    const cmd = transferCommands.find((c) => c.name === "create-transfer");
    const trpcMock = {} as any;

    expect(await cmd?.execute({}, trpcMock)).toMatchObject({
      code: "missing_option",
      message: "--from-chat-id is required",
    });

    expect(
      await cmd?.execute({ "from-chat-id": "100" }, trpcMock)
    ).toMatchObject({
      code: "missing_option",
      message: "--to-chat-id is required",
    });

    expect(
      await cmd?.execute(
        { "from-chat-id": "100", "to-chat-id": "200" },
        trpcMock
      )
    ).toMatchObject({
      code: "missing_option",
      message: "--debtor-id is required",
    });

    expect(
      await cmd?.execute(
        { "from-chat-id": "100", "to-chat-id": "200", "debtor-id": "2" },
        trpcMock
      )
    ).toMatchObject({
      code: "missing_option",
      message: "--creditor-id is required",
    });

    expect(
      await cmd?.execute(
        {
          "from-chat-id": "100",
          "to-chat-id": "200",
          "debtor-id": "2",
          "creditor-id": "3",
        },
        trpcMock
      )
    ).toMatchObject({
      code: "missing_option",
      message: "--amount is required",
    });
  });

  it("create-transfer calls trpc.debtTransfer.createTransfer with parsed args", async () => {
    const cmd = transferCommands.find((c) => c.name === "create-transfer");
    const mutateMock = vi.fn().mockResolvedValue({ id: "transfer-1" });
    const trpcMock = {
      debtTransfer: { createTransfer: { mutate: mutateMock } },
    } as any;

    await cmd?.execute(
      {
        "from-chat-id": "100",
        "to-chat-id": "200",
        "debtor-id": "2",
        "creditor-id": "3",
        amount: "71.79",
        currency: "SGD",
        description: "Trip consolidation",
      },
      trpcMock
    );

    expect(mutateMock).toHaveBeenCalledWith({
      sourceChatId: 100,
      targetChatId: 200,
      debtorId: 2,
      creditorId: 3,
      amount: 71.79,
      currency: "SGD",
      description: "Trip consolidation",
    });
  });

  it("create-transfer omits optional currency/description when not provided", async () => {
    const cmd = transferCommands.find((c) => c.name === "create-transfer");
    const mutateMock = vi.fn().mockResolvedValue({ id: "transfer-2" });
    const trpcMock = {
      debtTransfer: { createTransfer: { mutate: mutateMock } },
    } as any;

    await cmd?.execute(
      {
        "from-chat-id": "100",
        "to-chat-id": "200",
        "debtor-id": "2",
        "creditor-id": "3",
        amount: "10",
      },
      trpcMock
    );

    expect(mutateMock).toHaveBeenCalledWith({
      sourceChatId: 100,
      targetChatId: 200,
      debtorId: 2,
      creditorId: 3,
      amount: 10,
      currency: undefined,
      description: undefined,
    });
  });
});

describe("combine debts", () => {
  const command = (name: string) =>
    transferCommands.find((c) => c.name === name)!;
  const last = { batchId: "b1", count: 2, canUndo: true };
  const make = () => {
    const calls = {
      getCombinePlan: vi.fn().mockResolvedValue({ planId: "p", parts: [] }),
      getCombined: vi.fn().mockResolvedValue(last),
      combineDebts: vi.fn().mockResolvedValue({ batchId: "b1", count: 2 }),
      undoCombine: vi.fn().mockResolvedValue({ undone: 2 }),
    };
    const trpc = {
      debtTransfer: {
        getCombinePlan: { query: calls.getCombinePlan },
        getCombined: { query: calls.getCombined },
        combineDebts: { mutate: calls.combineDebts },
        undoCombine: { mutate: calls.undoCombine },
      },
    } as any;
    return { calls, trpc };
  };

  it("only reads for a plan, and has what was combined last", async () => {
    const { calls, trpc } = make();
    expect(await command("get-combine-plan").execute({}, trpc)).toEqual({
      planId: "p",
      parts: [],
      lastCombine: last,
    });
    await command("get-combine-plan").execute({ "user-id": "7" }, trpc);
    expect(calls.getCombinePlan).toHaveBeenLastCalledWith({
      counterpartyUserId: 7,
    });
    expect(calls.combineDebts).not.toHaveBeenCalled();
    expect(
      await command("get-combine-plan").execute({ "user-id": "sam" }, trpc)
    ).toMatchObject({ code: "invalid_option" });
  });

  it("combines nothing without a plan", async () => {
    const { calls, trpc } = make();
    expect(await command("combine-debts").execute({}, trpc)).toMatchObject({
      code: "missing_option",
    });
    expect(calls.combineDebts).not.toHaveBeenCalled();
    await command("combine-debts").execute({ "plan-id": "all-1" }, trpc);
    expect(calls.combineDebts).toHaveBeenCalledWith({ planId: "all-1" });
  });

  it("undoes one batch", async () => {
    const { calls, trpc } = make();
    expect(await command("undo-combine-debts").execute({}, trpc)).toMatchObject(
      { code: "missing_option" }
    );
    await command("undo-combine-debts").execute({ "batch-id": "b1" }, trpc);
    expect(calls.undoCombine).toHaveBeenCalledWith({ batchId: "b1" });
  });
});
