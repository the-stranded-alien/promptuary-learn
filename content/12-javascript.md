%% JavaScript and TypeScript | Frontend | magenta | The language of the browser, its strange corners included, and the types that make large programs manageable.

=== js-values | JavaScript: values and surprises | 1 | values-and-names

JavaScript was made in ten days in 1995 and may never break old pages. So it has good parts, odd parts, and a safe path between them.

## The basics

```js run Names and values
const price = 29;            // can't point to something else later
let count = 1;               // can
count += 1;
console.log(`${count} pots cost €${price * count}`);
console.log(typeof "a", typeof 1, typeof true, typeof undefined, typeof null, typeof {}, typeof (() => 1));
```

Use `const` by default, `let` when you must change it, and never `var`. Yes, `typeof null` says "object". It is a mistake from the first version that can't be corrected any more.

There are two kinds of nothing. `undefined`: nobody has set it. `null`: somebody set it to nothing on purpose.

## Equality

```js run Use three signs
console.log(1 == "1", 0 == "", null == undefined, [] == false);
console.log(1 === "1", 0 === "", null === undefined);
console.log({ a: 1 } === { a: 1 }, NaN === NaN, Object.is(NaN, NaN));
```

`==` converts first, by rules nobody remembers. `===` doesn't. Always use `===`. Objects are only equal to themselves: it compares *which* object, not what is in it.

## True and false

These count as false: `false`, `0`, `""`, `null`, `undefined`, `NaN`. Everything else is true, even `[]`, `{}` and `"0"`.

```js run A default that is wrong for 0
const settings = { volume: 0, name: "" };
console.log(settings.volume || 50, settings.volume ?? 50);
console.log(settings.theme?.colour ?? "no theme");
```

`??` takes the default only for `null` and `undefined`. `?.` stops quietly if something is missing.

## Objects and arrays

```js run Take apart, put together
const user = { name: "Ada", city: "London", age: 36 };
const { name, ...rest } = user;
const older = { ...user, age: 37 };             // a changed copy
console.log(name, rest, older.age, user.age);

const nums = [5, 1, 10];
console.log(nums.toSorted(), nums.toSorted((a, b) => a - b), nums);
console.log(nums.filter((n) => n > 1).map((n) => n * 2).reduce((a, b) => a + b, 0));
```

`sort` compares as *text* unless you give it a function, so 10 comes before 5. And `sort` changes the array, while `toSorted` makes a new one.

The copy with `...` is **shallow**: objects inside are still shared. `structuredClone(x)` copies everything.

## Map and Set

For keys that aren't fixed in advance, take `Map`. It accepts any kind of key, knows its `size` and keeps the order. `Object.groupBy(list, fn)` groups a list in one line.

## Numbers

