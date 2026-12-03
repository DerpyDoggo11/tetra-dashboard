// Cloudflare Pages Function: password-only gate in front of the whole dashboard.
// The password is read from the DASH_PASSWORD environment variable (set it in
// Cloudflare Pages -> Settings -> Variables and secrets), so it never lives in this public repo.
// The username field is ignored — type the password in EITHER box (or leave the username blank).
export async function onRequest(context) {
  const { request, env, next } = context;
  const PASS = env.DASH_PASSWORD;

  if (!PASS) {
    return new Response(
      "Dashboard locked: set DASH_PASSWORD in Cloudflare Pages → Settings → Variables and secrets, then redeploy.",
      { status: 503, headers: { "content-type": "text/plain" } });
  }

  const header = request.headers.get("Authorization") || "";
  if (header.startsWith("Basic ")) {
    let decoded = "";
    try { decoded = atob(header.slice(6)); } catch (e) { decoded = ""; }
    const i = decoded.indexOf(":");
    const u = i < 0 ? decoded : decoded.slice(0, i);
    const p = i < 0 ? "" : decoded.slice(i + 1);
    if (p === PASS || u === PASS) return next();   // password in either field is accepted
  }

  return new Response("Enter the dashboard password (any/blank username).", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Tetra DRL — password only", charset="UTF-8"' },
  });
}
