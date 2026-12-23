%% Frontend engineering | Frontend | magenta | What separates a demo from a product: speed, tests, security, design systems, languages, and structure for large teams.

=== web-performance | Fast pages | 2 | how-browsers-work, url-to-page

People leave slow pages. Speed can be measured, and a handful of causes explain most of it.

## Three numbers

Google's **Core Web Vitals** describe what people feel. They count for 75% of visits:

| | Question | Good |
|---|---|---|
| **LCP** Largest Contentful Paint | When do I see the main thing? | ≤ 2.5 s |
| **INP** Interaction to Next Paint | Does it react when I press? | ≤ 200 ms |
| **CLS** Cumulative Layout Shift | Do things jump around? | ≤ 0.1 |

## Lab and field

**Lighthouse** in your developer tools is a *lab* test: one device, one moment, good for finding causes. **Real user monitoring** is the *field*: your users, their phones, their networks. The field counts. The library `web-vitals` measures it in a few lines.

## Repair LCP

Split it into four parts: the server's answer, waiting before the picture starts to load, loading it, drawing it. The second is often the longest: the browser finds the main picture too late.

- Put the main picture in the HTML, not in CSS or JavaScript.
- `<img fetchpriority="high">`, and never `loading="lazy"` for it.
- Pages from a CDN, HTML quickly and complete.
- `<link rel="preconnect">` for another server you need for sure.
- Fonts from your own server, with `font-display: swap`.

## Repair INP

The main thread is busy when somebody clicks.

- Send less JavaScript. Look at third parties first: chat bubbles, tag managers, tests.
- Cut long tasks. In between, let the browser breathe:

```js
for (const [i, item] of items.entries()) {
  process(item);
  if (i % 100 === 0) await scheduler.yield();    // clicks may go first
}
```

- First show a reaction, then do the work.

## Repair CLS

- `width` and `height` for pictures and videos.
- Reserve room for banners and advertisements.
- Never push something in above what people are reading.

## A budget

Speed gets lost by a thousand small additions. Write down limits, for instance *at most 170 KB of compressed JavaScript for the first view*, and let the build fail above them.

@chart js-cost | What JavaScript costs on different phones

!!! Measure real users, find the slowest of the three numbers, repair its largest part, and guard it with a budget.

?? Lighthouse gives 98 points, but real visitors have a poor LCP. Whom do you believe?
- Lighthouse
+ The visitors
- Neither
>> Your laptop on office Wi-Fi isn't a three-year-old phone on a train. The lab helps to find the cause and doesn't set the grade.

@src web.dev: Web Vitals | https://web.dev/articles/vitals
@src web.dev: Learn Performance | https://web.dev/learn/performance
@src web.dev: Optimize Largest Contentful Paint | https://web.dev/articles/optimize-lcp

=== frontend-testing | Testing interfaces | 2 | react-components, testing

An interface has endless states. You can't test all of them. Test what users do, at the level that gives the most confidence for the least effort.

## Which level?

| Level | Tests | Speed | Tools |
|---|---|---|---|
| **Static** | types, lint | instant | TypeScript, ESLint |
| **Unit** | pure logic: prices, dates, reducers | ms | Vitest |
| **Component** | a component as the user sees it | 10 to 100 ms | Testing Library, Vitest browser mode |
| **End to end** | the whole application in a browser | seconds | Playwright |
| **Visual** | pictures compared with the last version | seconds | Playwright, Chromatic |

Many component tests, some end-to-end tests for the paths that earn money, units for tricky logic.

## Test like a user

```jsx Find things as people do
test("adds a product to the basket", async () => {
  render(<Shop products={[tea]} />);
  await userEvent.click(screen.getByRole("button", { name: "Add tea to basket" }));
  expect(screen.getByRole("status")).toHaveTextContent("1 item in your basket");
});
```

Look for **role and name**, not for `.btn-primary` or a test id. If the test can't find the button by its name, neither can a screen reader. And you can rebuild the inside without touching the test.

Don't test the inside: which state a component has, which function was called. Such tests break with every change and find nothing.

## Fake the network at the edge

Don't replace your own functions. Answer at the level of HTTP, for instance with **MSW** (Mock Service Worker). Then your real code for requests, errors and parsing runs too. Also test the slow answer, the 500, and the empty list.

