%% Languages and compilers | Computer science | coral | What happens to your code before it runs, what types prove, how memory is cleaned up, and how to build a language yourself.

=== how-languages-run | How languages run | 2 | how-programs-run, machine-code

Between your text and the processor stands a translator. When it does its work decides how fast a program starts, how fast it runs, and which mistakes it finds.

## Three ways

| | When | Start | Speed | Examples |
|---|---|---|---|---|
| **Ahead of time** | before | instant | high | C, Rust, Go |
| **Interpreter** | line by line, from bytecode | quick | low | Python, Ruby |
| **Just in time** (JIT) | while running, for busy parts | slow at first | high after warming up | Java, JavaScript, C# |

A language isn't "compiled" or "interpreted" by nature. That is a decision of the program that runs it.

## Python looks at itself

Python first translates to **bytecode**, small steps for an imaginary machine, and then interprets them.

```py run Look at the bytecode
import dis
def area(w, h): return w * h + 1
print([i.opname for i in dis.get_instructions(area) if i.opname not in ("RESUME", "CACHE")])
```

For each step, the interpreter must find out what the values are: is it a number, a text, a list? That is why a loop in Python is 30 to 100 times slower than in C. Libraries such as NumPy do the loop in C.

## What a JIT does

V8, the engine in Chrome and Node.js, starts with an interpreter and watches. If a function runs often and always with numbers, it compiles a version *for numbers*. If a text turns up later, it throws this version away and starts again (**deoptimisation**).

@diagram jit | From slow start to fast code

This rewards steady code: functions that always get the same kinds of values, objects always built with the same fields in the same order.

## Bytecode as a common ground

Java, Kotlin and Scala all become bytecode for the Java virtual machine. **WebAssembly** is a compact bytecode for browsers and servers, and Rust, C++ and Go can produce it. **LLVM** is a common middle for compilers: many languages in, many processors out.

## Choosing

- **Command-line tools and small serverless functions** start often: ahead-of-time compilation shines.
- **Servers that run for days** profit from a JIT.
- **Gluing and data work** mostly waits or calls libraries: an interpreter is fine.
- Java can compile ahead of time as well (GraalVM), and Python has gained an experimental JIT. The borders are moving.

!!! Compile before, interpret, or compile while running. The choice trades start time, speed and flexibility.

?? A Java service is slow for the first minute after each deployment, then fast. Why?
- The network is warming up
+ Busy code is still interpreted until the JIT has compiled it
- The garbage collector is off
>> Send some practice traffic before real users arrive, or shift traffic over gradually.

@src V8 blog: Maglev and V8's compiler tiers | https://v8.dev/blog/maglev
@src Python docs: dis | https://docs.python.org/3/library/dis.html
@src WebAssembly | https://webassembly.org/

=== build-a-language | Build a small language | 3 | how-languages-run, search-trees

The best way to understand compilers is to write a tiny one. Ours will understand `price * (1 + rate)` in about fifty lines.

## Step 1: text to tokens

The **lexer** cuts the text into words: names, numbers, signs. It drops the spaces.

## Step 2: tokens to a tree

The **parser** finds the structure. `2 + 3 * 4` must become *add 2 to (3 times 4)*. The result is an **abstract syntax tree**.

@diagram compiler | From text to a result

The rules of a language are written as a **grammar**:

```text
sum     = product  { ("+" | "-") product }
product = atom     { ("*" | "/") atom }
atom    = NUMBER | NAME | "(" sum ")"
```

Each rule becomes a function. This is **recursive descent**, and real compilers, among them GCC, Clang and Go, are written this way. `product` sits below `sum`, so multiplication binds more tightly.

