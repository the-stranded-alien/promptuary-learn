%% HTML, CSS and the browser | Frontend | magenta | How a page is built, styled and drawn, for every person and every screen.

=== html | HTML: structure and meaning | 1

HTML says what things *are*: a heading, a list, a button. Not how they look. Get this right, and you get accessibility, search engines and keyboard control nearly for free.

## A page

```html A small, complete page
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Teapots · Little Shop</title>
    <link rel="stylesheet" href="style.css">
  </head>
  <body>
    <header><nav aria-label="Main"><a href="/">Home</a> <a href="/teapots">Teapots</a></nav></header>
    <main>
      <h1>Teapots</h1>
      <article>
        <h2>Brown Betty</h2>
        <img src="betty.webp" alt="A round, brown teapot" width="640" height="480">
        <p>Keeps tea warm for an hour.</p>
        <button type="button">Add to basket</button>
      </article>
    </main>
    <footer><p><small>© Little Shop</small></p></footer>
    <script type="module" src="app.js"></script>
  </body>
</html>
```

An **element** has a start tag, content and an end tag. **Attributes** give details. Elements nest, so a page is a tree: the **DOM**, the document object model.

## Choose the element by its meaning

| You need | Use | Not |
|---|---|---|
| Something that does an action | `<button>` | `<div onclick>` |
| Something that goes somewhere | `<a href>` | a button with JavaScript |
| Main content, navigation, section | `<main>`, `<nav>`, `<section>`, `<article>` | `<div>` for all |
| Data in rows and columns | `<table>` with `<th>` | a grid of divs |
| Opens and closes | `<details>` | a script |
| A dialog | `<dialog>` | a div above everything |

A `<button>` can be reached with Tab, reacts to Enter and Space, is announced as a button, and can be disabled. A `<div>` can do none of that until you rebuild it, and people always forget a part.

## Headings are an outline

One `<h1>` for the topic, `<h2>` for its sections, `<h3>` inside them. Don't choose a level for its size: that is the job of CSS. Many people who use screen readers jump from heading to heading.

## Pictures

- `alt` describes the picture for those who can't see it. If it is only decoration, write `alt=""`.
- `width` and `height` reserve the space, so that the text doesn't jump when the picture arrives.
- `loading="lazy"` waits until it is near the screen. Not for the main picture at the top.
- `srcset` offers several sizes, and the browser takes the best one.

## Head matters

The `lang` attribute decides pronunciation and hyphenation. The `viewport` line makes the page fit on phones. The title is the name in tabs, bookmarks and search results. `<script type="module">` waits until the page has been read, so it doesn't hold it up.

!!! Choose elements for their meaning. A real button, link and heading bring behaviour that a div doesn't have.

?? A card opens a product page when clicked. Which element is right?
- `<div>` with a click handler
- `<button>`
+ `<a href="/products/42">`
>> It goes somewhere. A link can be opened in a new tab, copied, and followed by search engines.

@src MDN: Structuring content with HTML | https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content
@src web.dev: Learn HTML | https://web.dev/learn/html
@src HTML living standard | https://html.spec.whatwg.org/multipage/

=== css-basics | CSS: how styles are chosen | 1 | html

CSS is a list of rules: *for these elements, use these styles*. Most frustration comes from not knowing which rule wins and why. The answer is exact.

## Rules

```css
.card { padding: 16px; border-radius: 12px; }      /* a class */
.card > h2 { margin: 0; }                          /* an h2 directly inside */
a:hover, a:focus-visible { text-decoration: underline; }
input:invalid { border-color: crimson; }
li:nth-child(odd) { background: #f6f6f6; }
```

## Who wins?

When several rules set the same property, the browser compares in this order:

1. **Origin and importance.** Your styles beat the browser's own. `!important` turns the order around. Avoid it.
2. **Layers.** With `@layer reset, base, components, utilities;`, later layers win, whatever their selectors.
3. **Specificity.** Count ids, then classes, then elements.
4. **Order.** The last one wins.