## End to end

```ts Playwright
test("buy a teapot", async ({ page }) => {
  await page.goto("/teapots");
  await page.getByRole("link", { name: "Brown Betty" }).click();
  await page.getByRole("button", { name: "Add to basket" }).click();
  await page.getByRole("link", { name: "Checkout" }).click();
  await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible();
});
```

Playwright waits by itself until the button is there and can be clicked. Never write `waitForTimeout(3000)`.

A test that fails sometimes is worse than none: people learn to ignore red. Repair or remove it on the same day. The usual causes are fixed waiting times, tests that share data, and animations.

## Accessibility along the way

`@axe-core/playwright` checks each page in the same run. A few lines find missing labels and poor contrast before anyone sees them.

!!! Test behaviour through roles and names, fake only the network, and keep a few complete journeys for what must never break.

?? You rename a CSS class and 40 tests fail. What does it say about the tests?
- They are thorough
+ They look at the inside and not at what users see
- CSS classes should never be renamed
>> Nothing changed for the user, so no test should fail. Search by role and name.

@src Testing Library: Guiding principles | https://testing-library.com/docs/guiding-principles
@src Playwright: Best practices | https://playwright.dev/docs/best-practices
@src web.dev: Learn Testing | https://web.dev/learn/testing

=== xss-and-csrf | Security in the browser | 2 | dom-and-events, http

The browser runs code from strangers, next to your bank account. A few rules keep them apart. Your job is not to break them, and to add a second line of defence.

## The same-origin policy

An **origin** is scheme, host and port: `https://shop.example:443`. A script from one origin can't read answers or pages of another. Without this rule, any page could read your mail.

**CORS** lets a server make exceptions: `Access-Control-Allow-Origin: https://shop.example`. It is *permission*, not protection. If you see a CORS error, the server must allow it. For requests that change something, the browser asks first with an `OPTIONS` request (**preflight**). `curl` knows nothing of CORS, so CORS doesn't protect an API.

## XSS: foreign code in your page

**Cross-site scripting:** text from a user is treated as code.

@diagram xss | A comment that steals

```js run The same text, two ways
const comment = `Nice! <img src=x onerror="steal(document.cookie)">`;
const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
console.log("as HTML it runs:  ", `<p>${comment}</p>`);
console.log("escaped, it's text:", `<p>${escape(comment)}</p>`);
```

Whoever runs code in your page *is* the user: reads everything, clicks everything.

- Let the framework put in text. React, Vue and Svelte escape it.
- If you must show HTML from users, clean it with **DOMPurify**.
- Check addresses: `href="javascript:…"` is code too.

## CSP: the second line

A **Content Security Policy** tells the browser which scripts may run:

```http
Content-Security-Policy: script-src 'nonce-r4nd0m' 'strict-dynamic'; object-src 'none'; base-uri 'none'
```

Only scripts with this random word run. An injected one doesn't have it. Start with `Content-Security-Policy-Report-Only` and read the reports before you enforce it.

## CSRF: your browser, their will

**Cross-site request forgery:** you are logged in at the bank. A bad page sends a form to it, and your browser adds the cookie by itself.

- `SameSite=Lax` cookies aren't sent with such requests. Chrome treats cookies like this by default, but set it yourself.
- For important actions, also check the `Origin` or `Sec-Fetch-Site` header, or use a secret token in the form.
- Never change anything with GET.

## More holes to close

- **Clickjacking:** your page, invisible, in a frame above a game. `frame-ancestors 'none'` forbids it.
- **Third-party scripts** have all the rights of your own. Load as few as possible, and fix their content with `integrity`.
- **Tokens:** a session cookie with `HttpOnly` can't be read by scripts. A token in `localStorage` can.
- **Secrets:** everything in the bundle is public. An API key for the browser is no secret.

!!! Never turn foreign text into HTML. Add a CSP, use `HttpOnly` and `SameSite` cookies, and trust third parties sparingly.

?? Your frontend gets a CORS error from an API. Where is the fix?
- In the frontend, with `mode: "no-cors"`
+ On the API's server, which must allow your origin
- In the user's browser
>> The server decides who may read its answers. `no-cors` only hides the answer from you.

