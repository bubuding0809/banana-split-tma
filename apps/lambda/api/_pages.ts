import { Router } from "express";

const SUPPORT = `<a href="https://t.me/BananaSplitzSupport">Banana Splitz Support</a>`;
const UPDATED = "27 December 2026";

const STYLE = `
:root{color-scheme:light dark;--bg:#efeff4;--card:#fff;--text:#000;--muted:#707579;--link:#2481cc;--code:#f4f4f7}
@media(prefers-color-scheme:dark){:root{--bg:#000;--card:#1c1c1e;--text:#fff;--muted:#98989e;--link:#62b0ff;--code:#2c2c2e}}
*{box-sizing:border-box}
body{margin:0;padding:24px 16px;background:var(--bg);color:var(--text);font:17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
main,nav{max-width:720px;margin:0 auto}
main{padding:24px;border-radius:24px;background:var(--card)}
nav{display:flex;flex-wrap:wrap;gap:4px 20px;padding:0 24px 16px}
h1{margin:0 0 8px;font-size:30px;line-height:1.2}
h2{margin:32px 0 8px;font-size:21px;line-height:1.3}
p,ul,ol{margin:0 0 12px}
ul,ol{padding-left:24px}
li+li{margin-top:6px}
a{color:var(--link)}
code{padding:2px 6px;border-radius:6px;background:var(--code);font-size:15px;overflow-wrap:anywhere}
.muted{color:var(--muted)}`;

const PRIVACY = `<h1>Privacy policy</h1>
<p class="muted">Last updated ${UPDATED}</p>
<p>Banana Splitz is a Telegram bot and mini app for splitting expenses. This page says what we store, who else handles it and how to get it deleted. It also covers connecting Claude or another AI app.</p>

<h2>What we store</h2>
<ul>
<li>Your Telegram user ID, name and username. If someone adds you to a group in Banana Splitz, we store these even if you have never opened the app.</li>
<li>Your phone number, if you choose to add it. People you share a group with can see it, so that they can pay you back. You can remove it in Settings.</li>
<li>Your groups: name, members, currency, time zone and settings.</li>
<li>What you and your group record: expenses, who paid, how they are split, payments, moved debts, categories, snapshots, repeating expenses and reminders.</li>
<li>A yearly summary of your own spending, for Banana Wrapped. We also count how many people open it, see each slide and share it. Those are totals, and we do not store who did what.</li>
<li>Apps and API keys you have connected, and when a connected app was last used. We do not store the keys themselves.</li>
</ul>
<p>Banana Splitz does not move money, and we never ask for bank or card details. A "payment" in the app is a note that somebody paid.</p>

<h2>Messages and logs</h2>
<p>We keep technical logs to find and fix faults. They include Telegram user and group IDs, usernames, and which command or button was used. We do not log the messages you send. An error report can sometimes include details of the expense that caused it. Logs are deleted after 30 days.</p>

<h2>What we use it for</h2>
<p>We use your data to run Banana Splitz: to work out balances, send updates and reminders in Telegram, and fix problems. We may also message you about the app. We do not sell your data or show ads.</p>

<h2>Who else handles it</h2>
<ul>
<li>Telegram delivers the bot's messages, opens the app and confirms who you are.</li>
<li>Supabase hosts our database.</li>
<li>Vercel runs our servers.</li>
<li>Amazon Web Services runs reminders and repeating expenses on time.</li>
<li>Axiom stores our logs.</li>
</ul>
<p>The app also loads some pictures from Supabase, GitHub and xelene.me, which can see your IP address when it does. These companies may handle data outside your country.</p>
<p>Other members of a group can see what is recorded in that group.</p>

<h2>If you connect Claude or another AI app</h2>
<p>A connected app can act as you in all your Banana Splitz groups. When you ask it something, it can fetch your groups, members' names and usernames, expenses, payments and balances, and it can add, change or delete records. It only reaches groups you belong to. We receive the requests the app makes, but not your conversation with it.</p>
<p>What we send to an app is handled under the privacy policy of the company that runs it. For Claude, that is <a href="https://www.anthropic.com/legal/privacy">Anthropic's privacy policy</a>. We do not check or control other apps, so only connect ones you trust.</p>
<p>You can disconnect an app at any time in Banana Splitz, under Settings, then Connected apps. Its access stops right away. A connection that has not been used for 90 days also stops working. We keep a record that it was connected. Disconnecting does not delete what the app has already received.</p>

<h2>How long we keep it, and deletion</h2>
<p>We keep your account and your groups' records until you ask us to delete them. Removing the bot from a group does not delete that group's records.</p>
<p>To get a copy of your data, correct it or have it deleted, contact ${SUPPORT}. We will answer within 30 days. Expenses are shared, so deleting your account can also change the records and balances of people you split with. We will tell you what is affected first.</p>

<h2>Security</h2>
<p>Data is encrypted on its way to and from our servers. A connected app's access is limited to your account, lasts an hour at a time and is then renewed.</p>

<h2>Changes and contact</h2>
<p>If we change this policy, we will update this page and its date. For questions, contact ${SUPPORT}. That is a public group, so please don't post private details there. Send a direct message to a contact listed in the group's description instead.</p>`;

