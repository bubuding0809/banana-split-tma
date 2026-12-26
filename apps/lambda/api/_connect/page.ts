import { randomBytes } from "node:crypto";
import type { Response } from "express";
import type { AppIdentity } from "./app.js";

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!
  );

const STYLE = `
:root{color-scheme:light dark;--bg:#efeff4;--card:#fff;--text:#000;--muted:#707579;--button:#2481cc}
@media(prefers-color-scheme:dark){:root{--bg:#000;--card:#1c1c1e;--text:#fff;--muted:#98989e;--button:#2990ff}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--bg);color:var(--text);font:17px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
main{width:100%;max-width:400px;padding:32px 24px 24px;border-radius:24px;background:var(--card);text-align:center}
.logo{font-size:56px;line-height:1}
h1{margin:16px 0 8px;font-size:24px;line-height:1.2}
p{margin:0;color:var(--muted)}
strong{color:var(--text)}
ul{margin:24px 0;padding:0 0 0 20px;text-align:left}
li+li{margin-top:8px}
.button{display:block;width:100%;margin-top:24px;padding:14px;border:0;border-radius:14px;background:var(--button);color:#fff;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}
.site{margin:16px 0;padding:12px 16px;border-radius:14px;background:var(--bg)}
.site strong{display:block;font-size:20px}
h1,strong,.button{overflow-wrap:anywhere}
.small{margin-top:16px;font-size:14px}`;

const send = (
  res: Response,
  status: number,
  title: string,
  body: string,
  script?: string
) => {
  const nonce = randomBytes(16).toString("base64");
  res
    .status(status)
    .set({
      "Cache-Control": "no-store",
      // The form leads to Telegram, and browsers check where it ends up.
      "Content-Security-Policy": `default-src 'none'; ${script ? `script-src 'nonce-${nonce}'; ` : ""}style-src 'unsafe-inline'; form-action 'self' https://oauth.telegram.org; frame-ancestors 'none'; base-uri 'none'`,
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
    })
    .type("html")
    .send(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${STYLE}</style></head><body><main><div class="logo">🍌</div>${body}</main>${script ? `<script nonce="${nonce}">${script}</script>` : ""}</body></html>`
    );
};

export const consentPage = (
  res: Response,
  { name: appName, website }: AppIdentity
) => {
  const name = escapeHtml(appName);
  const site = website && escapeHtml(website);
  send(
    res,
    200,
    "Connect to Banana Splitz",
    `<h1>Connect ${name} to Banana Splitz?</h1>
${site ? `<p class="site">This app is on<strong>${site}</strong></p>\n` : ""}<p>It will act as you, in all your groups.</p>
<ul>
<li>See your groups, expenses and balances</li>
<li>Add and delete expenses and payments, and change group settings</li>
<li>Send the same Telegram updates to your groups as the app does</li>
</ul>
<p>Telegram will ask you to allow it. <strong>Then come back to ${site || appName === "Claude" ? name : "this page"} to finish.</strong></p>
<form method="post" action="/connect/telegram"><button class="button">Log in with Telegram</button></form>
<p class="small">Only continue if you started this yourself${site ? ` and trust ${site}` : ""}. You can disconnect at any time in Banana Splitz, under Settings.</p>`
  );
};

/**
 * On to the app, once the person sees this page. People allow the login inside
 * Telegram, so this page can load while they are still there, and a phone does
 * not open an app for a page in the background. The button is for when the
 * page does not go on by itself. Going twice in a row would use the code twice,
 * which ends the connection.
 */
export const returnPage = (res: Response, appName: string, url: string) =>
  send(
    res,
    200,
    "One more step",
    `<h1>One more step</h1><p>Go back to ${escapeHtml(appName)} to finish.</p>
<a class="button" id="go" href="${escapeHtml(url)}">Back to ${escapeHtml(appName)}</a>`,
    `const link=document.getElementById("go");let last=0;
const go=()=>{if(Date.now()-last<5000)return;last=Date.now();location.replace(link.href)};
link.addEventListener("click",(event)=>{event.preventDefault();go()});
const whenSeen=()=>{if(document.visibilityState!=="visible")return;document.removeEventListener("visibilitychange",whenSeen);go()};
document.addEventListener("visibilitychange",whenSeen);whenSeen();`
  );

export const messagePage = (
  res: Response,
  status: number,
  title: string,
  text: string,
  link?: { href: string; label: string }
) =>
  send(
    res,
    status,
    escapeHtml(title),
    `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(text)}</p>${
      link
        ? `<a class="button" href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a>`
        : ""
    }`
  );