@src OWASP: Cross-site scripting prevention cheat sheet | https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
@src web.dev: Mitigate XSS with a strict CSP | https://web.dev/articles/strict-csp
@src MDN: Cross-origin resource sharing | https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS
@src PortSwigger Web Security Academy (free labs) | https://portswigger.net/web-security

=== design-systems | Design systems | 2 | css-basics, react-components

Ten teams, ten kinds of buttons. A design system is the shared set of decisions, parts and rules that makes a product feel like one.

## Three layers

@diagram design-tokens | From a colour to a button

1. **Tokens:** named decisions. First raw values (`amber-500`), then **meaning** (`--surface`, `--text-muted`, `--accent`). Components use only the second kind. Then a dark theme is a new list of values, and nobody touches a component.
2. **Components:** button, field, dialog, table, with all states: hover, focus, disabled, loading, error.
3. **Guidelines:** when to use which, how to write texts, how to lay out a page.

```css
:root      { --pr-surface: #fff;    --pr-text: #1c1a27; --pr-accent: #8a5a00; }
:root.dark { --pr-surface: #16141f; --pr-text: #f3f1ff; --pr-accent: #ffc04d; }
.button    { background: var(--pr-accent); color: var(--pr-surface); }
```

## Build on somebody's shoulders

A good dialog, menu or combobox needs hundreds of details for keyboard and screen readers. Take **headless** components, which bring behaviour without a look: Radix, React Aria, Base UI, Headless UI. Add your style.

**shadcn/ui** goes a step further: it *copies* the source into your project. You own it, and you maintain it.

## Good component interfaces

```jsx
<Button variant="primary" size="small" loading>Save</Button>      // a few clear choices

<Dialog>                                                           // parts to put together
  <Dialog.Trigger>Delete…</Dialog.Trigger>
  <Dialog.Content><Dialog.Title>Delete this order?</Dialog.Title>…</Dialog.Content>
</Dialog>
```

- Few variants with names that say *when*, not *how*: `danger`, not `red`.
- Pass on HTML attributes and `className`.
- No impossible combinations. `isPrimary isDanger` should not exist.

## Show and test

**Storybook** shows every component in every state, outside the application. It is a catalogue, a workbench and a place for visual tests in one.

## Styling methods

| | Idea | |
|---|---|---|
| CSS Modules | names are unique per file | simple, plain CSS |
| Tailwind | small classes in the markup | quick, uniform spacing |
| CSS-in-JS | styles in JavaScript | flexible, costs time while running |
| Zero-runtime | written in JS, compiled to CSS | vanilla-extract, StyleX |

All work. What hurts is three of them in one project.

## A system is a product

It needs an owner, versions, release notes and an open ear. If a team needs something the system doesn't have, there must be a quick way in. Otherwise they build their own, and you are back at ten buttons. Start with what already exists three times.

!!! Tokens for decisions, components for parts, guidelines for use. Name things by meaning, and treat the system as a product with users.

?? A designer wants to change the brand colour. In a good system, how many files change?
+ One: the token
- Every component
- Every page
>> Components refer to `--accent`. The value lives in one place.

@src Design Tokens Community Group: format | https://www.designtokens.org/
@src Radix Primitives | https://www.radix-ui.com/primitives
@src Storybook docs | https://storybook.js.org/docs
@src Material Design 3 | https://m3.material.io/

=== i18n | Languages and regions | 2 | browser-apis, forms

Translating isn't replacing words. Other languages have longer words, other plurals, other directions, other calendars. Preparing for this at the start is cheap, and later it is not.

## Never glue sentences together

`"You have " + n + " messages"` can't be translated: the order of words differs, and so do the plurals. English has two forms, Arabic six, Japanese one.

```js run Plurals in four languages
for (const lang of ["en", "pl", "ar", "ja"]) {
  const rule = new Intl.PluralRules(lang);
  console.log(lang, [0, 1, 2, 5, 11, 22, 100].map((n) => `${n}:${rule.select(n)}`).join(" "));
}
const messages = { en: { one: "# message", other: "# messages" }, pl: { one: "# wiadomość", few: "# wiadomości", many: "# wiadomości", other: "# wiadomości" } };
const say = (lang, n) => messages[lang][new Intl.PluralRules(lang).select(n)].replace("#", n);
console.log(say("en", 1), "|", say("en", 3), "|", say("pl", 3));
```