```py run Lexer, parser, interpreter, compiler
import re

def lex(text): return re.findall(r"\d+\.?\d*|\w+|[-+*/()]", text) + ["end"]

class Parser:
    def __init__(self, text): self.t, self.i = lex(text), 0
    def next(self): self.i += 1; return self.t[self.i - 1]
    def chain(self, part, signs):
        node = part()
        while self.t[self.i] in signs: node = (self.next(), node, part())
        return node
    def sum(self): return self.chain(self.product, "+-")
    def product(self): return self.chain(self.atom, "*/")
    def atom(self):
        x = self.next()
        if x == "(":
            node = self.sum()
            if self.next() != ")": raise SyntaxError("missing )")
            return node
        if x in ")+-*/" or x == "end": raise SyntaxError(f"unexpected {x}")
        return float(x) if x[0].isdigit() else x

OPS = {"+": lambda a, b: a + b, "-": lambda a, b: a - b, "*": lambda a, b: a * b, "/": lambda a, b: a / b}

def run(node, names):                              # walk the tree
    if isinstance(node, tuple): return OPS[node[0]](run(node[1], names), run(node[2], names))
    return names[node] if isinstance(node, str) else node

def compile_(node):                                # or: turn it into steps for a stack machine
    if isinstance(node, tuple): return compile_(node[1]) + compile_(node[2]) + [node[0]]
    return [f"push {node}"]

tree = Parser("price * (1 + rate)").sum()
print(tree)
print(run(tree, {"price": 200, "rate": 0.5}))
print(compile_(tree))
try: Parser("2 + * 3").sum()
except SyntaxError as e: print("error:", e)
```

## Step 3: check and improve

A real compiler now checks names and types, and translates to an **intermediate form** where it can optimise:

- **Constant folding:** `60 * 60 * 24` becomes `86400`.
- **Inlining:** put a small function's body in the place of the call. This opens the way for more.
- **Dead code:** remove what can never run.
- **Loop-invariant code motion:** move what doesn't change out of the loop.

## Step 4: produce code

