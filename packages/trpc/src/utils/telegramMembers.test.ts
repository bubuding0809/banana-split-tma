import { describe, expect, it, vi } from "vitest";
import { MAX_GROUP_SIZE, readGroup, toPeople } from "./telegramMembers.js";

const ZERO = 0 as any;
const user = (id: number, extra = {}) =>
  ({ _: "user", id, firstName: `P${id}`, ...extra }) as any;
const inGroup = (id: number, _ = "channelParticipant") =>
  ({ _, userId: id }) as any;

describe("toPeople", () => {
  it("keeps people in the group, not bots, deleted accounts or inviters", () => {
    const people = toPeople(
      [1, 2, 3].map((id) => inGroup(id)),
      [
        user(1, { lastName: "Lee", username: "one" }),
        user(2, { bot: true }),
        user(3, { deleted: true, firstName: undefined }),
        user(4), // Invited somebody, and has left.
        { _: "userEmpty", id: 1 } as any,
      ]
    );
    expect(people).toEqual([
      { id: 1, firstName: "P1", lastName: "Lee", username: "one" },
    ]);
  });

  it("leaves out people listed as banned or left", () => {
    const gone = (_: string) =>
      ({ _, peer: { _: "peerUser", userId: 1 } }) as any;
    expect(
      toPeople(
        [gone("channelParticipantBanned"), gone("channelParticipantLeft")],
        [user(1)]
      )
    ).toEqual([]);
  });

  it("always has a name to show", () => {
    const [bought, nameless] = toPeople(
      [inGroup(1), inGroup(2)],
      [
        user(1, {
          firstName: undefined,
          usernames: [
            { username: "old" },
            { username: "current", active: true },
          ],
        }),
        user(2, { firstName: "" }),
      ]
    );
    expect(bought).toMatchObject({ firstName: "current", username: "current" });
    expect(nameless).toMatchObject({
      firstName: "Telegram user",
      username: null,
    });
  });
});

describe("readGroup", () => {
  const supergroup = (list: object, full = {}) => {
    const answers: Record<string, unknown> = {
      "channels.getChannels": {
        chats: [{ _: "channel", id: 55, accessHash: 9 }],
      },
      "channels.getFullChannel": { fullChat: { _: "channelFull", ...full } },
      "channels.getParticipants": {
        _: "channels.channelParticipants",
        ...list,
      },
    };
    return { call: vi.fn(async ({ _ }: any) => answers[_]) as any };
  };

  it.each([77, 1001234567])("reads basic group %i", async (id) => {
    const call = vi.fn(async () => ({
      fullChat: {
        _: "chatFull",
        participants: {
          _: "chatParticipants",
          participants: [inGroup(1, "chatParticipantCreator")],
        },
      },
      users: [user(1), user(2)],
    }));
    const group = await readGroup({ call } as any, -id, ZERO);
    expect(call).toHaveBeenCalledWith({
      _: "messages.getFullChat",
      chatId: id,
    });
    expect(group.people.map(({ id }) => id)).toEqual([1]);
    expect(group.migratedFromChatId).toBeNull();
  });

  it("fails when Telegram hides a basic group's members", async () => {
    const call = vi.fn(async () => ({
      fullChat: {
        _: "chatFull",
        participants: { _: "chatParticipantsForbidden" },
      },
      users: [],
    }));
    await expect(readGroup({ call } as any, -77, ZERO)).rejects.toThrow(
      "share"
    );
  });

  it("reads a supergroup, and the group it was before", async () => {
    const client = supergroup(
      { count: 1, participants: [inGroup(1)], users: [user(1)] },
      { migratedFromChatId: 77 }
    );
    const group = await readGroup(client, -1000000000055, ZERO);
    expect(client.call).toHaveBeenCalledWith(
      expect.objectContaining({
        _: "channels.getParticipants",
        channel: { _: "inputChannel", channelId: 55, accessHash: 9 },
      })
    );
    expect(group).toMatchObject({
      people: [{ id: 1 }],
      migratedFromChatId: -77,
    });
  });

  it("refuses part of a hidden member list", async () => {
    const client = supergroup(
      { count: 1, participants: [inGroup(1)], users: [user(1)] },
      { participantsHidden: true, participantsCount: 5 }
    );
    await expect(readGroup(client, -1000000000055, ZERO)).rejects.toThrow(
      "hidden"
    );
  });

  it("refuses a group too large for one page, not half of it", async () => {
    const client = supergroup({
      count: MAX_GROUP_SIZE + 1,
      participants: [inGroup(1)],
      users: [user(1)],
    });
    await expect(readGroup(client, -1000000000055, ZERO)).rejects.toThrow(
      "more than"
    );
  });
});