Use whole messages with places for values. The **ICU format** is the standard: `{count, plural, one {# message} other {# messages}}`.

## Dates and time

- Store moments in **UTC**. Show them in the reader's time zone.
- But a *future* appointment "at 9:00 in Paris" must be stored with its **zone name** (`Europe/Paris`), because governments change the rules.
- A birthday has no time zone. It is a date, not a moment.
- A day doesn't always have 24 hours: clocks change.

```js run One moment, three places
const moment = new Date("2026-12-23T22:30:00Z");
for (const [lang, zone] of [["en-US", "America/New_York"], ["en-GB", "Europe/London"], ["hi-IN", "Asia/Kolkata"]])
  console.log(zone.padEnd(17), new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short", timeZone: zone }).format(moment).replace(/\u202f/g, " "));
```

The new **Temporal** API gives JavaScript separate types for a moment, a date and a time in a zone. It is arriving in browsers.

## Right to left

Arabic and Hebrew run from right to left, and the whole layout turns around. Use **logical** properties: `margin-inline-start` instead of `margin-left`, `text-align: start` instead of `left`. Then `dir="rtl"` does the rest.

## More traps

- German and Finnish words are up to twice as long. Don't fix the width of buttons.
- Names: not everybody has a first and a last name. One field "Full name" is safer.
- Sorting: ä comes in another place in Swedish than in German. Use `Intl.Collator`.
- Pictures with text in them can't be translated.
- Flags stand for countries, not for languages.

## Test without translators

**Pseudo-localisation** turns "Save" into "[Šåvé one two]". You see at once what isn't translatable, what is too narrow, and which signs are missing.

Give each language its own address (`/de/teapots`), link them with `hreflang`, and set `lang` on the page. Don't force a language on people because of their location.

!!! Whole messages, plural rules, UTC plus zones, logical properties. Let `Intl` do the work.

?? How do you store "the meeting is on 5 June at 9:00 in Paris", a year ahead?
- As a UTC time
+ As a local time together with the zone `Europe/Paris`
- As 9:00 without a zone
>> If the rules for clocks change, people still meet at nine on the wall clock. A fixed UTC moment would then be wrong.

@src W3C: Internationalization techniques | https://www.w3.org/International/techniques/developing-specs
@src Unicode: ICU message format | https://unicode-org.github.io/icu/userguide/format_parse/messages/
@src MDN: Intl | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl

=== frontend-architecture | Structure for large frontends | 3 | react-state, design-systems

A small application survives any structure. With fifty screens and five teams, structure decides whether a change takes an hour or a week.

## Order by feature

```text
src/
  features/
    checkout/   components, hooks, api.ts, model.ts, index.ts   ← only index.ts is public
    catalog/
    account/
  shared/       ui/ (design system), lib/ (dates, http)
  app/          routes, providers, start
```

Things that change together live together. Rules a linter can enforce:

- `app` may use `features`, and those may use `shared`. Never the other way round.
- One feature uses another only through its `index.ts`.

Folders named `components/`, `hooks/` and `utils/` for *everything* spread each change over the whole tree.

## Three kinds of logic

| | Example | Where |
|---|---|---|
| **Domain** | when is delivery free? | pure functions, no React |
| **Application** | loading, saving, order of steps | hooks, query library |
| **Presentation** | open, hover, animation | components |

If the rules of your shop live in pure functions, you can test them in milliseconds and keep them when the framework changes.

## An API layer

Components don't call `fetch` directly. One place knows addresses, headers, errors and types, ideally generated from the server's OpenAPI description. If the server renames a field, you translate it *there*, and not in thirty components.

## Backend for frontend

A phone and a desktop page need different data. A **BFF** is a small server that belongs to the frontend team. It collects from several services and returns exactly what a screen needs. It is also the right place for session cookies, so that tokens never reach the browser.

## Micro frontends

@diagram micro-frontends | One page, three teams

Several teams publish parts of one page independently. They pay with more JavaScript, versions that drift apart and harder tests. It is worth it with *many* teams that truly block each other. A well-divided application in a monorepo is enough for most. Cut along whole areas (`/checkout`, `/account`), not along pieces of one screen.

