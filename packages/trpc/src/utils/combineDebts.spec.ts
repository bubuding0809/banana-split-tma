import { describe, expect, it } from "vitest";
import {
  debtsIn,
  has,
  planCombine,
  touchedBalances,
  type Ledger,
} from "./combineDebts.js";

const [ME, CHAS, SAM, KIM] = [1, 2, 3, 4];
const debt = (fromUserId: number, toUserId: number, amount: number) => ({
  fromUserId,
  toUserId,
  amount,
});
const group = (chatId: number, changes: Partial<Ledger> = {}): Ledger => ({
  chatId,
  currency: "SGD",
  simplified: false,
  members: new Set([ME, CHAS, SAM, KIM]),
  balances: new Map(),
  debts: [],
  uses: 1,
  ...changes,
});
const mine = (ledgers: Ledger[]) =>
  ledgers.flatMap((ledger) =>
    debtsIn(ledger)
      .filter((d) => has(d, ME))
      .map((d) => ({ chatId: ledger.chatId, ...d }))
  );

describe("planCombine", () => {
  it("brings the debts with one person to the most used group", () => {
    const { moves, after } = planCombine(ME, [
      group(10, { debts: [debt(ME, CHAS, 30)], uses: 2 }),
      group(20, { debts: [debt(CHAS, ME, 25)], uses: 9 }),
      group(30, { debts: [debt(ME, CHAS, 15)], uses: 1 }),
    ]);
    expect(moves.map((m) => [m.sourceChatId, m.targetChatId])).toEqual([
      [10, 20],
      [30, 20],
    ]);
    expect(mine(after)).toEqual([{ chatId: 20, ...debt(ME, CHAS, 20) }]);
  });

  it("leaves nothing when they cancel out", () => {
    const { after } = planCombine(ME, [
      group(10, { debts: [debt(ME, CHAS, 30)] }),
      group(20, { debts: [debt(CHAS, ME, 30)] }),
    ]);
    expect(mine(after)).toEqual([]);
  });

  it("never moves a debt to a group that is not used lately", () => {
    const old = [
      group(10, { debts: [debt(ME, CHAS, 30)], uses: 0 }),
      group(20, { debts: [debt(ME, CHAS, 5)], uses: 0 }),
    ];
    expect(planCombine(ME, old).moves).toEqual([]);
    // But both can go to a used one, also when nothing is open there.
    const { moves, after } = planCombine(ME, [...old, group(30)]);
    expect(moves.map((m) => m.targetChatId)).toEqual([30, 30]);
    expect(mine(after)).toEqual([{ chatId: 30, ...debt(ME, CHAS, 35) }]);
  });

  it("does nothing for one debt per person, or across currencies", () => {
    expect(
      planCombine(ME, [
        group(10, { debts: [debt(ME, CHAS, 30)] }),
        group(20, { debts: [debt(ME, SAM, 30)] }),
        group(20, { currency: "JPY", debts: [debt(ME, CHAS, 900)] }),
      ]).moves
    ).toEqual([]);
  });

  it("does not move to a group that the person is not in", () => {
    const { moves } = planCombine(ME, [
      group(10, { debts: [debt(ME, CHAS, 30)], uses: 1 }),
      group(20, { debts: [debt(ME, CHAS, 5)], uses: 2 }),
      group(30, { uses: 99, members: new Set([ME, SAM]) }),
    ]);
    expect(moves.map((m) => m.targetChatId)).toEqual([20]);
  });

  it("moves only the debts with the person that is asked for", () => {
    const ledgers = [
      group(10, { debts: [debt(ME, CHAS, 30), debt(ME, SAM, 8)], uses: 1 }),
      group(20, { debts: [debt(ME, CHAS, 5), debt(ME, SAM, 2)], uses: 2 }),
    ];
    expect(planCombine(ME, ledgers).moves).toHaveLength(2);
    expect(planCombine(ME, ledgers, SAM).moves).toMatchObject([
      debt(ME, SAM, 8),
    ]);
  });

  it("passes a debt on where the group simplifies", () => {
    // Chas owes me 20 in 10. In 20 I owe Sam 20: then Chas can pay Sam.
    const { moves, after } = planCombine(ME, [
      group(10, { debts: [debt(CHAS, ME, 20)] }),
      group(20, {
        simplified: true,
        balances: new Map([
          [ME, -20],
          [SAM, 20],
        ]),
      }),
    ]);
    expect(moves).toMatchObject([debt(CHAS, ME, 20)]);
    expect(mine(after)).toEqual([]);
    expect(debtsIn(after[1]!)).toEqual([debt(CHAS, SAM, 20)]);
  });

  it.each([true, false])(
    "is done in time with 40 groups, simplified: %s",
    (simplified) => {
      const others = Array.from({ length: 10 }, (_, i) => i + 2);
      const ledgers = Array.from({ length: 40 }, (_, g) => {
        const debts = others
          .filter((id) => (id * 7 + g * 3) % 3 > 0)
          .map((id) => {
            const amount = 1 + ((id * 37 + g * 91) % 50);
            return (id + g) % 2 ? debt(ME, id, amount) : debt(id, ME, amount);
          });
        const balances = new Map([ME, ...others].map((id) => [id, 0]));
        for (const { fromUserId, toUserId, amount } of debts) {
          balances.set(fromUserId, balances.get(fromUserId)! - amount);
          balances.set(toUserId, balances.get(toUserId)! + amount);
        }
        return group(g + 1, {
          simplified,
          members: new Set([ME, ...others]),
          balances: simplified ? balances : new Map(),
          debts: simplified ? [] : debts,
          uses: 1 + (g % 5),
        });
      });
      const { moves } = planCombine(ME, ledgers);
      expect(moves.length).toBeGreaterThan(0);
    },
    // Seconds at worst. It took many minutes before.
    20_000
  );

  it("never changes a total, or gives anybody more debts", () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const people = [ME, CHAS, SAM, KIM];
    let planned = 0;
    for (let round = 0; round < 300; round++) {
      const ledgers = [10, 20, 30, 40].map((chatId) => {
        const balances = new Map(people.map((id) => [id, 0]));
        const debts = people.flatMap((a, i) =>
          people.slice(i + 1).flatMap((b) => {
            if (random(3) === 0) return [];
            const [from, to] = random(2) ? [a, b] : [b, a];
            const amount = 1 + random(9000) / 100;
            balances.set(from, balances.get(from)! - amount);
            balances.set(to, balances.get(to)! + amount);
            return [debt(from, to, amount)];
          })
        );
        const simplified = random(2) === 0;
        return group(chatId, {
          simplified,
          balances: simplified ? balances : new Map(),
          debts: simplified ? [] : debts,
          uses: random(4),
        });
      });
      const { moves, after } = planCombine(ME, ledgers);
      if (moves.length === 0) continue;
      planned++;
      const of = (all: Ledger[], id: number) =>
        all.flatMap(debtsIn).filter((d) => has(d, id));
      const total = (all: Ledger[], id: number) =>
        of(all, id).reduce(
          (sum, d) => sum + (d.toUserId === id ? d.amount : -d.amount),
          0
        );
      expect(of(after, ME).length).toBeLessThan(of(ledgers, ME).length);
      for (const id of people) {
        expect(of(after, id).length).toBeLessThanOrEqual(
          of(ledgers, id).length
        );
        // Less than a cent can be left out for each debt.
        expect(Math.abs(total(after, id) - total(ledgers, id))).toBeLessThan(
          0.1
        );
      }
      for (const move of moves) {
        expect(
          ledgers.find((l) => l.chatId === move.targetChatId)!.uses
        ).toBeGreaterThan(0);
      }
    }
    expect(planned).toBeGreaterThan(50);
  }, 30_000);
});

describe("touchedBalances", () => {
  const move = {
    ...debt(ME, CHAS, 5),
    currency: "SGD",
    sourceChatId: 10,
    targetChatId: 20,
  };
  const chats = (debts = [debt(ME, CHAS, 9)]) => [
    group(10),
    group(20, { debts }),
  ];
  const was = touchedBalances(chats(), [move]);

  it("sees when these two owe something else", () => {
    expect(touchedBalances(chats(), [move])).toBe(was);
    expect(touchedBalances(chats([debt(ME, CHAS, 8)]), [move])).not.toBe(was);
    expect(touchedBalances(chats([debt(CHAS, ME, 9)]), [move])).not.toBe(was);
    expect(touchedBalances([group(10)], [move])).not.toBe(was);
  });

  it("does not mind what others owe", () => {
    expect(
      touchedBalances(chats([debt(ME, CHAS, 9), debt(SAM, KIM, 4)]), [move])
    ).toBe(was);
  });
});