```py run Compare specificity
import re
def specificity(s):
    ids = len(re.findall(r"#[\w-]+", s))
    classes = len(re.findall(r"\.[\w-]+|\[[^\]]+\]|(?<!:):(?!:)[\w-]+", s))
    elements = len(re.findall(r"(?:^|[\s>+~])[a-z][\w]*|::[\w-]+", s))
    return ids, classes, elements

rules = ["p", ".card p", "main .card p", "#shop p", ".card.sale p"]
for r in sorted(rules, key=specificity): print(specificity(r), r)
```

One id beats any number of classes. So style with single classes and leave ids alone. Then the order in the file decides, and you can overrule things easily.

## Inheritance

Text properties, such as colour, font and line height, pass to the children. Boxes, such as padding and border, don't. So set the font once on `body`.

## The box

@diagram box-model | Content, padding, border, margin

By default, `width` means only the content. Padding and border come on top, and a box with `width: 100%` sticks out. Every project starts with:

```css
*, *::before, *::after { box-sizing: border-box; }
```

Vertical **margins collapse**: between two paragraphs with 20 and 30 pixels are 30, not 50. Inside flex and grid, use `gap`, and the question goes away.

## Units

| Unit | Relative to | Use for |
|---|---|---|
| `px` | | borders, small details |
| `rem` | font size of the page | text, spacing; follows the reader's settings |
| `em` | font size here | padding that grows with the text |
| `%` | the parent | widths |
| `vw`, `dvh` | the window | full-screen areas |
| `ch` | the width of a "0" | line length: `max-width: 65ch` |
| `fr` | free space in a grid | columns |

## Variables

```css Themes with custom properties
:root { --surface: white; --text: #1a1a1a; --accent: #0a7a68; }
:root.dark { --surface: #15131f; --text: #f1f0f6; --accent: #4fd6bf; }
body { background: var(--surface); color: var(--text); }
```

They live in the page, are inherited, and can change while it runs. The whole theme of this course is made this way.

!!! Origin, layer, specificity, order. Use single classes, `border-box`, and custom properties for everything that repeats.

?? `.menu a { color: red }` comes first, `a { color: blue }` last. Which colour has a link in the menu?
+ Red
- Blue, because it is the last rule
- Black
>> `.menu a` has a class, so it is more specific. Order only counts between equals.

@src MDN: Handling conflicts, the cascade and specificity | https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Handling_conflicts
@src web.dev: Learn CSS | https://web.dev/learn/css
@src MDN: The box model | https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Box_model

=== layout | Layout: flex, grid and position | 1 | css-basics

Placing things side by side used to need tricks. Today two tools do nearly everything: **flex** for one direction, **grid** for two.

## Normal flow first

Without any layout, blocks stack from top to bottom and text flows inside them. That is often right. Add layout only where you need it.

## Flex: a row or a column

```css The usual header
.header { display: flex; align-items: center; gap: 12px; }
.header .logo { margin-inline-end: auto; }   /* pushes the rest to the right */
.header input { flex: 1; min-width: 0; }     /* takes the free space, may shrink */
```

- `justify-content` spreads things *along* the direction, `align-items` *across* it.
- `flex: 1` means "take a share of the free space".
- `flex-wrap: wrap` lets things go to a new line.

By default, a flex item doesn't get smaller than its content. A long word or a table pushes the page wide. `min-width: 0` allows it to shrink. This solves half of all "why does it overflow?" questions.

## Grid: rows and columns

```css A page and a gallery
.page { display: grid; grid-template: "head head" auto "side main" 1fr / 240px 1fr; min-height: 100dvh; }
.page > nav { grid-area: side; }
.page > main { grid-area: main; }

.gallery { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
```

The last line is worth learning by heart. As many columns as fit, at least 240 pixels each, sharing the rest. It adapts to every screen without a single media query.

`subgrid` lets children use the lines of their parent, so that the titles and buttons of neighbouring cards line up.

## Centring

```css
.center { display: grid; place-items: center; }
```

## Position

| Value | Means |
|---|---|
| `relative` | moved from its normal place; reference for children |
| `absolute` | taken out of the flow, placed in the nearest positioned ancestor |
| `fixed` | attached to the window |
| `sticky` | scrolls along, then sticks at an edge |

For menus and tooltips, the browser now helps: the `popover` attribute puts something above everything and closes it on Escape, and **anchor positioning** attaches it to a button.