Choose instructions and decide which values live in registers. There are few registers, and assigning them is [graph colouring](#hard-problems), so compilers use good approximations.

## Where you use this without writing a compiler

Search boxes with `author:ada after:2024`, rules engines, template languages, linters, formatters, code changes over a thousand files (**codemods**). Work on the *tree*, not on the text with regular expressions. Python has `ast`, JavaScript has Babel, and **tree-sitter** parses dozens of languages.

!!! Text to tokens, tokens to a tree, tree to steps. A grammar rule is a function, and depth in the grammar is precedence.

?? How does the parser know that `*` comes before `+`?
- It reads from right to left
+ The rule for sums is built from products, so products are grouped first
- It counts the brackets
>> A product is a single part of a sum. The structure of the grammar expresses the priority.

@src Crafting Interpreters (free online) | https://craftinginterpreters.com/
@src Stanford CS143: Compilers | https://web.stanford.edu/class/cs143/
@src LLVM tutorial: Kaleidoscope, implementing a language | https://llvm.org/docs/tutorial/

=== type-systems | What types prove | 2 | values-and-names, functions

A type checker is a small proof machine. It reads your program and shows that certain mistakes can't happen, for any input, before it runs.

## Two questions people mix up

- **Static or dynamic:** are types checked before running (Java, TypeScript, Rust) or while running (Python, JavaScript)?
- **Strong or weak:** are kinds mixed silently? Python refuses `"2" + 3`. JavaScript makes `"23"` of it.

## Make wrong states impossible

The best use of types is not to say "this is a string", but to leave no room for nonsense.

```ts run Only what can really happen
type Order =
  | { state: "open" }
  | { state: "paid"; paidAt: string }
  | { state: "shipped"; paidAt: string; tracking: string };

function describe(o: Order): string {
  switch (o.state) {
    case "open": return "waiting for payment";
    case "paid": return `paid on ${o.paidAt}`;
    case "shipped": return `on its way: ${o.tracking}`;
  }
}
console.log(describe({ state: "shipped", paidAt: "2026-12-01", tracking: "ZX81" }));
```

There can't be a shipped order without a tracking number. If you add a new state, the compiler shows every `switch` that forgot it. These are **sum types**: enums in Rust, sealed classes in Java and Kotlin.

Compare it with one class with ten fields that may all be empty, and comments that explain which go together.

## The billion-dollar mistake

Tony Hoare, who introduced the null reference in 1965, later called it that. If every value may secretly be nothing, every use may crash. Newer languages make it visible: `string | null` in TypeScript, `Option<T>` in Rust, `String?` in Kotlin and Swift. The compiler makes you handle the empty case.

## Generics

`first(list)` should work for any list and return what is in it. **Generics** say this: `function first<T>(items: T[]): T | undefined`. Not "anything comes out", but "the same type that went in".

Containers hide a subtle question. A cat is an animal. Is a list of cats a list of animals? For *reading* yes, for *writing* no, or someone puts a dog in. This is **variance**.

## Names for plain values

```py run Two ids that can't be swapped
from typing import NewType
UserId = NewType("UserId", int)
OrderId = NewType("OrderId", int)

def cancel(user: UserId, order: OrderId): return f"user {user} cancels {order}"

print(cancel(UserId(7), OrderId(1042)))
# cancel(OrderId(1042), UserId(7))  → the type checker refuses, though both are ints
```

## Parse, don't validate

Check data once, where it enters, and turn it into a type that *can't* be wrong. Inside, nobody has to check again. A function that takes an `Email` doesn't ask whether there is an @ in it.

## What types can't do

They don't know whether your formula is right, whether the server answers, or whether 200 is a sensible discount. You still need tests. But in return you get more than safety: editors that complete and rename, and documentation that never goes out of date.

**Gradual typing** (TypeScript, Python with mypy) adds types to existing code piece by piece. Begin at the borders of modules.

!!! Types rule out whole classes of errors before the program runs. Design them so that nonsense can't be written down.

?? An API returns either data or an error, never both. Which type says that?
- `{ data?: User; error?: string }`
+ `{ ok: true; data: User } | { ok: false; error: string }`
- `any`
>> The first allows both and neither. The second has exactly two shapes, and checking `ok` tells the compiler which it is.

@src Alexis King: Parse, don't validate | https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/
@src TypeScript handbook: Narrowing | https://www.typescriptlang.org/docs/handbook/2/narrowing.html
@src Types and Programming Languages, Benjamin Pierce | https://www.cis.upenn.edu/~bcpierce/tapl/

=== garbage-collection | Garbage collection | 3 | stack-and-heap

You create objects and never say when you are done. Somebody else cleans up. How do they know, and what does it cost you?

## Way 1: count references

Each object counts how many point to it. At zero, it goes at once. Python, Swift and C++'s `shared_ptr` do this. It is simple and immediate. Its weakness is circles:

```py run A circle keeps itself alive
import gc, weakref
gc.disable()
class Node: pass

a = Node(); alive = weakref.ref(a)
del a; print("one object, last name gone:", alive() is None)

a, b = Node(), Node(); a.other, b.other = b, a
alive = weakref.ref(a); del a, b
print("a circle, both names gone:      ", alive() is None)
gc.collect(); print("after the cycle collector:      ", alive() is None)
```

So Python has a second collector for circles.

## Way 2: follow the links

Begin at the **roots**: global values and the stack. Mark everything you can reach. The rest is garbage. This is **mark and sweep**, and circles are no problem.

@diagram mark-sweep | Who can still be reached?

## Most objects die young

Nearly all objects live for a very short time: a string for one request, a temporary list. So collectors divide memory into **generations**. The young area is small and cleaned often and quickly, by copying the few survivors out. Who survives several rounds moves to the old area, which is rarely cleaned.

Allocating in the young area is very cheap: move a pointer. That is why creating many short-lived objects is fine in Java, and long-lived caches are more costly.

## Pauses

Early collectors stopped the program for the whole time, seconds for large heaps. Modern ones work beside it. Java's **G1** aims for pauses that you set. **ZGC** and Go's collector stay below a millisecond, and pay with some processor time.

| Goal | Costs |
|---|---|
| Short pauses | processor time |
| Little processor time | longer pauses |
| Little memory | more frequent collections |

You can have two of three. A collector is comfortable with two to three times the memory that is really in use.

## In practice

1. **First look, then turn knobs.** Turn on the collector's log. If it takes less than 5% of the time, look elsewhere.
2. **Memory that grows after each full collection** is a leak: something reachable that nobody needs. Take two heap snapshots and compare them.
3. **Usual suspects:** caches without a limit, listeners never removed, static maps, values attached to threads in a pool.
4. **Create less** in hot loops, before you tune.
5. In a container, tell the runtime about the memory limit, and leave room beside the heap for threads and native memory.

**Weak references** point to something without keeping it alive. They are good for "extra information about an object" and for some caches.

Rust shows that it can be done without a collector: the compiler works out where each value ends. Discord moved a service from Go to Rust because the collector had to walk through a huge cache every two minutes and made a peak in the response time each time.

!!! Reachable means alive. Most objects die young, so collect the young often. You trade pauses, processor time and memory.

?? After each collection, a little more memory stays in use than before. What is it?
- Normal behaviour
+ A leak: objects that are still reachable but no longer needed
- A collector that is too slow
>> Look at what stays *after* a full collection. If this line rises over days, take heap snapshots and compare.

@src Oracle: HotSpot garbage collection tuning guide | https://docs.oracle.com/en/java/javase/21/gctuning/introduction-garbage-collection-tuning.html
@src Go documentation: A guide to the Go garbage collector | https://go.dev/doc/gc-guide
@src Discord: Why Discord is switching from Go to Rust | https://discord.com/blog/why-discord-is-switching-from-go-to-rust

=== paradigms | Styles of programming | 2 | functions, type-systems

The same problem can be solved as a list of orders, as objects that talk, or as data flowing through functions. Good programmers know all three and mix them.

## One task, three styles

*The total of paid orders, by country.*

```py run Imperative: how, step by step
orders = [("DE", 30, True), ("FR", 20, True), ("DE", 5, False), ("DE", 10, True)]

totals = {}
for country, amount, paid in orders:
    if paid: totals[country] = totals.get(country, 0) + amount
print(totals)
```

```py run Object-oriented: who is responsible?
class Report:
    def __init__(self): self._totals = {}
    def record(self, country, amount): self._totals[country] = self._totals.get(country, 0) + amount
    def total(self, country): return self._totals.get(country, 0)

report = Report()
for country, amount, paid in [("DE", 30, True), ("FR", 20, True), ("DE", 5, False), ("DE", 10, True)]:
    if paid: report.record(country, amount)
print(report.total("DE"))
```

```py run Functional: what is it, in terms of the input?
from itertools import groupby
orders = [("DE", 30, True), ("FR", 20, True), ("DE", 5, False), ("DE", 10, True)]
paid = sorted(o for o in orders if o[2])
print({c: sum(o[1] for o in group) for c, group in groupby(paid, key=lambda o: o[0])})
```

And **declarative**: `SELECT country, SUM(amount) FROM orders WHERE paid GROUP BY country`. You say what you want, and the database decides how.

## Ideas from functional programming that won everywhere

- **Pure functions:** same input, same result, nothing else touched.
- **Data that doesn't change:** make a new version instead. Safe to share, easy to undo.
- **Functions as values:** pass them, return them, `map`, `filter`, `reduce`.
- **Composition:** big functions from small ones.

React, Spark and modern Java are full of them.

```js run Closures: functions that remember
const discount = (percent) => (cents) => Math.round(cents * (1 - percent / 100));
const loyal = discount(10);
const pipe = (...fns) => (x) => fns.reduce((v, f) => f(v), x);
const price = pipe(loyal, (c) => c + 490, (c) => `€${(c / 100).toFixed(2)}`);
console.log(price(2900), [1000, 2000].map(price));
```

## Ideas from object orientation that won

- **Hide the inside:** others depend on what an object *does*, not on how it stores things.
- **Many forms:** callers don't care which kind of storage or payment they get.

The deep trees of inheritance from the 1990s have gone out of fashion. See [objects done well](#oop-basics).

## A shape that works

**Functional core, imperative shell.** Decisions are pure functions on plain data. Around them is a thin layer that reads, calls the core, and writes. The core is tested without mocks, and the shell has little that can be wrong.

!!! Imperative says how, functional says what in terms of inputs, objects say who. Keep the decisions pure and the effects at the edge.

?? Why are pure functions easy to test?
- They are always short
+ Give inputs, compare the output. Nothing has to be set up or cleaned
- They can't have bugs
>> No database, no clock, no hidden state. One line per case.

@src Gary Bernhardt: Boundaries (talk) | https://www.destroyallsoftware.com/talks/boundaries
@src Structure and Interpretation of Computer Programs | https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/6515/sicp.zip/index.html
@src John Hughes: Why functional programming matters | https://www.cse.chalmers.se/~rjmh/Papers/whyfp.html

=== choosing-a-language | Choosing a language | 2 | paradigms, how-languages-run

"What is the best language?" is the wrong question. Ask: for which job, which team, for how many years?

## A map

| Language | Strong at | Think twice when |
|---|---|---|
| **Python** | data, AI, scripts, quick services | you compute in tight loops |
| **JavaScript, TypeScript** | everything in the browser, full-stack teams | heavy computing |
| **Java, Kotlin, C#** | large business systems, huge ecosystems | tiny tools, very little memory |
| **Go** | network services, infrastructure, simple deployment | rich domain models |
| **Rust** | speed and safety, systems, embedded | the team is in a hurry and new to it |
| **C, C++** | kernels, games, devices, existing code | it faces the internet and you have a choice |
| **Swift, Kotlin** | iOS, Android | |
| **SQL** | questions about data | |
| **Elixir, Erlang** | many connections, long uptimes | you need to hire quickly |

## What counts more than the language

1. **What the team knows well.** A known language with weaknesses beats a perfect one nobody has used in production.
2. **Libraries** for your field.
3. **Who will maintain it** in five years? Can you hire?
4. **Tools:** debugger, profiler, formatter, deployment.
5. **Requirements** that really decide: real-time, memory, platform.

Speed is seldom the reason. Most services wait for a database. When speed matters, it usually matters in one small part, which can be written in another language.

Every additional language in a company needs its own build, libraries, on-call knowledge and security updates. Two or three are plenty.

## Learning a second one

The second is much easier than the first, and the third easier still. Choose one that is *different* and stretches your thinking: after Python, try Rust (memory), Haskell or Elixir (functional), or Go (simplicity).

A method for a week: read the official tour, port a program you know, read the standard library, then ask someone experienced to review it. Don't write Java in Python.

```text The same loop in the local dialect
Java:    for (var o : orders) if (o.paid()) total += o.cents();
Python:  total = sum(o.cents for o in orders if o.paid)
Rust:    let total: u64 = orders.iter().filter(|o| o.paid).map(|o| o.cents).sum();
Go:      for _, o := range orders { if o.Paid { total += o.Cents } }
```

!!! Team, libraries and maintenance decide more often than speed. Know one language deeply, and learn others for the ideas.

?? A Python team must build an ordinary web service. Somebody proposes Rust "because it's faster". What is the best reply?
- Rust is always better
- Python is always better
+ What must be fast, how fast, and what would learning Rust cost us?
>> Ask for the requirement first. An ordinary service mostly waits for its database, and the team's knowledge is worth a lot.

@src Learn X in Y minutes | https://learnxinyminutes.com/
@src Exercism: practice in many languages with mentors | https://exercism.org/
@src A Tour of Go | https://go.dev/tour/
