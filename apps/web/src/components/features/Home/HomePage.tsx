import type { ReactNode } from "react";
import "@fontsource-variable/figtree/index.css";
import "@fontsource/bagel-fat-one/latin-400.css";
import "./home.css";
import balances from "@/assets/home/balances.webp";
import banana from "@/assets/home/banana.svg";
import expenses from "@/assets/home/expenses.webp";
import group from "@/assets/home/group.webp";
import { cn } from "@/utils/cn";

const BOT = "https://t.me/BananaSplitzBot";
const EMAIL = "bananasplitzsg@gmail.com";
// These pages live on the API's address, see apps/lambda/api/_pages.ts
const PAGES = "https://banana-split-tma-lambda.vercel.app";

const PHONES = [
  { src: expenses, alt: "The expenses of a trip, from the villa to the taxi" },
  { src: balances, alt: "Your balance with each friend" },
  { src: group, alt: "A group with one payment left to settle everything" },
];

const FEATURES = [
  "Split equally, by shares, by percentage or to the exact cent.",
  "Spend in several currencies and convert them when you settle.",
  "Settle a whole trip in as few payments as possible.",
  "Set rent to repeat, and let the bot remind people.",
];

const Bubble = ({
  from,
  mine = false,
  children,
}: {
  from: string;
  mine?: boolean;
  children: ReactNode;
}) => (
  <div
    className={cn(
      "home-bubble text-body/snug max-w-[88%] rounded-[22px] px-4 py-2.5",
      mine
        ? "self-end rounded-br-md bg-[#d9f2ff]"
        : "self-start rounded-bl-md bg-white"
    )}
  >
    <p className="text-[14px] font-bold text-[#8a5a00]">{from}</p>
    {children}
  </div>
);

const HomePage = () => (
  <div className="home">
    <div className="bg-(--banana)">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8">
        <span className="flex items-center gap-2.5 font-bold">
          <img src="/icon.svg" alt="" className="size-9 rounded-[10px]" />
          Banana Splitz
        </span>
        <nav className="flex gap-5 text-[16px] font-semibold">
          <a href={`${PAGES}/docs/claude`} className="hover:underline">
            Claude guide
          </a>
          <a href={`${PAGES}/support`} className="hover:underline">
            Support
          </a>
        </nav>
      </header>

      <main className="px-5 pt-10 text-center sm:pt-16">
        <h1 className="home-loud text-[clamp(46px,12.4vw,116px)]">
          <span className="block">Who owes who?</span> Banana knows.
        </h1>
        <p className="mx-auto mt-5 max-w-[34ch] text-[clamp(18px,4.6vw,22px)] leading-snug">
          Split trips, dinners and rent with friends, without leaving your
          Telegram group.
        </p>
        <a
          href={BOT}
          className="bg-(--ink) mb-12 mt-7 inline-block rounded-full px-8 py-4 text-[19px] font-bold text-white transition-transform hover:scale-[1.03] active:scale-[0.98]"
        >
          Open in Telegram
        </a>
      </main>
      <div className="home-phones">
        {PHONES.map((phone) => (
          <div key={phone.src} className="home-phone">
            <img {...phone} width={640} height={1385} />
          </div>
        ))}
      </div>
    </div>

    <section className="mx-auto grid max-w-5xl items-center gap-10 px-5 py-20 sm:px-8 md:grid-cols-2 md:gap-16 md:py-32">
      <div>
        <h2 className="home-loud text-[clamp(38px,9vw,60px)]">
          Your group chat does the maths
        </h2>
        <p className="mt-5 max-w-[40ch]">
          Someone pays, someone adds it, and the bot tells everyone their share.
          Nobody has to install another app or keep a spreadsheet.
        </p>
      </div>
      <div className="flex flex-col gap-2.5 rounded-[32px] bg-[#9fd6ff] p-4 sm:p-6">
        <Bubble from="Sam">I got dinner, 128.40 for the four of us 🍜</Bubble>
        <Bubble from="Banana Splitz">
          <p>🧾 New Expense by Sam</p>
          <p className="my-2 rounded-lg border-l-4 border-[#ffb800] bg-[#fff5d6] px-3 py-1.5">
            📝 • Dinner at the beach
            <br />
            🏷 • 🍜 Food
            <br />
            📅 • Today
          </p>
          <p>Total: SGD 128.40</p>
          <p className="mt-2">💸 Splits</p>
          {["Alex", "Maya", "Sam", "Priya"].map((name, i) => (
            <p key={name}>
              {i === 3 ? "┗" : "┣"} {name}: SGD 32.10
            </p>
          ))}
        </Bubble>
        <Bubble from="You" mine>
          Easy, paying you back now 🙌
        </Bubble>
      </div>
    </section>

    <section className="mx-auto max-w-5xl px-5 pb-20 sm:px-8 md:pb-32">
      <ul className="border-(--ink) border-t-2">
        {FEATURES.map((feature) => (
          <li
            key={feature}
            className="border-(--ink)/25 border-b-2 border-dashed py-5 text-[clamp(20px,5vw,28px)] font-semibold leading-snug last:border-none"
          >
            {feature}
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-[52ch] text-[17px] opacity-80">
        Banana Splitz keeps the score. It never moves money, so you pay each
        other however you like and note it in the app.
      </p>
    </section>

    <section className="mx-auto grid max-w-5xl items-center gap-10 px-5 pb-24 sm:px-8 md:grid-cols-2 md:gap-16 md:pb-40">
      <div>
        <h2 className="home-loud text-[clamp(34px,8vw,48px)]">
          Or just ask Claude
        </h2>
        <p className="mt-4 max-w-[40ch]">
          Connect Claude to Banana Splitz to look up balances or add expenses in
          your own words.
        </p>
        <a
          href={`${PAGES}/docs/claude`}
          className="mt-4 inline-block font-bold underline decoration-2 underline-offset-4"
        >
          How to connect Claude
        </a>
      </div>
      <div className="rounded-[32px] bg-[#f6e7bf] px-5 py-14 sm:px-8">
        <p className="home-bubble ml-auto w-fit max-w-[26ch] rounded-[22px] rounded-br-md bg-white px-5 py-3.5 text-[19px] leading-snug">
          What’s the easiest way for the Bali group to settle up?
        </p>
      </div>
    </section>

    <footer>
      <img
        src={banana}
        alt=""
        className="mx-auto -mb-6 block h-40 sm:-mb-7 sm:h-48"
      />
      <div className="relative">
        <div className="home-torn" />
        <div className="bg-(--ink) text-[#fff1c9]">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-5 py-12 sm:px-8 md:flex-row md:items-center md:justify-between">
            <a href={`mailto:${EMAIL}`} className="font-bold hover:underline">
              {EMAIL}
            </a>
            <nav className="flex flex-wrap gap-x-6 gap-y-2">
              <a href={`${PAGES}/docs/claude`} className="hover:underline">
                Claude guide
              </a>
              <a href={`${PAGES}/support`} className="hover:underline">
                Support
              </a>
              <a href={`${PAGES}/privacy`} className="hover:underline">
                Privacy
              </a>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  </div>
);

export default HomePage;
