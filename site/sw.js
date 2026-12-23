// Made by the build from tools/kit/sw.template.js. Keeps lessons for reading without a connection.
const CACHE = "learn-9bedb640ec", SHELL = ["./","library/","built.js","app.js","chart-list.js","config.js","course.js","icons.js","kit/address.js","kit/calm.css","kit/charts.js","kit/diagram.js","kit/find.js","kit/kit.css","kit/lessons.js","kit/library.js","kit/paths.js","kit/practice.js","kit/reader.js","kit/saved.js","kit/shell.js","kit/text.js","promptuary.css","scenes.js","style.css","favicon.svg","manifest.webmanifest","questions.json","search.json","words.json","fonts/inter.woff2","fonts/inter-italic.woff2","fonts/jetbrains-mono.woff2","fonts/stix-two-math.woff2","vendor/charts.js","vendor/motion.js","chapters/welcome.html"];
addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => skipWaiting())));
addEventListener("activate", (e) => e.waitUntil((async () => {
  // Lessons kept by the version before this one move over, so an update never empties the offline copy.
  const now = await caches.open(CACHE);
  for (const name of (await caches.keys()).filter((n) => n.startsWith("learn-") && n !== CACHE)) {
    const old = await caches.open(name);
    for (const request of await old.keys()) if (!(await now.match(request))) await now.put(request, await old.match(request));
    await caches.delete(name);
  }
  await clients.claim();
})()));
// The network first, so a new version shows at once. The copy is for when there is no network.
addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  e.respondWith(fetch(e.request).then((response) => {
    if (response.ok) { const copy = response.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return response;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === "navigate" ? caches.match(url.pathname === new URL("./", location.href).pathname ? "./" : new URL("library/", location.href)) : Response.error())));
});
