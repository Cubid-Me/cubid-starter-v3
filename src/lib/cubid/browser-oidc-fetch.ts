// The SDK retains PKCE and session handling; this app relays only public OIDC calls.
export const browserOidcFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  return fetch("/api/cubid/browser-oidc", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: request.signal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: request.url,
      method: request.method,
      body: request.method === "GET" ? null : await request.text(),
      authorization: request.headers.get("authorization"),
    }),
  });
};