## Why doesn't z-index work?

`z-index: 9999` compares only inside the same **stacking context**. Things such as `transform`, `opacity` below 1 or a positioned element with `z-index` start a new one. If the parent lies below, no number lifts the child out. `isolation: isolate` starts one on purpose, so that a component keeps its numbers to itself.

!!! Flex for a line, grid for an area, `gap` between, `min-width: 0` against overflow.

?? A gallery should show as many columns as fit, without media queries. What do you use?
- `float: left`
+ `grid-template-columns: repeat(auto-fit, minmax(240px, 1fr))`
- `position: absolute`
>> The browser calculates how many columns of at least 240 px fit and shares the free space.

@src CSS-Tricks: A complete guide to flexbox | https://css-tricks.com/snippets/css/a-guide-to-flexbox/
@src Josh Comeau: An interactive guide to CSS grid | https://www.joshwcomeau.com/css/interactive-guide-to-grid/
@src MDN: CSS layout | https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout

=== responsive-design | Every screen, every preference | 2 | layout

Your page is opened on a phone in the sun, on a television, at 200% zoom, by someone who prefers dark. One flexible page serves them all.

## Start small

Write styles for the narrow screen first. Then add rules for more space. The basic version is simple, and the additions stay few.

```css
.shop { display: grid; gap: 16px; }
@media (width >= 48rem) { .shop { grid-template-columns: 240px 1fr; } }
```

Set the breaks where *your content* starts to look wrong, not at the sizes of particular phones.

## Let things flow

- `max-width: 65ch` for text: long lines are tiring.
- `font-size: clamp(1.75rem, 1rem + 3vw, 3rem)`: grows with the window, within limits. Keep a `rem` part, or zooming won't enlarge it.
- `img { max-width: 100%; height: auto; }`

## Components that look at their own place

A card in a side column is narrow, even on a large screen. **Container queries** ask how much room *the component* has.

```css
.card-area { container-type: inline-size; }
@container (width >= 28rem) { .card { display: flex; } }
```

## Preferences

```css
@media (prefers-color-scheme: dark) { … }
@media (prefers-reduced-motion: reduce) { * { animation: none; scroll-behavior: auto; } }
@media (prefers-contrast: more) { … }
@media (hover: hover) { .card:hover { … } }    /* only where there is a real pointer */
```

Movement makes some people feel sick. Respecting the setting costs one line.

## Pictures

Send a phone a picture for a phone:

```html
<img src="tea-800.webp" alt="Two cups of tea"
     srcset="tea-400.webp 400w, tea-800.webp 800w, tea-1600.webp 1600w"
     sizes="(width >= 48rem) 50vw, 100vw" width="800" height="600">
```

`sizes` says how wide it will be shown, and the browser chooses. AVIF and WebP are much smaller than JPEG at the same quality.

## Modern CSS replaces JavaScript

- `:has()` selects by content: `.field:has(input:invalid)`. For twenty years people asked for a "parent selector".
- Nesting, as in Sass, works directly in browsers.
- `color-mix()` and `oklch()` make steady colour scales.
- Scroll-driven animations and **view transitions** move between states.

Before using something new, look at **Baseline** on MDN or web.dev. "Widely available" means that it has worked in all major browsers for two and a half years.

## Test

Pull the window slowly from 320 pixels to very wide. Zoom to 200%. Use a real phone, because touch and speed can't be simulated well. Try German: words get longer.

!!! Narrow first, content decides the breaks, containers over windows, and the reader's preferences always win.

?? A card should change its layout depending on the column it sits in, not on the window. What helps?
- A media query
+ A container query
- JavaScript that measures the window
>> Media queries only know the window. A container query knows the space around the component.

@src web.dev: Learn Responsive Design | https://web.dev/learn/design
@src MDN: CSS container queries | https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries
@src web.dev: Baseline | https://web.dev/baseline

=== accessibility | Accessibility | 2 | html, css-basics

About one person in six lives with a disability. Many more hold a baby, sit in the sun or have a broken arm. Accessible pages work for all of them. In many countries this is also the law.

## Four principles

The guidelines **WCAG** say that content must be:

