import type { Response } from "express";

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
ul{margin:24px 0;padding:0 0 0 20px;text-align:left}
li+li{margin-top:8px}
.button{display:block;width:100%;margin-top:24px;padding:14px;border:0;border-radius:14px;background:var(--button);color:#fff;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}
.small{margin-top:16px;font-size:14px}`;

const send = (res: Response, status: number, title: string, body: string) => {
  res
    .status(status)
    .set({
      "Cache-Control": "no-store",
      // The form leads to Telegram, and browsers check where it ends up.
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://oauth.telegram.org; frame-ancestors 'none'; base-uri 'none'",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
    })
    .type("html")
    .send(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${STYLE}</style></head><body><main><div class="logo">🍌</div>${body}</main></body></html>`
    );
};

export const consentPage = (res: Response, appName: string) => {
  const name = escapeHtml(appName);
  send(
    res,
    200,
    "Connect to Banana Splitz",
    `<h1>Connect ${name} to Banana Splitz?</h1>
<p>It will act as you, in all your groups.</p>
<ul>
<li>See your groups, expenses and balances</li>
<li>Add and delete expenses and payments, and change group settings</li>
<li>Send the same Telegram updates to your groups as the app does</li>
</ul>
<form method="post" action="/connect/telegram"><button class="button">Log in with Telegram</button></form>
<p class="small">Only continue if you started this yourself. You can disconnect at any time in Banana Splitz, under Settings.</p>`
  );
};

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
