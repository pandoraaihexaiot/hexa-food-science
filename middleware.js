// Passcode gate for HEXA Food Science (Vercel Routing Middleware, Edge runtime).
// Every request, including /study.json, is blocked until the visitor has entered
// the passcode stored in the SITE_PASSCODE environment variable on Vercel.
// The passcode is never stored in this repository.

const COOKIE = "hfs_auth";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export const config = { matcher: "/:path*" };

const encoder = new TextEncoder();

async function tokenFor(passcode) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode("hexa-food-science|v1|" + passcode));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function readCookie(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > -1 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function safeNext(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/__") ? value : "/";
}

function continueRequest() {
  // Equivalent of next() from @vercel/functions: let the request through to the static files.
  return new Response(null, { headers: { "x-middleware-next": "1" } });
}

function loginPage(message, nextPath, status) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>HEXA Food Science</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%232e6b4e'/%3E%3Cpath d='M9 8v16M9 16h14M23 8v16' stroke='%23f2b705' stroke-width='3.4' stroke-linecap='round'/%3E%3C/svg%3E">
<link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;700&family=Literata:opsz,wght@7..72,600;7..72,700&display=swap" rel="stylesheet">
<style>
:root{--paper:#f3f5f1;--panel:#fff;--ink:#1e2a24;--soft:#4a5a51;--rule:#c8d0c6;--pandan:#2e6b4e;--on-pandan:#fff;--turmeric:#d99a00;--chilli:#b3362b;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--paper:#131916;--panel:#1a221e;--ink:#e3e9e4;--soft:#a9b6ad;--rule:#33403a;--pandan:#7fc4a0;--on-pandan:#10231a;--turmeric:#e9b949;--chilli:#e58a7f;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--paper);color:var(--ink);font:1.125rem/1.6 "Source Sans 3",system-ui,sans-serif;padding:1.5rem}
main{width:min(26rem,100%);border-left:3px solid var(--ink);padding:0.5rem 0 0.5rem 1.5rem}
.letters{font-family:Literata,Georgia,serif;font-weight:700;font-size:1.1rem;letter-spacing:0.35em;color:var(--soft);margin:0 0 1.5rem}
h1{font-family:Literata,Georgia,serif;font-weight:700;font-size:2.2rem;line-height:1.15;margin:0 0 0.5rem}
p{margin:0 0 1.25rem;color:var(--soft)}
label{display:block;font-weight:700;margin-bottom:0.35rem;color:var(--ink)}
input{width:100%;font:inherit;padding:0.65rem 0.75rem;border:1px solid var(--rule);border-radius:6px;background:var(--panel);color:var(--ink)}
input:focus-visible,button:focus-visible{outline:3px solid var(--turmeric);outline-offset:2px}
button{margin-top:1rem;font:inherit;font-weight:700;padding:0.65rem 1.1rem;border:0;border-radius:6px;background:var(--pandan);color:var(--on-pandan);cursor:pointer}
.error{color:var(--chilli);font-weight:700;margin:0.75rem 0 0}
</style>
</head>
<body>
<main>
<p class="letters" aria-hidden="true">ABCDEFGHIJ</p>
<h1>HEXA Food Science</h1>
<p>Ingredient and marinade studies for the HEXA Food R&amp;D team. Enter the team passcode to open them.</p>
<form method="post" action="/__login">
<label for="passcode">Passcode</label>
<input id="passcode" name="passcode" type="password" autocomplete="current-password" required autofocus>
<input type="hidden" name="next" value="${nextPath.replace(/"/g, "")}">
<button type="submit">Open the study</button>
${message ? `<p class="error" role="alert">${message}</p>` : ""}
</form>
</main>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow"
    }
  });
}

export default async function middleware(request) {
  const passcode = process.env.SITE_PASSCODE;
  if (!passcode) {
    return new Response("The site passcode has not been set up on Vercel (SITE_PASSCODE).", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
    });
  }

  const url = new URL(request.url);
  const expected = await tokenFor(passcode);

  if (url.pathname === "/__logout") {
    return new Response(null, {
      status: 303,
      headers: {
        location: "/",
        "set-cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
        "cache-control": "no-store"
      }
    });
  }

  if (url.pathname === "/__login") {
    if (request.method !== "POST") return loginPage("", "/", 401);
    let given = "";
    let nextPath = "/";
    try {
      const form = await request.formData();
      given = String(form.get("passcode") || "");
      nextPath = safeNext(String(form.get("next") || "/"));
    } catch (e) {
      return loginPage("The form could not be read. Enter the passcode again.", "/", 400);
    }
    if (sameText(await tokenFor(given), expected)) {
      return new Response(null, {
        status: 303,
        headers: {
          location: nextPath,
          "set-cookie": `${COOKIE}=${expected}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
          "cache-control": "no-store"
        }
      });
    }
    return loginPage("That passcode is not right. Check the capital letters and try again.", nextPath, 401);
  }

  if (sameText(readCookie(request, COOKIE), expected)) return continueRequest();

  return loginPage("", safeNext(url.pathname), 401);
}