## Shipping safely

- **Feature flags:** publish code switched off, then switch it on for 5%.
- **Error reports** with source maps, so that you see real lines and not `a.b is not a function at x.js:1:48213`.
- After a deployment, old pages stay open for days. They ask for files that no longer exist. Keep old files for a while, and reload when a piece can't be loaded.

!!! Group by feature, keep rules out of components, talk to the server through one layer. Split into separate deployments only when teams block each other.

?? The API renames `total` to `totalCents`. How many files should change in the frontend?
- All that show a total
+ One: the layer that talks to the API
- None
>> The rest works with your own model. That is what the layer is for.

@src Feature-Sliced Design | https://feature-sliced.design/
@src Cam Jackson: Micro frontends | https://martinfowler.com/articles/micro-frontends.html
@src Sam Newman: Backends for frontends | https://samnewman.io/patterns/architectural/bff/

=== frontend-system-design | Frontend system design | 3 | frontend-architecture, web-performance, realtime-protocols

"Design the news feed of a social network, in the browser." This interview question, and this kind of work, follows a method: requirements, structure, data, interface, details.

## The method

1. **Requirements.** Who uses it, on which devices? What must work offline? How fresh must data be? What is out of scope?
2. **Architecture.** The large boxes: server, client store, views, and what passes between them.
3. **Data model.** What comes from the server, what lives only in the browser?
4. **Interface.** Endpoints, and the props of the main components.
5. **Go deep** on two or three hard parts: speed, races, accessibility, security.

## Example 1: autocomplete

@diagram autocomplete-ui | From a key to a suggestion

- **Data:** `GET /suggest?q=tea&limit=8`.
- **Debounce** by about 150 ms, so that not every key becomes a request.
- **Order of answers:** cancel the old request, or ignore answers that don't belong to the current text.
- **Cache** by text: deleting a letter then shows results at once.
- **Keyboard:** arrows, Enter, Escape. The ARIA pattern *combobox* with `aria-activedescendant`.
- **States:** empty, loading, nothing found, error, offline.

```js run Late answers must not win
const delays = { t: 60, te: 40, tea: 10 };
const api = (q) => new Promise((ok) => setTimeout(() => ok(`results for ${q}`), delays[q]));
let latest = 0, careless, careful;
async function type(q) { const me = ++latest; const r = await api(q); careless = r; if (me === latest) careful = r; }
await Promise.all(["t", "te", "tea"].map(type));
console.log("without a check:", careless, "\nwith a check:   ", careful);
```

## Example 2: a news feed

- **Loading:** the first screen as HTML from the server, more with a [cursor](#pagination) before the end is reached (IntersectionObserver).
- **Store:** posts by id, plus a list of ids. A like then changes *one* place, though the post is shown in three.
- **Long lists:** draw only what is visible. Keep the scroll position when going back.
- **New posts:** never push them in. Show "5 new posts" and let the reader decide.
- **Like:** optimistic, with a way back.
- **Pictures:** right size, reserved space, a blurred preview.

## Example 3: an editor for many people

- Each change is an **operation**, not a new document.
- A WebSocket carries operations and cursors.
- To merge changes made at the same time: [CRDTs](#crdts) or operational transformation.
- Offline: store operations in IndexedDB and send them later.
- Undo must take back *my* last change, not the last one of all.

## Questions that show experience

What happens with a slow connection? With 10,000 entries? With the keyboard only? If the user logs out in another tab? If two tabs change the same thing? How do we notice in production that it's broken?

!!! Requirements, boxes, data, interface, then depth. And always: slow, empty, broken, huge, keyboard.

?? In a feed, the same post appears in the timeline, on a profile and in search. How do you store it?
- Three copies, one for each list
+ Once by its id, and the lists hold ids
- Only in the DOM
>> A like or an edit then changes one object, and all three views follow.

@src GreatFrontEnd: Front end system design playbook | https://www.greatfrontend.com/front-end-system-design-playbook
@src W3C: Combobox pattern | https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
@src Figma: How Figma's multiplayer technology works | https://www.figma.com/blog/how-figmas-multiplayer-technology-works/