- **Perceivable:** text for pictures, captions for videos, enough contrast.
- **Operable:** everything works with the keyboard.
- **Understandable:** clear words, helpful errors, no surprises.
- **Robust:** works with assistive technology.

Level AA is the usual goal. In the European Union, the Accessibility Act has applied to many shops and services since June 2025.

## Contrast can be calculated

```py run Is the text readable?
def light(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def contrast(a, b):
    hi, lo = sorted((light(a), light(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)

for text, back in [("#767676", "#FFFFFF"), ("#999999", "#FFFFFF"), ("#FEAA02", "#FFFFFF"), ("#000000", "#FEAA02")]:
    c = contrast(text, back)
    print(text, "on", back, f"{c:5.2f}", "passes" if c >= 4.5 else "fails")
```

Normal text needs 4.5 to 1. Large text and the borders of controls need 3 to 1. And never say something with colour alone: add a sign or a word.

## The keyboard test

Put the mouse away for five minutes.

- Does Tab reach everything, in a sensible order?
- Do you always **see** where you are? Never remove the outline without something better: use `:focus-visible`.
- Does Escape close dialogs, and does the focus go back to where it was?
- Are you ever trapped?

This one test finds a large part of all problems.

## ARIA: only what HTML can't say

ARIA attributes tell assistive technology about roles and states.

```html
<button aria-expanded="false" aria-controls="menu">Menu</button>
<button aria-label="Close"><svg aria-hidden="true">…</svg></button>
<div role="status">3 results found</div>   <!-- announced when it changes -->
```

**The first rule of ARIA: don't use it if an HTML element does the job.** ARIA changes what is announced, not what happens. `<div role="button">` still does nothing when Enter is pressed. Pages with much ARIA have, on average, *more* errors.

## Forms

Every field needs a visible `<label>`. A placeholder isn't one: it disappears when you type. Errors belong next to the field, connected with `aria-describedby`, and say how to fix it.

## Test in layers

1. **Automatic:** axe or Lighthouse in the build. They find a third to a half of the problems.
2. **Keyboard:** by hand.
3. **Screen reader:** VoiceOver on a Mac, NVDA on Windows. Do one real task.
4. **People** with disabilities, for what matters most.

!!! Real HTML, visible focus, enough contrast, labels. Automatic tests are the beginning and not the proof.

?? A tool reports no accessibility errors. Is the page accessible?
- Yes
+ Not necessarily: tools can't tell whether the order, the texts and the keyboard make sense
- No, tools are always wrong
>> A tool sees that an `alt` exists, not whether it is true. Always do the keyboard test too.

@src W3C: Web Content Accessibility Guidelines 2.2 | https://www.w3.org/TR/WCAG22/
@src web.dev: Learn Accessibility | https://web.dev/learn/accessibility
@src W3C: ARIA authoring practices | https://www.w3.org/WAI/ARIA/apg/
@src The A11Y Project checklist | https://www.a11yproject.com/checklist/

=== forms | Forms | 2 | html, http

Forms are where people give you something: an order, a question, their trust. The browser does a surprising amount of the work if you let it.

## The browser's own form

```html
<form method="post" action="/orders">
  <label for="email">Email</label>
  <input id="email" name="email" type="email" autocomplete="email" required>

  <label for="qty">How many?</label>
  <input id="qty" name="qty" type="number" inputmode="numeric" min="1" max="20" value="1">

  <fieldset><legend>Delivery</legend>
    <label><input type="radio" name="ship" value="standard" checked> Standard</label>
    <label><input type="radio" name="ship" value="express"> Express</label>
  </fieldset>
  <button>Order</button>
</form>
```

It sends, checks, works without JavaScript, and Enter submits it. `type` decides which keyboard a phone shows. `autocomplete` fills in the rest, and lets password managers do their job.

## Better with a little JavaScript

```js Send without leaving the page
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const answer = await fetch(form.action, { method: "POST", body: new FormData(form) });
    if (answer.status === 422) return showErrors(await answer.json());
    if (!answer.ok) throw new Error(answer.status);
    location.href = "/thanks";
  } catch { showMessage("That didn't work. Your entries are still here. Try again."); }
  finally { button.disabled = false; }
});
```

If JavaScript fails, the form still works. This is **progressive enhancement**.