All numbers are [floats](#numbers-in-memory). `0.1 + 0.2 !== 0.3`, and whole numbers are safe only up to 2⁵³ − 1. For larger ones there is `123n`, a BigInt.

!!! `const`, `===`, `??`, `?.`, copies with `...`. With these habits, most surprises disappear.

?? What does `[10, 9, 1].sort()` give?
- `[1, 9, 10]`
+ `[1, 10, 9]`
- An error
>> Without a function, values are compared as text, and "10" comes before "9". Use `(a, b) => a - b`.

@src MDN: JavaScript guide | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide
@src The Modern JavaScript Tutorial | https://javascript.info/
@src Eloquent JavaScript, 4th edition (free) | https://eloquentjavascript.net/

=== js-functions | Functions, closures and this | 2 | js-values

Functions in JavaScript are values, they remember where they were born, and `this` depends on how you call them. These three facts explain most of the language.

## Closures

A function keeps the names around it alive, even after the outer function has ended.

```js run Private state
function counter() {
  let n = 0;
  return { up: () => ++n, value: () => n };
}
const a = counter(), b = counter();
a.up(); a.up(); b.up();
console.log(a.value(), b.value(), a.n);
```

Nobody outside can touch `n`. Event handlers, React hooks and modules all rest on this.

A useful closure: run a function only when things have calmed down.

```js run Debounce
const debounce = (fn, ms) => { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); }; };
const search = debounce((text) => console.log("searching for", text), 20);
for (const text of ["t", "te", "tea"]) search(text);        // three keys, one search
```

## A closure catches the name, not the value

```js run The old trap
const fns = [];
for (var i = 0; i < 3; i++) fns.push(() => i);     // one i for all
const good = [];
for (let j = 0; j < 3; j++) good.push(() => j);    // a new j each round
console.log(fns.map((f) => f()), good.map((f) => f()));
```

In React, the same effect is called a **stale closure**: a handler that still sees the value from an earlier drawing.

## this

`this` isn't decided where a function is written but **how it is called**:

| Call | `this` |
|---|---|
| `obj.method()` | `obj`, what is before the dot |
| `fn()` | `undefined` in modules |
| `new Thing()` | the new object |
| `fn.call(x)`, `fn.bind(x)` | `x` |
| arrow function | the `this` around it, always |

```js run Losing this
class Basket {
  items = ["tea"];
  count() { return this?.items?.length ?? "no this"; }
  countArrow = () => this.items.length;
}
const basket = new Basket(), { count, countArrow } = basket;
console.log(basket.count(), count(), countArrow());
```

If you pass a method on, as in `button.onclick = basket.count`, the object in front of the dot is lost. Use an arrow function: `() => basket.count()`.

## Prototypes: what classes really are

Every object has a link to another, its **prototype**. If a property is missing, JavaScript looks there, then in the prototype's prototype, and so on.

```js run Looking up the chain
class Animal { speak() { return `${this.name} makes a sound`; } }
class Dog extends Animal { constructor(name) { super(); this.name = name; } }
const rex = new Dog("Rex");
console.log(rex.speak(), Object.hasOwn(rex, "speak"));
console.log(Object.getPrototypeOf(rex) === Dog.prototype, Object.getPrototypeOf(Dog.prototype) === Animal.prototype);
```

`class` is a comfortable way of writing this. Methods exist once, on the prototype, for all objects. Fields marked with `#` are truly private.

!!! Closures keep names alive. `this` is what stands before the dot when you call. Arrow functions take `this` from around them.

?? `setTimeout(user.greet, 100)` prints `Hello undefined`. Why?
- `setTimeout` is too quick
+ The method is passed without its object, so `this` isn't `user`
- `greet` has no `return`
>> Only the function is handed over. Write `setTimeout(() => user.greet(), 100)`.

@src MDN: Closures | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures
@src You Don't Know JS: Scope and closures (free) | https://github.com/getify/You-Dont-Know-JS
@src javascript.info: Object methods, "this" | https://javascript.info/object-methods

=== js-async | Promises, async and the event loop | 2 | js-functions, io-models

JavaScript has one thread and never waits. It starts something, goes on, and comes back when the result is there. Knowing the order in which it comes back saves hours.

## Promises

A **promise** stands for a value that will come. It is pending, then either fulfilled or rejected, once and for good. `await` pauses the function, not the program.

```js run Write it like normal code
const wait = (ms, value, fail) => new Promise((ok, no) => setTimeout(() => (fail ? no(new Error(value)) : ok(value)), ms));

async function load() {
  try {
    const user = await wait(10, "Ada");
    const orders = await wait(10, "server is down", true);
    console.log(user, orders);
  } catch (e) { console.log("failed:", e.message); }
  finally { console.log("spinner off"); }
}
await load();
```

An `async` function always returns a promise. Forget `await` in front of it, and errors get lost and the order changes.

## In a row or together

```js run Three requests
const wait = (ms, v) => new Promise((ok) => setTimeout(() => ok(v), ms));
const time = async (fn) => { const t = performance.now(); await fn(); return Math.round((performance.now() - t) / 100) * 100; };

console.log("one after another:", await time(async () => { await wait(100); await wait(100); await wait(100); }), "ms");
console.log("together:         ", await time(() => Promise.all([wait(100), wait(100), wait(100)])), "ms");
```

| | Result |
|---|---|
| `Promise.all` | all values, or the first error |
| `Promise.allSettled` | every result, good or bad |
| `Promise.race` | whoever is first, good or bad |
| `Promise.any` | the first good one |

`await` in a loop is the most common speed mistake in JavaScript. It is right only when a step needs the one before.

## The event loop

@diagram js-loop | Stack, microtasks, tasks

1. Run the current code to its end.
2. Do **all microtasks**: continuations of promises.
3. Maybe draw the page.
4. Take **one task**: a timer, a click, a network answer. Back to 1.

```js run Guess the order
console.log("1");
setTimeout(() => console.log("5 timer"), 0);
Promise.resolve().then(() => console.log("3 promise")).then(() => console.log("4 next promise"));
console.log("2");
```

`setTimeout(…, 0)` means "as soon as you are free", not "now".

## Stopping

If someone types "tea", the answer for "t" may arrive *last* and overwrite the right one. This is a race, even with one thread. Cancel the old request:

```js
let running;
async function search(text) {
  running?.abort();
  running = new AbortController();
  const answer = await fetch(`/search?q=${encodeURIComponent(text)}`, { signal: running.signal });
  show(await answer.json());
}
```

`AbortSignal.timeout(5000)` gives up after five seconds. Note that `fetch` *doesn't* fail for a 404 or 500. Look at `answer.ok`.

!!! `await` pauses the function, not the page. Promises run before timers. Start independent work together, and cancel what is out of date.

?? What is printed: `setTimeout(() => log("A"), 0); Promise.resolve().then(() => log("B")); log("C")`?
- A B C
- C A B
+ C B A
>> First the running code (C), then all microtasks (B), then the next task (A).

@src Philip Roberts: What the heck is the event loop anyway? | https://www.youtube.com/watch?v=8aGhZQkoFbQ
@src Jake Archibald: Tasks, microtasks, queues and schedules | https://jakearchibald.com/2015/tasks-microtasks-queues-and-schedules/
@src MDN: Using promises | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises

=== dom-and-events | The DOM and events | 1 | js-values, html

JavaScript sees the page as a tree of objects. You find some, change them, and listen to what people do. Frameworks do this for you, but underneath it is always this.

## Find and change

```js
const list = document.querySelector("#todos");
const item = document.createElement("li");
item.textContent = userText;             // text stays text
item.classList.add("open");
item.dataset.id = "42";                  // <li data-id="42">
list.append(item);
```

**Never** put text from users into `innerHTML`. If it contains `<img src=x onerror=…>`, it runs. That is [cross-site scripting](#xss-and-csrf), the most common hole in web pages. `textContent` is safe.

## Listen

An event travels **down** from the window to the target, then **bubbles up** again.

@diagram event-bubbling | A click on its way

So one listener on the list can serve all rows, also those that are added later. This is **event delegation**:

```js One listener for a thousand rows
list.addEventListener("click", (event) => {
  const row = event.target.closest("li");
  if (!row) return;
  if (event.target.matches(".delete")) row.remove();
  else row.classList.toggle("done");
});
```

- `event.preventDefault()` stops what the *browser* would do: follow a link, send a form.
- `event.stopPropagation()` stops the journey. Rarely needed, often regretted: others can no longer see the event.
- `{ passive: true }` promises not to prevent scrolling, so it stays smooth.
- `{ signal }` removes many listeners at once with an AbortController.

## Watch without asking all the time

| Observer | Tells you |
|---|---|
| `IntersectionObserver` | something enters the screen: load a picture, load more rows |
| `ResizeObserver` | an element changes its size |
| `MutationObserver` | the tree changes |

They are much cheaper than listening to every scroll event and measuring.

## State and page

The classic way to a tangled page: the truth lives in the DOM, and every handler changes a bit here and there. The way out, with or without a framework:

```js run State first, page from state
let state = { items: ["tea", "milk"], filter: "" };
const view = (s) => s.items.filter((i) => i.includes(s.filter)).map((i) => `<li>${i}</li>`).join("");
const update = (change) => { state = { ...state, ...change }; console.log(view(state)); };

update({ items: [...state.items, "jam"] });
update({ filter: "m" });
```

Change the state, then derive the page from it. This is the idea behind React, Vue and Svelte.

!!! `textContent` for text, one listener high up for many elements, and the page as a function of state.

?? A table has 5,000 rows with a delete button each. How do you listen?
- 5,000 listeners
+ One listener on the table, with `event.target.closest`
- A timer that checks the buttons
>> Clicks bubble up to the table. It costs one listener, and new rows work at once.

@src MDN: Introduction to events | https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Events
@src javascript.info: Browser, document, events and interfaces | https://javascript.info/ui

=== js-modules | Modules, npm and bundlers | 2 | js-values, modules-and-packages

A browser once needed twenty script tags in the right order. Now files import each other, and tools turn thousands of them into a few small ones.

## Modules

```js
// prices.js
export const TAX = 0.2;
export function withTax(cents) { return Math.round(cents * (1 + TAX)); }

// shop.js
import { withTax } from "./prices.js";
const { drawChart } = await import("./chart.js");   // only when needed
```

A module runs once, has its own names, and is strict by default. Older Node.js code uses `require` and `module.exports` (**CommonJS**). New code uses `import` (**ES modules**).

## package.json

```json
{
  "name": "shop",
  "type": "module",
  "scripts": { "dev": "vite", "build": "vite build", "test": "vitest" },
  "dependencies": { "react": "^19.2.0" },
  "devDependencies": { "vite": "^8.0.0", "vitest": "^4.0.0" }
}
```

`^19.2.0` allows everything below 20. `npm ci` installs exactly what the lockfile says: use it on servers. `npm install` may change it.

npm packages may run scripts while they are installed. Attackers have used this more than once. Be careful with small, unknown packages, and see [the supply chain](#supply-chain).

## What a bundler does

@diagram bundler | From many files to a few

1. **Follow the imports** from the start file and draw a graph.
2. **Translate** TypeScript and JSX.
3. **Drop what nobody uses** (*tree shaking*). It works because `import` and `export` are fixed and can be read without running anything.
4. **Split** into pieces: one per page, one for libraries that change rarely.
5. **Shrink**, and put a fingerprint in the name (`shop.8f3a1c.js`), so that browsers may keep it forever.

**Vite** is the usual choice for new projects. During development, it serves files nearly as they are and replaces only what changed. **esbuild**, **SWC** and **Rolldown**, written in Go and Rust, made builds many times faster.

## The size of things

Look at what is in your bundle from time to time (`npx vite-bundle-visualizer`). Typical finds:

- a date library with all languages of the world,
- a whole icon set for three icons,
- the same package in two versions.

JavaScript costs more than a picture of the same size: it must be downloaded, parsed *and* run, on the phones of your users and not on your laptop.

!!! Modules have clear borders. A bundler follows imports, removes what is unused, splits and fingerprints. Keep an eye on the size.

?? Why do bundlers put a fingerprint in file names?
- To hide the source
+ Browsers can keep files forever, because changed content gets a new name
- It makes them smaller
>> A new version has a new address, so nobody ever sees an old copy, and nothing unchanged is loaded twice.

@src MDN: JavaScript modules | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules
@src Vite: Why Vite | https://vite.dev/guide/why
@src npm docs: package-lock.json | https://docs.npmjs.com/cli/configuring-npm/package-lock-json

=== typescript-basics | TypeScript | 2 | js-functions, type-systems

TypeScript is JavaScript with types that are checked before running and then removed. In a large codebase it is the difference between changing with confidence and hoping.

## Describe the shape

```ts run Types for data and functions
interface Product { id: number; name: string; cents: number; tags?: string[] }

function total(items: Product[], discount = 0): number {
  return items.reduce((sum, p) => sum + p.cents, 0) * (1 - discount);
}
const tea: Product = { id: 1, name: "Tea", cents: 450 };
console.log(total([tea, { ...tea, id: 2 }], 0.1));
// total([{ id: 3 }])  → error: name and cents are missing
```

You write types where data enters and at functions that others use. The rest is **inferred**: `const n = 5` needs no `: number`.

Types are compared by **shape**, not by name. Anything that has the fields of a `Product` is one.

## Unions and narrowing

```ts run The compiler follows your checks
type Id = string | number;
type Result = { ok: true; value: number } | { ok: false; error: string };

const show = (id: Id) => (typeof id === "string" ? id.toUpperCase() : id.toFixed(0));
const parse = (s: string): Result => (Number.isNaN(+s) ? { ok: false, error: `${s} isn't a number` } : { ok: true, value: +s });

for (const text of ["42", "tea"]) {
  const r = parse(text);
  console.log(r.ok ? r.value + 1 : r.error);    // r.value exists only on this side
}
console.log(show("ab"), show(7));
```

## any, unknown, never

- `any` switches the checks off, and it spreads. Avoid it.
- `unknown` also takes everything, but you must check before you use it. Right for data from outside.
- `never` means that something can't happen. It is useful to make sure that a `switch` covers everything.

## Types stop at the border

```ts
const user = (await response.json()) as User;    // a claim, not a check
```

TypeScript believes you. If the server sends something else, the error appears far away. Check data from outside with a schema, and get the type from it:

```ts With the library Zod
const User = z.object({ id: z.number(), email: z.email() });
type User = z.infer<typeof User>;
const user = User.parse(await response.json());  // throws here, with a clear message
```

## Settings that matter

Turn on `"strict": true` from the first day. It includes `strictNullChecks`, without which every value may secretly be `null`. Add `noUncheckedIndexedAccess`: `list[5]` may not exist.

Bringing TypeScript into an old project: allow JavaScript files beside it, rename one file after another from the bottom up, and turn on the strict options one at a time.

!!! Write types at the borders, let the rest be inferred, use unions for alternatives, and check outside data when it arrives.

?? What does `as User` do while the program runs?
- It checks the fields
- It converts the object
+ Nothing at all
>> Types are removed before running. It only tells the compiler to believe you.

@src TypeScript Handbook | https://www.typescriptlang.org/docs/handbook/intro.html
@src Total TypeScript: free tutorials | https://www.totaltypescript.com/tutorials
@src Zod documentation | https://zod.dev/

=== typescript-advanced | TypeScript: calculating with types | 3 | typescript-basics

Types can be worked out from other types. One source of truth, and everything else follows. This makes libraries pleasant, and it is easy to overdo.

## From values to types

```ts run One list, one type
const SIZES = ["S", "M", "L"] as const;
type Size = (typeof SIZES)[number];                 // "S" | "M" | "L"
const isSize = (x: string): x is Size => (SIZES as readonly string[]).includes(x);

const PRICES = { S: 900, M: 1100, L: 1300 } satisfies Record<Size, number>;   // forgetting one is an error
const input: string = "M";
if (isSize(input)) console.log(PRICES[input]);
```

`satisfies` checks a value against a type *without* making it less exact.

## From types to types

| Written | Result |
|---|---|
| `keyof T` | the names of its fields |
| `T["name"]` | the type of one field |
| `Partial<T>`, `Required<T>` | all optional, all required |
| `Pick<T, "id">`, `Omit<T, "id">` | some fields |
| `Record<K, V>` | a dictionary |
| `ReturnType<typeof fn>`, `Awaited<P>` | what comes out |

They are written with **mapped** and **conditional** types:

```ts
type Partial<T> = { [K in keyof T]?: T[K] };
type Awaited<T> = T extends Promise<infer U> ? Awaited<U> : T;
type Getters<T> = { [K in keyof T & string as `get${Capitalize<K>}`]: () => T[K] };
```

`infer U` means: *if it fits, call this part U*.

## Generics with conditions

```ts run A typed event bus
type Events = { login: { user: string }; order: { id: number; cents: number } };

class Bus<E extends Record<string, unknown>> {
  private handlers: { [K in keyof E]?: ((data: E[K]) => void)[] } = {};
  on<K extends keyof E>(name: K, fn: (data: E[K]) => void) { (this.handlers[name] ??= []).push(fn); }
  emit<K extends keyof E>(name: K, data: E[K]) { this.handlers[name]?.forEach((fn) => fn(data)); }
}
const bus = new Bus<Events>();
bus.on("order", (o) => console.log(`order ${o.id}: €${o.cents / 100}`));   // o has the right type by itself
bus.emit("order", { id: 7, cents: 2900 });
// bus.emit("order", { user: "ada" })  → error
```

## Branded types

Shapes are compared, so two ids of type `string` can be swapped. A brand makes them different:

```ts
type UserId = string & { readonly __brand: "UserId" };
type OrderId = string & { readonly __brand: "OrderId" };
```

It exists only for the compiler and costs nothing at run time.

## When to stop

If a type needs a comment longer than itself, or errors fill the screen, choose something simpler. Clever types belong into libraries that many people use. In application code, plain interfaces and unions nearly always do. And if types can be *generated*, from an OpenAPI file, a GraphQL schema or a database, do that. Then server and client can't drift apart.

!!! Keep one source and derive the rest with `typeof`, `keyof`, `Pick` and `Omit`. Clever types in libraries, plain ones in apps.

?? You have `interface User { id; name; email; passwordHash }` and need the type for a public profile. What is best?
- Copy the interface without two fields
+ `Pick<User, "id" | "name">`
- `any`
>> It stays connected to `User`. And with `Pick`, a new secret field doesn't slip in by accident, as it could with `Omit`.

@src TypeScript Handbook: Creating types from types | https://www.typescriptlang.org/docs/handbook/2/types-from-types.html
@src Type challenges, to practise | https://github.com/type-challenges/type-challenges
@src TypeScript: Utility types | https://www.typescriptlang.org/docs/handbook/utility-types.html

=== browser-apis | What browsers can do | 2 | js-async, dom-and-events

Files, databases, background threads, notifications, work without a connection: a browser is an operating system in miniature. Much that needed an app ten years ago is a few lines now.

## Storage

| | Size | Good for |
|---|---|---|
| Cookies | 4 KB | sessions; sent with every request |
| `localStorage` | about 5 MB | small settings; blocks the page while it reads |
| `sessionStorage` | about 5 MB | one tab |
| **IndexedDB** | much | real data, large, asynchronous |
| Cache API | much | answers for offline use |
| OPFS | much | files, very fast; SQLite in the browser uses it |

Browsers may delete stored data when the disk is full. `navigator.storage.persist()` asks for protection. Never store a login token in `localStorage` lightly: every script on the page can read it.

## Web workers: a second thread

```js
const worker = new Worker("resize.js", { type: "module" });
worker.postMessage(bigBuffer, [bigBuffer]);      // hand it over instead of copying
worker.onmessage = (e) => show(e.data);
```

A worker has no access to the page. It gets messages and sends some back. Use it for pictures, search, parsing and encryption.

## Service workers: work without a network

A **service worker** sits between the page and the network and can answer requests by itself.

@diagram service-worker | Three strategies for a request

- **Cache first:** files with a fingerprint.
- **Network first:** pages that should be fresh, with the copy as a safety net.
- **Stale while revalidate:** show the copy at once, and fetch a new one for next time.

With a manifest and icons, a site becomes a **progressive web app** that can be installed. This course works that way. Be careful with updates: a wrong service worker can hold people on an old version. Always keep a way to replace it.

## More that is worth knowing

- **Web Share, Clipboard, Notifications, Geolocation:** ask for permission only when people have just pressed something that explains why.
- **Web Crypto:** hashing and encryption. Don't write your own.
- **BroadcastChannel:** tabs of the same site talk to each other.
- **View Transitions:** smooth change between two pages.
- **WebAssembly, WebGPU:** near-native speed, and the graphics card for 3D and AI models.
- **Intl:** dates, numbers, plurals and sorting in every language, without a library.

```js run The browser knows the world
console.log(new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(1234.5));
console.log(new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date("2026-12-23")));
console.log(new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-1, "day"));
console.log(["ä", "z", "a"].sort(new Intl.Collator("de").compare).join(" "));
```

Ask for a *capability*, not for a browser: `if ("share" in navigator)`.

!!! IndexedDB for data, workers for heavy work, service workers for offline. Check for the feature, and ask for permission at the right moment.

?? Filtering 200,000 rows freezes the page for a second. What do you do?
- Put it in an `async` function
+ Move it to a web worker
- Use `setTimeout`
>> `async` doesn't create a thread, and the calculation would still block the page. A worker runs beside it.

@src MDN: Web APIs | https://developer.mozilla.org/en-US/docs/Web/API
@src web.dev: Learn PWA | https://web.dev/learn/pwa
@src MDN: Using service workers | https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