const SUPPORT_PAGE = `<h1>Support</h1>
<p>Ask in the ${SUPPORT} group on Telegram. You can report a bug, suggest something or get help with connecting Claude or another AI app.</p>
<p>The group is public. For anything private, such as deleting your data, send a direct message to a contact listed in its description.</p>

<h2>What to include</h2>
<ul>
<li>What you were doing, and what happened instead</li>
<li>The "Reference" code, if the error screen shows one</li>
<li>Whether it happened in Telegram, in Claude or in another AI app</li>
</ul>
<p>Never share an API key, not even with us.</p>

<h2>Problems with Claude</h2>
<p>The <a href="/docs/claude#problems">Claude guide</a> covers the common ones.</p>`;

const claudePage = (
  connectUrl: string
) => `<h1>Use Banana Splitz with Claude</h1>
<p>Connect Claude to Banana Splitz and you can ask about your shared expenses, or add them, in your own words.</p>

<h2>Before you start</h2>
<p>You need a Telegram account that has opened <a href="https://t.me/BananaSplitzBot">the Banana Splitz bot</a> at least once, and a Claude account that can add custom connectors.</p>

<h2>Connect</h2>
<ol>
<li>In Banana Splitz, open <a href="https://t.me/BananaSplitzBot?startapp=apps">Connected apps</a> in Settings. Tap Connect next to Claude, then Add to Claude.</li>
<li>Claude opens with the details filled in. Add the connector and press Connect.</li>
<li>A Banana Splitz page opens. Log in with Telegram there and allow it.</li>
<li>Go back to Claude to finish. The Banana Splitz bot sends you a message once Claude is connected.</li>
</ol>
<p>You can also start in Claude: open <a href="https://claude.ai/customize/connectors">Connectors</a>, press Add, then Add custom connector, and paste this link: <code>${connectUrl}</code></p>

<h2>Things to ask</h2>
<ul>
<li>"Who do I owe money to, across all my groups?"</li>
<li>"Add dinner to the Bali group: 84 SGD, I paid, split equally."</li>
<li>"How much did I spend last month?"</li>
<li>"What's the easiest way for the Bali group to settle up?"</li>
<li>"Change yesterday's taxi to 23.50."</li>
</ul>

<h2>What Claude can do</h2>
<ul>
<li>Look up your groups, expenses, payments, balances and exchange rates</li>
<li>Add, change and delete expenses, including several at once, and manage repeating ones</li>
<li>Record payments, and undo them</li>
<li>Move a debt from one group to another</li>
<li>Make snapshots of a group's expenses</li>
<li>Send reminders, add members and change group settings</li>
</ul>
<p>Claude acts as you, in the groups you belong to. Some actions post a message in your Telegram group, just as the app does.</p>
<p><strong>Claude cannot move money.</strong> Recording a payment only notes that somebody paid. You still pay each other yourselves.</p>
<p>Check what Claude is about to do before you approve it, above all when it deletes something or messages other people.</p>

<h2>Disconnect</h2>
<p>In Banana Splitz, open Settings, then Connected apps. Tap Disconnect next to Claude. It loses access right away.</p>

<h2 id="problems">If something goes wrong</h2>
<ul>
<li>"Open Banana Splitz first": this Telegram account is new to us. Open the bot once, then connect again.</li>
<li>"That took too long", "Telegram login failed" or "That didn't work": go back to Claude and press Connect again.</li>
<li>Claude asks you to connect again: you disconnected it, or did not use it for 90 days.</li>
<li>A group is missing: open Banana Splitz from that group once, so that you are a member there.</li>
</ul>
<p>Still stuck? See <a href="/support">Support</a>. Our <a href="/privacy">privacy policy</a> says what Claude can see.</p>`;

const page = (title: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Banana Splitz</title><style>${STYLE}</style></head><body><nav><span>🍌 Banana Splitz</span><a href="/docs/claude">Claude guide</a><a href="/support">Support</a><a href="/privacy">Privacy</a></nav><main>${body}</main></body></html>`;

/** The public pages that Claude's directory asks for. Mount at the root. */
export const createPagesRouter = (publicUrl: string): Router => {
  const router = Router();
  const pages = {
    "/privacy": page("Privacy policy", PRIVACY),
    "/support": page("Support", SUPPORT_PAGE),
    "/docs/claude": page(
      "Use with Claude",
      claudePage(new URL("/mcp", publicUrl).href)
    ),
  };
  for (const [path, html] of Object.entries(pages)) {
    router.get(path, (_req, res) => {
      res
        .set({
          "Cache-Control": "public, max-age=300",
          "Content-Security-Policy":
            "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
          "X-Content-Type-Options": "nosniff",
        })
        .type("html")
        .send(html);
    });
  }
  return router;
};