## When to complain

- Not while someone is still typing the address.
- After leaving the field, or when sending.
- Once a field is marked as wrong, check at each key, so that the message disappears as soon as it is right.

CSS has `:user-invalid`, which matches only after the person has used the field.

## Check twice

Checks in the browser are for *comfort*. Checks on the server are for *safety*. Anyone can send a request without your page. The rules can be shared if both sides use the same language, for instance with a schema library.

## Good forms are short

- Ask only for what you need now. Each field costs people.
- One column. Labels above the fields.
- Don't split what people think of as one thing, such as a card number or a date of birth.
- Accept what people write: spaces in phone numbers, capital letters in emails. Clean it up yourself.
- Keep what was entered when something fails. Losing a long text is unforgivable.
- Say what the button does: "Pay €29", not "Submit".

!!! Use the browser's fields, labels and checks. Enhance with JavaScript, check again on the server, never lose what people typed.

?? Your form checks the quantity in the browser. Do you need the same check on the server?
- No, once is enough
+ Yes, because requests can be sent without your page
- Only for logged-in users
>> The browser belongs to the user. A single `curl` command goes around every check there.

@src web.dev: Learn Forms | https://web.dev/learn/forms
@src GOV.UK Design System: Question pages and error messages | https://design-system.service.gov.uk/patterns/question-pages/
@src MDN: Web forms | https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms

=== how-browsers-work | How browsers work | 2 | html, css-basics, processes

A browser turns text into pixels, sixty or more times a second. If you know the steps, you know which changes are cheap and which make a page stutter.

@diagram render-pipeline | From HTML to pixels

## The steps

1. **Parse.** HTML becomes the DOM, CSS becomes a set of rules.
2. **Style.** For each element, find out which rules win.
3. **Layout.** Work out the size and place of each box.
4. **Paint.** List what to draw: background, text, border.
5. **Composite.** Put layers together, on the graphics card.

CSS **blocks drawing**: the browser doesn't show a page without styles. A classic `<script>` blocks *reading*, because it could change the page. So use `type="module"` or `defer`.

## What does a change cost?

| You change | Must be done again |
|---|---|
| `width`, `top`, `font-size`, text | layout, paint, composite |
| `color`, `box-shadow` | paint, composite |
| `transform`, `opacity` | only composite |

For smooth movement, animate `transform` and `opacity`. A box that moves with `left` recalculates the layout at every step. With `transform`, the graphics card just moves a picture.

## Layout thrashing

```js Bad and good
for (const el of items) el.style.width = el.offsetWidth + 10 + "px";   // read, write, read, write …

const widths = items.map((el) => el.offsetWidth);                       // read everything
items.forEach((el, i) => (el.style.width = widths[i] + 10 + "px"));     // then write everything
```

Reading `offsetWidth` after a change forces a layout *now*. In a loop, that is a layout for every item.

## One main thread

JavaScript, style, layout and most of the painting share **one thread**. While your script calculates for 300 ms, no click works. For 60 pictures a second, there are 16 ms for everything. Tasks longer than 50 ms are called **long tasks**. Cut them up, or move the work to a [web worker](#browser-apis).

## Many processes

Modern browsers give each site its own process (**site isolation**). A crash hits one tab only, and a malicious page can't read another site's memory.

## Help the browser

- `content-visibility: auto` skips what is off the screen.
- `contain: layout` promises that changes inside don't affect the outside.
- Very long lists: draw only the visible rows (**virtualisation**).

The performance panel in the developer tools shows all this on a timeline: purple is layout, green is paint, yellow is script.

!!! Style, layout, paint, composite. Animate `transform` and `opacity`, read before you write, and keep the main thread free.

?? Which animation is smoothest?
- Changing `left` from 0 to 200px
+ Changing `transform` from `translateX(0)` to `translateX(200px)`
- Changing `margin-left`
>> `transform` needs neither layout nor paint. The other two calculate the positions of the page again for every picture.

@src Chrome: Inside look at a modern web browser | https://developer.chrome.com/blog/inside-browser-part1
@src web.dev: Rendering performance | https://web.dev/articles/rendering-performance
@src MDN: Critical rendering path | https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Critical_rendering_path
