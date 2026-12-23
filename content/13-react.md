%% React and frameworks | Frontend | magenta | Interfaces as functions of state: components, hooks, data, servers, and how the other frameworks think.

=== why-frameworks | Why frameworks exist | 1 | dom-and-events

You can build anything with plain JavaScript. The trouble starts when one piece of data is shown in five places, and each must be updated by hand.

## The problem in one example

A shop shows the number of items in the basket: in the header, in the basket, at the button, in the total. Every action must remember all of them. With 20 actions and 20 places, there are 400 possibilities to forget one.

## The idea

**The interface is a function of the state.** You describe how it should look *for a given state*. When the state changes, the framework finds out what must change on the page.

$$UI = f(state)$$

```js run A framework in fifteen lines
const h = (tag, ...children) => ({ tag, children });
const toText = (n) => (typeof n === "object" ? `<${n.tag}>${n.children.map(toText).join("")}</${n.tag}>` : n);

function diff(a, b, path = "root") {             // what changed between two descriptions?
  if (typeof a !== typeof b || a.tag !== b.tag) return [`replace ${path}`];
  if (typeof a !== "object") return a === b ? [] : [`text of ${path}: ${a} → ${b}`];
  const out = [];
  for (let i = 0; i < Math.max(a.children.length, b.children.length); i++) {
    const p = `${path}/${i}`;
    if (a.children[i] === undefined) out.push(`add ${toText(b.children[i])} at ${p}`);
    else if (b.children[i] === undefined) out.push(`remove ${p}`);
    else out.push(...diff(a.children[i], b.children[i], p));
  }
  return out;
}
const view = (s) => h("div", h("p", `Basket: ${s.items.length}`), h("ul", ...s.items.map((i) => h("li", i))));
console.log(diff(view({ items: ["tea"] }), view({ items: ["tea", "milk"] })));
```

You wrote only `view`. The list of small changes was calculated. This is the **virtual DOM** in miniature.

## Two families

| | How it finds changes | Examples |
|---|---|---|
| **Describe again and compare** | run the component again, compare the results | React |
| **Track what is used** (*signals*) | remember which part of the page reads which value | Solid, Vue, Svelte, Angular |

Signals update more precisely. Describing again is simpler to think about. Compilers bring the two closer together: the React Compiler adds the caching that people used to write by hand.

## Do you need one?

For text pages, blogs and marketing sites: often not. HTML, CSS and a few lines of JavaScript load faster and live longer. **Astro** and similar tools make static pages with small interactive islands.

For editors, dashboards, chats and shops with many states: yes. Then take one that your team knows, and that has a healthy community.

!!! Describe the page for a state and let the framework work out the changes. The state is the only truth.

?? What does "the interface is a function of the state" mean for you?
- Every element is a function
+ You never change the page by hand; you change the state, and the page follows
- State is stored in the DOM
>> That is why a page and its data can't drift apart. There is only one source.

@src React docs: Thinking in React | https://react.dev/learn/thinking-in-react
@src MDN: Introduction to client-side frameworks | https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Frameworks_libraries/Introduction
@src Svelte blog: Virtual DOM is pure overhead | https://svelte.dev/blog/virtual-dom-is-pure-overhead

=== react-components | Components, props and lists | 1 | why-frameworks

A component is a function that returns a piece of interface. You compose small ones into large ones, as you do with functions.

## A component

```jsx
function Price({ cents }) {
  return <strong>€{(cents / 100).toFixed(2)}</strong>;
}

function ProductCard({ product, onAdd }) {
  return (
    <article className="card">
      <h2>{product.name}</h2>
      <Price cents={product.cents} />
      {product.stock === 0 ? <p>Sold out</p> : <button onClick={() => onAdd(product.id)}>Add to basket</button>}
    </article>
  );
}
```

- **JSX** looks like HTML but becomes function calls. Anything in `{ }` is JavaScript.
- **Props** come from the parent and are read-only.
- Data goes **down** through props, news come **up** through functions such as `onAdd`.
- Text in `{ }` is escaped, so it can't become code. The exception has a warning in its name: `dangerouslySetInnerHTML`.

@diagram react-flow | Data goes down, events come up

## Lists need keys

```jsx
<ul>{todos.map((t) => <Todo key={t.id} todo={t} />)}</ul>
```

The **key** tells React which item is which when the list changes. If you use the position and delete the first row, React thinks that every row changed its content. Whatever was typed in a field then appears in the wrong row.

```js run Why the position is a bad key
const rows = ["tea", "milk", "jam"], after = rows.slice(1);
const draft = { 0: "note for tea" };                     // state kept under the position
console.log("by position:", after.map((r, i) => `${r}: ${draft[i] ?? "-"}`));
const draftById = { tea: "note for tea" };
console.log("by id:      ", after.map((r) => `${r}: ${draftById[r] ?? "-"}`));
```

## Children: leave holes

```jsx
function Panel({ title, children }) {
  return <section className="panel"><h2>{title}</h2>{children}</section>;
}
<Panel title="Basket"><BasketList /><Total /></Panel>
```

`children` beats a component with fifteen options (`showHeader`, `withIcon`, `isCompact`…). Give parts to put together, not switches.

## Where to cut

Make a component when a piece has a clear name, is used again, or has its own state. Not because a file is long. And don't define a component *inside* another: it would be a new one at each drawing and lose its state.

A component must be **pure** while it draws: same props and state, same result. No requests, no changes to outside values. In development, React's strict mode draws twice to show mistakes.

!!! Functions that return interface. Props down, events up, stable keys, composition with `children`.

?? What makes a good key for a list of orders?
- The position in the list
- `Math.random()`
+ The order's id
>> It is stable and unique. A random key makes React throw away and rebuild every row each time.

@src React docs: Describing the UI | https://react.dev/learn/describing-the-ui
@src React docs: Rendering lists | https://react.dev/learn/rendering-lists

=== react-state | State | 2 | react-components, js-functions

State is what a component remembers. Changing it makes React draw again. Most React bugs come from three misunderstandings about it.

## useState

```jsx
function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>Clicked {count} times</button>;
}
```

## 1. State is a photo, not a live value

In each drawing, `count` is a constant. `setCount` doesn't change it. It orders a *new* drawing.

```js run Why three clicks can count as one
let state = 0;
const queue = [], setCount = (x) => queue.push(x);
const flush = () => { for (const x of queue.splice(0)) state = typeof x === "function" ? x(state) : x; return state; };

const count = state;                       // the photo in this drawing
setCount(count + 1); setCount(count + 1); setCount(count + 1);
console.log("with the value:   ", flush());
setCount((c) => c + 1); setCount((c) => c + 1); setCount((c) => c + 1);
console.log("with a function:  ", flush());
```

If the new value depends on the old, pass a function: `setCount((c) => c + 1)`.

## 2. Make a new object, don't change the old one

React compares with `Object.is`. The same array with one more item is still *the same array*, and nothing happens.

```jsx
setItems([...items, item]);                                        // add
setItems(items.filter((i) => i.id !== id));                        // remove
setItems(items.map((i) => (i.id === id ? { ...i, done: true } : i))); // change
```

## 3. Don't store what you can work out

```jsx
const [items, setItems] = useState([]);
const total = items.reduce((s, i) => s + i.cents, 0);              // no state!
```

A `total` in state would have to be kept in step. Everything that can be worked out from props and state should be. If it is slow, `useMemo` remembers it (or the compiler does).

## Where does state belong?

In the closest common parent of all who need it. **Lift it up** when a second component needs it. Move it *down* when only one does.

| Kind | Where |
|---|---|
| Is the menu open? | in the component |
| Used by a few neighbours | in the common parent |
| Filter, page, tab | in the **address**, so that it can be shared and Back works |
| Theme, language, user | context |
| Data from the server | a [data library](#data-fetching), not state |
| Complex state shared by many | a store such as Zustand or Redux Toolkit |

## Several values that belong together

`isLoading`, `isError` and `data` allow eight combinations, and only three make sense. Use one state with a [union](#type-systems): `{ status: "loading" }`, `{ status: "error", message }`, `{ status: "done", data }`. For more steps, `useReducer` puts all changes in one pure function that you can test:

```ts run A reducer
type State = { step: "cart" | "address" | "paid"; items: number };
type Action = { type: "add" } | { type: "next" } | { type: "pay" };
function reduce(s: State, a: Action): State {
  if (a.type === "add" && s.step === "cart") return { ...s, items: s.items + 1 };
  if (a.type === "next" && s.items > 0) return { ...s, step: "address" };
  if (a.type === "pay" && s.step === "address") return { ...s, step: "paid" };
  return s;                                  // not allowed here: nothing happens
}
const actions: Action[] = [{ type: "pay" }, { type: "add" }, { type: "next" }, { type: "add" }, { type: "pay" }];
let s: State = { step: "cart", items: 0 };
for (const a of actions) { s = reduce(s, a); console.log(a.type.padEnd(5), JSON.stringify(s)); }
```

!!! State is a photo of one moment. Replace, don't change. Store as little as possible, as close as possible to where it is used.

?? `items.push(x); setItems(items)` shows nothing new. Why?
- `push` is asynchronous
+ It is the same array as before, so React sees no change
- `setItems` needs a function
>> React compares the reference. Make a new array: `setItems([...items, x])`.

@src React docs: Managing state | https://react.dev/learn/managing-state
@src React docs: State as a snapshot | https://react.dev/learn/state-as-a-snapshot

=== react-effects | Effects, refs and your own hooks | 2 | react-state

A component draws. Sometimes it must also touch the world outside React: a map, a timer, a connection. That is what effects are for, and only that.

## useEffect keeps something in step

```jsx
function ChatRoom({ roomId }) {
  useEffect(() => {
    const connection = connect(roomId);
    return () => connection.close();      // clean up
  }, [roomId]);                           // when this changes: clean up, then run again
  return <h1>Room {roomId}</h1>;
}
```

Read it as: *stay connected to this room*. Not as "do this once at the start".

@diagram effect-life | Draw, connect, clean up

**The list at the end isn't a choice.** Everything from the component that the effect uses belongs in it. If you leave something out, the effect goes on with an old photo. The linter warns you. Believe it.

**Cleaning up is part of it.** In development, React runs every effect twice on purpose. If that breaks something, the clean-up is missing.

## You may not need an effect

| You want to | Instead |
|---|---|
| work out something from props | do it while drawing |
| react to a click | do it in the click handler |
| reset state when an id changes | give the component `key={id}` |
| load data | a data library, or the server |
| tell the parent | call its function in the handler |

A chain of effects that set state, which starts other effects, is the most common way to an application nobody understands.

## Refs: a drawer without drawing

`useRef` keeps a value that doesn't cause a new drawing when it changes. For DOM elements, timers, or the last value.

```jsx
const input = useRef(null);
<input ref={input} />
<button onClick={() => input.current.focus()}>Search</button>
```

## Your own hooks

A function whose name starts with `use`, and that uses other hooks. It shares *logic*, not state: each caller gets its own.

```jsx
function useOnline() {
  return useSyncExternalStore(
    (tell) => { addEventListener("online", tell); addEventListener("offline", tell);
                return () => { removeEventListener("online", tell); removeEventListener("offline", tell); }; },
    () => navigator.onLine,
  );
}
```

## The rules of hooks

Call them only at the top level, never in an `if` or a loop. The reason is simple: React knows hooks only by their **order**.

```js run Hooks are a list with a counter
const slots = []; let at = 0;
const useState = (first) => { const i = at++; slots[i] ??= first; return [slots[i], (v) => (slots[i] = v)]; };
const draw = (Component) => { at = 0; return Component(); };

function Form({ withName }) {
  if (withName) useState("Ada");            // forbidden: shifts everything behind it
  const [age] = useState(36);
  return `age is ${age}`;
}
console.log(draw(() => Form({ withName: true })));
console.log(draw(() => Form({ withName: false })));
```

!!! Effects keep React in step with the outside world, and they clean up after themselves. For everything else there is a simpler way.

?? You want to show the full name, made of first and last name. What is right?
- An effect that sets `fullName` when one of them changes
+ `const fullName = first + " " + last` while drawing
- A ref
>> The effect would draw once with an old name and then again. Working it out is shorter and never wrong.

@src React docs: You might not need an effect | https://react.dev/learn/you-might-not-need-an-effect
@src React docs: Reusing logic with custom hooks | https://react.dev/learn/reusing-logic-with-custom-hooks
@src Dan Abramov: A complete guide to useEffect | https://overreacted.io/a-complete-guide-to-useeffect/

=== data-fetching | Data from the server | 2 | react-effects, http

Data from a server isn't your state. It is a copy of something that others can change. This difference explains why loading data by hand gets so complicated.

## What a simple request forgets

`useEffect(() => { fetch(url).then(r => r.json()).then(setData) }, [url])` looks fine and misses: loading, errors, status 500, answers arriving in the wrong order, the same request from three components, going back without loading again, and data that is out of date.

## Let a library do it

```jsx With TanStack Query
function Orders({ userId }) {
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["orders", userId],                     // the name in the cache
    queryFn: ({ signal }) => getJson(`/api/users/${userId}/orders`, { signal }),
    staleTime: 30_000,
  });
  if (isPending) return <Skeleton rows={5} />;
  if (error) return <p>Orders couldn't be loaded. <button onClick={() => refetch()}>Try again</button></p>;
  if (data.length === 0) return <p>No orders yet.</p>;
  return <OrderList orders={data} />;
}
```

Four states: **loading, error, empty, data**. People forget the empty one most often.

Behind it is a cache with the rule *show what you have, and get something newer in the background*. The heart of it is small:

```js run Share, remember, refresh
const cache = new Map(); let requests = 0;
const server = async (key) => { requests++; return `${key} v${requests}`; };

function query(key, staleTime, now) {
  const hit = cache.get(key);
  if (hit && now - hit.at < staleTime) return hit.promise;             // fresh: no request
  const promise = server(key);
  cache.set(key, { promise, at: now });
  return promise;
}
console.log(await Promise.all([query("orders", 30, 0), query("orders", 30, 0), query("orders", 30, 10)]));
console.log(await query("orders", 30, 45), "after", requests, "requests");
```

## Changing something

After a change, tell the cache which data is old: `queryClient.invalidateQueries({ queryKey: ["orders"] })`.

For quick reactions, show the result *before* the server has answered: an **optimistic update**. Remember the old value, and bring it back with a message if the server refuses. Good for a like, not for a payment.

## Avoid the waterfall

@diagram waterfall | One after another, or together

If the page loads the user, then draws a component that loads the orders, then one that loads the products, every step waits for the one before. Better:

- start all requests together, at the level of the page (route **loaders**),
- let the server collect everything, where the way to the database is short,
- load what the user will probably need next, when the pointer touches the link.

## Long lists

Load in pages with a [cursor](#pagination). Draw only the visible rows with a virtual list. Prefer a button "Show more" to endless scrolling if there is a footer that people need to reach.

!!! Server data is a cached copy. Use a query library, handle four states, start requests together.

?? Three components need the current user. What happens with a query library?
- Three requests
+ One request, and all three share the result
- An error
>> They use the same key, so they meet in the cache. No need to pass the user through ten levels.

@src TanStack Query: Overview | https://tanstack.com/query/latest/docs/framework/react/overview
@src TkDodo: Practical React Query | https://tkdodo.eu/blog/practical-react-query

=== server-rendering | Where is the page made? | 3 | data-fetching, url-to-page

In the browser, on the server, or when you publish? Each answer makes something fast and something else hard. Modern frameworks let you choose for each page, even for each part.

## Four places

| | HTML is made | First view | Data | For |
|---|---|---|---|---|
| **CSR** in the browser | after loading JavaScript | slow | live | apps behind a login |
| **SSG** when publishing | once | fastest, from a CDN | as old as the last build | docs, blogs |
| **ISR** again from time to time | in the background | fast | minutes old | large catalogues |
| **SSR** for each request | on the server | good | live, personal | shops, feeds |

@diagram rendering-modes | When does the reader see something?

## Hydration

HTML from the server appears quickly, but nothing reacts yet. Then the JavaScript arrives, runs all components once more, and attaches the handlers. This is **hydration**. In between lies a trap: the button is visible and does nothing.

If server and browser draw something different, for instance the time or a random number, you get a **hydration mismatch**. Do such things after the start, or pass the value along.

## Streaming

Why wait for the slowest query? Send the frame at once and the rest when it is ready:

```jsx
<main>
  <ProductDetails id={id} />
  <Suspense fallback={<Skeleton />}>
    <Reviews id={id} />        {/* slow: arrives later, in the same answer */}
  </Suspense>
</main>
```

## Server components

React's **server components** run only on the server and send their result, not their code. They may read the database directly:

```jsx
// runs on the server, adds nothing to the bundle
async function Reviews({ id }) {
  const reviews = await db.reviews.forProduct(id);
  return <ul>{reviews.map((r) => <li key={r.id}>{r.text}</li>)}</ul>;
}
```

What needs state or clicks is marked `"use client"`. The rule: server by default, and small client islands where something moves.

Two warnings. A component on the server can read secrets, and everything it passes to a client component travels to the browser. And **server functions** are public addresses: check permissions in each of them, as in any API.

## Choosing

- Mostly text: Astro, or any static generator.
- React with everything: Next.js, or React Router in framework mode.
- Vue: Nuxt. Svelte: SvelteKit.
- An internal tool behind a login: Vite with React and no server rendering at all. It is simpler, and nobody needs Google to find it.

!!! Make pages as early as the data allows. Send HTML first, JavaScript only for what moves, and stream what is slow.

?? A blog changes once a week and has readers worldwide. What fits best?
- Rendering in the browser
- Rendering on the server for each request
+ Static pages, made at publishing time and served from a CDN
>> Nothing depends on the visitor. Files near the reader are the fastest and cheapest, and can hardly fail.

@src web.dev: Rendering on the web | https://web.dev/articles/rendering-on-the-web
@src React docs: Server Components | https://react.dev/reference/rsc/server-components
@src Next.js docs | https://nextjs.org/docs

=== react-performance | Making React fast | 3 | react-state, how-browsers-work

React is fast enough by default. When it isn't, the reason is nearly always one of four things. Find out which, before you add `memo` everywhere.

## What happens when state changes

1. **Render:** React calls the component and *all its children*. That only calculates.
2. **Compare** with the last result.
3. **Commit:** change the few DOM nodes that differ.

"Rendered again" isn't bad. A thousand small function calls take a millisecond. It gets bad when a component is expensive, or when it happens at each key.

## The four usual causes

**1. State too high up.** A search field at the top of the page draws everything at every letter. Move the state down into the field's own component.

**2. Children drawn along.** Pass them as `children`. They are made outside, so they stay the same:

```jsx
function Scroller({ children }) {        // changes often
  const [y, setY] = useState(0);
  return <div onScroll={(e) => setY(e.currentTarget.scrollTop)}>{children}</div>;
}
<Scroller><HugeTable /></Scroller>       // HugeTable isn't drawn again
```

**3. Too many elements.** 10,000 rows are slow in any framework. Draw only what is visible.

**4. Too much JavaScript at the start.** Load routes and heavy parts when needed: `const Chart = lazy(() => import("./Chart"))`.

## memo, useMemo, useCallback

They skip work if the inputs are *the same reference*. `<Row style={{ color: "red" }} />` makes a new object each time, so `memo` never helps. The **React Compiler**, stable since version 1.0 in 2025, puts this in for you. If you use it, write plain code.

## Keep typing smooth

```jsx
const [text, setText] = useState("");
const slow = useDeferredValue(text);          // follows when there is time
<input value={text} onChange={(e) => setText(e.target.value)} />
<Results query={slow} />
```

React may interrupt the drawing of the results when another key is pressed. `useTransition` does the same for changes you start.

## Context draws everybody

When a context value changes, every component that reads it draws again. So keep separate contexts for things that change rarely (theme) and often. For large shared state, use a store where components subscribe to a part.

## Measure

The Profiler in the React developer tools shows what was drawn, how long it took and *why*. Test the production build with a slowed-down processor. The development version is several times slower and misleads you.

!!! Move state down, pass children, draw less, load later. Then measure. Caching by hand is the last step.

?? Typing in a filter field makes a page with a large table slow. What do you try first?
- `useMemo` around every value
+ Keep the text's state in a small component, and let the table follow with a deferred value
- Change the framework
>> The table shouldn't be drawn for each key. Where state lives matters more than any cache.

@src React docs: React Compiler | https://react.dev/learn/react-compiler
@src Dan Abramov: Before you memo() | https://overreacted.io/before-you-memo/
@src React docs: useDeferredValue | https://react.dev/reference/react/useDeferredValue

=== other-frameworks | Vue, Svelte, Angular, Solid | 2 | why-frameworks, react-state

The frameworks have become more alike. If you know one well, you can read the others after an afternoon. Here is the same counter in each.

## React

```jsx
function Counter() {
  const [n, setN] = useState(0);
  const double = n * 2;
  return <button onClick={() => setN(n + 1)}>{n}, doubled {double}</button>;
}
```

The function runs again with every change.

## Vue

```html
<script setup>
import { ref, computed } from "vue";
const n = ref(0);
const double = computed(() => n.value * 2);
</script>
<template><button @click="n++">{{ n }}, doubled {{ double }}</button></template>
```

The script runs **once**. Vue remembers who reads `n`.

## Svelte 5

```html
<script>
  let n = $state(0);
  let double = $derived(n * 2);
</script>
<button onclick={() => n++}>{n}, doubled {double}</button>
```

A compiler turns this into small, direct updates. Little is sent to the browser.

## Solid

```jsx
function Counter() {
  const [n, setN] = createSignal(0);
  const double = () => n() * 2;
  return <button onClick={() => setN(n() + 1)}>{n()}, doubled {double()}</button>;
}
```

It looks like React but runs once. Only the text that reads `n()` changes.

## Angular

```ts
@Component({ selector: "app-counter", template: `<button (click)="n.set(n() + 1)">{{ n() }}, doubled {{ double() }}</button>` })
export class Counter {
  n = signal(0);
  double = computed(() => this.n() * 2);
}
```

A complete set: routing, forms, HTTP, dependency injection and tests, with one way to do things. Large companies like it.

## Signals in thirty lines

All but React share this mechanism. It isn't magic:

```js run A tiny signal library
let reader = null;
function signal(value) {
  const readers = new Set();
  return [() => { if (reader) readers.add(reader); return value; },
          (v) => { value = v; [...readers].forEach((r) => r()); }];
}
function effect(fn) { const run = () => { reader = run; fn(); reader = null; }; run(); }

const [n, setN] = signal(1), [name, setName] = signal("Ada");
effect(() => console.log("count is", n()));
effect(() => console.log("name is", name()));
setN(2);                      // only the first effect runs again
```

While an effect runs, every signal that it reads writes down its name.

## How to choose

| | Strong at |
|---|---|
| React | largest ecosystem and job market, native apps with React Native |
| Vue | gentle start, good defaults |
| Svelte | little code, small bundles |
| Angular | large teams, everything included |
| Solid | speed |

Ask: what does the team know, which libraries do we need, who will maintain it? The differences in speed rarely decide.

!!! React runs again and compares. The others remember who reads what. The concepts, that is components, state, derived values and effects, are the same.

?? In Vue and Solid, the component function runs once. How does the page still change?
- It is reloaded
+ Each value knows which parts of the page read it, and updates only those
- A timer checks the values
>> That is the idea of signals: reading subscribes you, writing tells the subscribers.

@src State of JavaScript survey | https://stateofjs.com/en-US
@src Vue: Reactivity in depth | https://vuejs.org/guide/extras/reactivity-in-depth.html
@src Svelte tutorial | https://svelte.dev/tutorial/svelte/welcome-to-svelte
@src Angular: Signals | https://angular.dev/guide/signals
