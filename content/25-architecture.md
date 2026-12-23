%% Software architecture | System design | magenta | Where to draw the lines: monoliths and services, domains, events, resilience, and changing a system while it runs.

=== what-is-architecture | What architecture is | 2 | solid, requirements

Architecture is the sum of the decisions that are hard to change later. The rest is design. So the art lies in making few of them, making them late, and making them on purpose.

## Everything is a trade

The first law, after Mark Richards and Neal Ford: *everything in software architecture is a trade-off*. If you've found something with only advantages, you haven't found the price yet. The second: *why* is more important than *how*.

## Qualities drive the structure

Features hardly decide the structure. You could write a shop as a single file. What decides is how it should *be*:

| Quality | Question | Pushes towards |
|---|---|---|
| Changeable | how quickly can we add something? | clear borders |
| Scalable | ten times the load? | stateless, divided |
| Available | what if a part is missing? | copies, isolation |
| Quick | how long may it take? | closeness, cache |
| Secure | what if somebody gets in? | walls, few rights |
| Testable | can I check a part alone? | dependencies from outside |
| Affordable | what does it cost to run and to maintain? | few parts |

You can't have all of them. **Choose three** that really matter, and say so.

@diagram architecture-forces | Wishes that pull against each other

Make them measurable: "answer in 200 ms at the 99th percentile with 500 requests per second". Such a sentence can be tested automatically (**fitness function**), for instance a test that forbids module A to import module B:

```py run A border guarded by a test
import ast
FORBIDDEN = {("orders", "billing.internal"), ("shared", "orders")}
sources = {"orders/api.py": "from billing import charge\nimport billing.internal.tables", "shared/dates.py": "import datetime"}
for path, code in sources.items():
    module = path.split("/")[0]
    for node in ast.walk(ast.parse(code)):
        names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module] if isinstance(node, ast.ImportFrom) else []
        for n in names:
            for who, what in FORBIDDEN:
                if module == who and n.startswith(what): print(f"{path}:{node.lineno} must not use {n}")
```

## Two kinds of doors

- **One-way:** language, main database, public API, how data is divided. Think, discuss, write down.
- **Two-way:** which library for dates. Just decide.

Most doors go both ways. If a decision takes weeks, look for a way to make it *reversible*, and then simply try.

## Late, but not too late

The best moment is the *last responsible* one: later, not deciding would itself cost something. Until then, you learn more. A small prototype, a **walking skeleton** through all layers, answers more than ten meetings.

## How to know it's good

A new colleague understands the drawing in ten minutes. A typical change touches *one* part. A failure stays small. And the team can run it without heroes.

!!! Architecture is what is expensive to change. Choose the few qualities that count, write down the reasons, and keep doors open.

?? What decides most about the structure of a system?
- The list of features
+ The required qualities, such as load, availability and changeability
- The programming language
>> The same features can be built as one program or as fifty services. Which is right depends on how the system should behave.

@src Fundamentals of Software Architecture, Richards and Ford | https://www.oreilly.com/library/view/fundamentals-of-software/9781098175504/
@src Martin Fowler: Software architecture guide | https://martinfowler.com/architecture/
@src The architecture of open source applications (free) | https://aosabook.org/

=== monolith | The monolith, well built | 2 | what-is-architecture

One program, one deployment, one database. "Monolith" is often used as an insult. For most products, it's the best choice, provided that it's divided well on the inside.

## What it does better

- A function call can't time out.
- **One transaction** over everything.
- One place to search, to test, to debug.
- Refactoring across borders is one commit.
- One pipeline, one alarm, one server at the start.

Shopify, GitHub and Stack Overflow have become large with one. Shopify's main application has millions of lines of Ruby, divided into components with checked borders.

## Modular monolith

@diagram modular-monolith | Rooms with doors, one house

What makes monoliths bad isn't size but **missing borders**: everybody uses everybody's tables. So:

1. **Modules by domain**, not by layer: `orders/`, `billing/`, `catalog/`. Not `controllers/`, `services/`, `models/`.
2. **One door:** a public interface per module. Everything else is private.
3. **Own tables.** No module reads another's tables. No joins across the border.
4. **Checked automatically:** import-linter, ArchUnit, Packwerk.
5. For loose coupling: **events** inside the program.

```py run A module with a door
class Catalog:
    def __init__(self): self._rows = {7: {"name": "Teapot", "cents": 2900, "supplier_note": "late again"}}
    def price_of(self, id_): return self._rows[id_]["cents"]          # the door
class Orders:
    def __init__(self, catalog): self.catalog, self._orders, self.on_placed = catalog, [], []
    def place(self, product, n):
        order = {"id": len(self._orders) + 1, "total": self.catalog.price_of(product) * n}
        self._orders.append(order)
        for tell in self.on_placed: tell(order)
        return order
orders, mails = Orders(Catalog()), []
orders.on_placed.append(lambda o: mails.append(f"thanks for order {o['id']}"))
print(orders.place(7, 2), mails)
```

If you need to take one out as a service one day, the cut has already been made. If not, you've lost nothing.

## Growing

A monolith scales as well: several copies behind a load balancer, workers for slow things, read replicas. You can even run the same code with different roles: these ten machines only answer `/api`, those only process jobs.

## When it really hurts

- 100 people wait for *one* deployment.
- A memory leak in the PDF export kills the checkout.
- One part needs GPUs, or ten times as many machines.
- Building and testing take an hour, though you've tried everything.

Take out *exactly this part*. Not everything.

!!! One program, many rooms with doors. The borders are worth more than the number of deployments.

?? Which rule prevents most of the later trouble in a modular monolith?
- Small files
+ No module accesses another module's tables directly
- One language
>> Shared tables tie everything together invisibly. Whoever changes a column then breaks other modules without knowing it.

@src Martin Fowler: MonolithFirst | https://martinfowler.com/bliki/MonolithFirst.html
@src Shopify: Under deconstruction, the state of Shopify's monolith | https://shopify.engineering/shopify-monolith
@src Kamil Grzybek: Modular monolith with DDD | https://github.com/kgrzybek/modular-monolith-with-ddd

=== microservices | Microservices | 2 | monolith, why-distributed

Many small programs, each with its own database, its own team and its own deployment. It solves a problem of *organisations*, and you pay with the problems of distributed systems.

## What you get, what you pay

| Get | Pay |
|---|---|
| Teams deploy independently | network between everything |
| A failure stays in one part, if you build it so | new kinds of failure: timeouts, partial outages |
| Every part scales by itself | no transactions across borders |
| Another language where it helps | tracing, versions, contracts |
| | N pipelines, N alarms, N databases |

The test is simple: *can one team change and deploy its service on a Tuesday without asking anybody?* If not, you have a **distributed monolith**: all the costs, none of the benefits.

@diagram service-boundaries | Cut by domain, or by layer

## Where to cut?

- Along the **domain**, not the technology. "Payments", not "the database service". See [domain-driven design](#domain-driven-design).
- What changes together stays together.
- What *must* be consistent together stays together.
- Rather too large at first. Dividing is easier than joining.
- A size of "one team can look after it" fits better than "100 lines".

**Each service owns its data.** Nobody else reads its tables. Otherwise they're tied together again.

## How do they talk?

- **Directly** (HTTP, gRPC): simple, but both must be up. Chains multiply [failure probabilities](#high-availability) and add up waiting times.
- **Events:** "order placed", and whoever is interested reacts. Loosely coupled, but later and harder to follow.

```py run A chain of calls
import random
rng = random.Random(3)
call = lambda: 10 if rng.random() < 0.99 else 500
def slow(n): return sum(sum(call() for _ in range(n)) >= 500 for _ in range(20_000)) / 20_000
for n in (1, 3, 10): print(f"{n:>2} in a row: {slow(n):5.1%} hit a slow one, and with four nines each → {0.9999 ** n:.3%} available")
```

Rule of thumb: ask for what you need *right now*, and keep what you need often as a copy, updated through events. An order service may store product name and price itself.

## Without this, don't start

1. Automatic deployment, for every service in the same way.
2. Central logs and [traces](#observability).
3. Timeouts, repeats, circuit breakers as a standard.
4. Clear ownership and on-call duty.
5. Contracts between services, tested automatically.

## When?

With three developers: no. With thirty in one area: probably not. With several teams that block each other, or parts with truly different needs: yes, step by step, from the monolith.

In 2023, a team at Amazon Prime Video moved a monitoring tool from many functions back into one process and saved 90% of the infrastructure cost. The point isn't that microservices are bad. It's that the cut was in the wrong place, in the middle of a tight data flow.

!!! Microservices buy independence for teams and cost distribution. Cut by domain, each with its own data, and only when the pain is really there.

?? Three services always have to be deployed together. What does that show?
- Good teamwork
+ The borders are wrong; it's a distributed monolith
- A pipeline is missing
>> Independence was the whole purpose. Without it, putting them together is the honest solution.

@src Martin Fowler: Microservices guide | https://martinfowler.com/microservices/
@src Sam Newman: Building Microservices, 2nd edition | https://samnewman.io/books/building_microservices_2nd_edition/
@src microservices.io: Patterns | https://microservices.io/patterns/

=== domain-driven-design | Domain-driven design | 3 | monolith, oop-basics

The hardest part isn't the technology but understanding what the business really means. DDD, by Eric Evans, puts this understanding at the centre and gives it a form in code.

## One language

If the warehouse says "picking" and the code says `processItems2`, every conversation needs a translation, and in translations mistakes hide. The **ubiquitous language**: the same words in conversation, documents and code. If an expert doesn't understand your class names, look for better ones.

## Bounded contexts

"Customer" isn't one thing:

- in sales: name, wishes, chances,
- in billing: tax number, address, payment terms,
- in support: open questions, history.

One class `Customer` with 80 fields for all serves nobody. A **bounded context** is an area in which a word has *exactly one* meaning.

@diagram bounded-contexts | One word, three meanings

These borders are the best candidates for modules and services. To find them: **event storming**. Everybody at a wall, orange notes for what happens ("order placed", "payment received"), in order of time. Where the words change or another department takes over is a border.

## Between contexts

| Relation | Means |
|---|---|
| **Customer/supplier** | the supplier takes the other's needs into account |
| **Conformist** | you take what you get |
| **Anti-corruption layer** | you translate at the border, so foreign terms don't seep in |
| **Published language** | a documented, shared format |

## Core, supporting, generic

- **Core domain:** what sets you apart. Your best people, build it yourself.
- **Supporting:** needed, nothing special.
- **Generic:** login, bills, mail. Buy it.

Many teams lovingly build their own login system and have no time for what customers pay for.

## Tactics: aggregates

An **aggregate** is a group of objects that is changed only *as a whole*, through one **root**, and whose rules always hold.

```py run An order that protects its rules
from dataclasses import dataclass, field
@dataclass(frozen=True)
class Money:
    cents: int; currency: str = "EUR"
    def __add__(self, o):
        if o.currency != self.currency: raise ValueError("different currencies")
        return Money(self.cents + o.cents, self.currency)

class Order:                                                      # the root
    LIMIT = Money(100_000)
    def __init__(self, id_): self.id, self._lines, self.status, self.events = id_, [], "draft", []
    @property
    def total(self):
        t = Money(0)
        for _, price in self._lines: t = t + price
        return t
    def add(self, product, price):
        if self.status != "draft": raise ValueError("already submitted")
        if (self.total + price).cents > self.LIMIT.cents: raise ValueError("above the credit limit")
        self._lines.append((product, price))
    def submit(self):
        if not self._lines: raise ValueError("an empty order")
        self.status = "submitted"; self.events.append(("OrderSubmitted", self.id, self.total.cents))

o = Order(42); o.add("teapot", Money(2900)); o.submit(); print(o.events)
for bad in (lambda: o.add("tea", Money(450)), lambda: Order(43).submit()):
    try: bad()
    except ValueError as e: print("refused:", e)
```

Rules:

- **One transaction, one aggregate.** Between them, events.
- Keep them **small**. An aggregate "customer with all orders" locks everything.
- Refer to others by id, not by object.

Further words: **entity** and **value** (see [Objects](#oop-basics)), **repository** (loads and stores whole aggregates), **domain service** (logic that belongs to no object).

## When is it worth it?

With complicated rules and experts whom you can ask. For a list with "create, change, delete", it's too much. The language and the borders, though, always help.

!!! One word, one meaning, one area. Put your best effort into the core, and let small aggregates guard the rules.

?? Billing and support both speak of the "customer", but mean different things. What do you do?
- One class with all fields
+ Two models, each in its own context, connected by the customer number
- Forbid one of them to use the word
>> Each area gets what it needs, and a change for support can't break the bills.

@src Eric Evans: Domain-driven design reference (free) | https://www.domainlanguage.com/ddd/reference/
@src Martin Fowler: Bounded context | https://martinfowler.com/bliki/BoundedContext.html
@src Vaughn Vernon: Effective aggregate design | https://www.dddcommunity.org/library/vernon_2011/

=== hexagonal | Keep the core clean | 2 | solid, domain-driven-design

Frameworks and databases come and go. Your rules stay. So the rules shouldn't know anything of the framework. Ports and adapters, hexagonal, onion, clean architecture: different names for one idea.

## The rule

**Dependencies point inwards.** The core knows no HTTP, no SQL, no provider. It says what it needs (**port**), and outside something fulfils it (**adapter**).

@diagram hexagon | The core in the middle, everything else plugs in

```py run The same core, two sets of adapters
from typing import Protocol
# --- core ---
class Rooms(Protocol):                                       # port
    def booked(self, room, day) -> bool: ...
    def save(self, room, day, guest) -> None: ...
class Clock(Protocol):
    def today(self) -> int: ...
def book(rooms: Rooms, clock: Clock, room, day, guest):
    if day < clock.today(): return "in the past"
    if rooms.booked(room, day): return "taken"
    rooms.save(room, day, guest); return "booked"

# --- adapters ---
import sqlite3
class SqlRooms:
    def __init__(self): self.db = sqlite3.connect(":memory:"); self.db.execute("CREATE TABLE b(room, day, guest, UNIQUE(room, day))")
    def booked(self, room, day): return bool(self.db.execute("SELECT 1 FROM b WHERE room=? AND day=?", (room, day)).fetchone())
    def save(self, *row): self.db.execute("INSERT INTO b VALUES(?,?,?)", row)
class MemoryRooms(dict):
    def booked(self, room, day): return (room, day) in self
    def save(self, room, day, guest): self[room, day] = guest
class FixedClock:
    def today(self): return 100

for rooms in (SqlRooms(), MemoryRooms()):
    print(type(rooms).__name__, [book(rooms, FixedClock(), 7, d, "ada") for d in (101, 101, 99)])
```

The core is tested in microseconds, without a database. And the same tests can run against *both* adapters, which shows that the fake behaves like the real one.

## Driving and driven

- **Driving** adapters (left) call the core: web, command line, tests, a scheduler.
- **Driven** adapters (right) are called by it: database, mail, payment.

## Functional core, imperative shell

The simplest form, without interfaces: **pure functions decide, and a thin shell acts**.

```text
load data  →  decide(data) returns a list of actions  →  carry out the actions
```

You don't need a fake for `decide`. You pass values in and look at what comes out.

## Careful, it costs

- Three nearly identical classes (web, core, table) and the translation between them.
- One more jump in every reading.
- "So that we can change the database" is a weak reason. That happens rarely. "So that we can test the rules" is a good one.

For an application that mostly passes data through, use the framework as it was meant. Put the core apart as soon as there are real rules.

!!! Rules inside, technology outside, dependencies inwards. Do it where there are real rules, not everywhere.

?? What shows that your core is really independent?
- It's in its own folder
+ You can test it completely without starting a database or web server
- It has many interfaces
>> The import lines tell the truth. If no framework and no driver turns up there, it's independent.

@src Alistair Cockburn: Hexagonal architecture | https://alistair.cockburn.us/hexagonal-architecture
@src Gary Bernhardt: Boundaries | https://www.destroyallsoftware.com/talks/boundaries
@src Architecture Patterns with Python (free online) | https://www.cosmicpython.com/

=== events-and-cqrs | Events, CQRS and event sourcing | 3 | event-streams, domain-driven-design

Three ideas that are often mentioned in one breath but are independent of each other. Each solves something else, and each has its price.

## 1. Event-driven

A service announces what *has happened*. Whoever is interested reacts.

| | Command | Event |
|---|---|---|
| Name | `ShipOrder` | `OrderPaid` |
| Says | do this | this has happened |
| Receivers | exactly one | none, one, many |
| Can be refused | yes | no, it's in the past |

What goes in?

- **Only the id** (*notification*): small, but everybody asks back.
- **Everything needed** (*state transfer*): no asking back, but larger, and copies everywhere.

The price: nobody sees the whole process any more. "What happens when an order is paid?" is written nowhere. Keep a list of events with senders and receivers (AsyncAPI), and for long processes, use [orchestration](#outbox-and-sagas).

## 2. CQRS: write one way, read another

**Command query responsibility segregation.** Writing needs rules and normalised tables. Reading wants everything ready on one page. So: two models.

@diagram cqrs | One side decides, the other shows

The simple form: in the *same* database, the reading side uses its own queries or a materialised view. The large form: its own reading database, filled through events. Then it lags behind, and somebody will ask why their change isn't visible.

## 3. Event sourcing: the history is the truth

Don't store the state, but everything that has happened. The state is the sum.

```py run An account as a history
from functools import reduce
def apply(state, e):
    kind, x = e
    return {"opened": lambda: {"balance": 0, "open": True}, "deposited": lambda: {**state, "balance": state["balance"] + x},
            "withdrawn": lambda: {**state, "balance": state["balance"] - x}, "closed": lambda: {**state, "open": False}}[kind]()
history = [("opened", None), ("deposited", 1000), ("withdrawn", 300)]

def withdraw(events, cents):                                     # decide from the state, append an event
    s = reduce(apply, events, {})
    if s["balance"] < cents: return f"refused, balance is {s['balance']}"
    events.append(("withdrawn", cents)); return "ok"
print(withdraw(history, 500), "|", withdraw(history, 500))
print("now:     ", reduce(apply, history, {})); print("back then:", reduce(apply, history[:2], {}))
print("a new question about old data:", sum(1 for k, _ in history if k == "withdrawn"), "withdrawals")
```

**Good:** a complete history, travelling back in time, new views over old data. Bookkeeping, logistics, medicine.

**Hard:**

- Events live forever. Old forms must remain readable (*upcasting*).
- Long histories need **snapshots**.
- "Which accounts have over 1,000 euros?" isn't possible without CQRS.
- [Deleting personal data](#privacy) contradicts "never change".
- A mistake is corrected with a counter-event, not with `UPDATE`.

## Do you need it?

- Events between services: often.
- CQRS in the small form: often useful.
- Event sourcing: for *some* parts in which history is the business. Hardly ever for a whole system.

A plain table `order_history`, filled in the same transaction, gives you 80% of the benefit with 5% of the effort.

!!! Events tell what happened, CQRS separates reading from writing, event sourcing stores the history. Take each only where you need it.

?? Which one is an event?
- `SendInvoice`
+ `InvoiceSent`
- `GetInvoice`
>> An event is in the past and can't be refused any more. `SendInvoice` is a request to somebody.

@src Martin Fowler: What do you mean by "event-driven"? | https://martinfowler.com/articles/201701-event-driven.html
@src Greg Young: CQRS documents | https://cqrs.wordpress.com/wp-content/uploads/2010/11/cqrs_documents.pdf
@src Azure: Event sourcing pattern | https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing

=== service-discovery | Gateways, discovery and meshes | 2 | microservices, cdn-and-proxies

Fifty services, each with several copies that appear and disappear. How does one find the other, and who looks after login, limits and encryption?

## Finding each other

@diagram discovery | Ask, then call

- **DNS:** a name, the address behind it changes. Simple, works everywhere. Pay attention to how long programs remember answers.
- **Registry:** services register and send heartbeats (Consul, Eureka). The caller fetches the list.
- **Platform:** in [Kubernetes](#kubernetes), a service has a fixed name, and the rest happens underneath.

Choosing the copy: in turn, at random, or **the least busy**. A good, simple trick is *two at random, take the freer one*:

```py run The power of two choices
import random
def fullest(choose, n=100, jobs=10_000, seed=1):
    rng = random.Random(seed); load = [0] * n
    for _ in range(jobs): load[choose(load, rng)] += 1
    return max(load)
one = lambda l, r: r.randrange(len(l))
def two(l, r): a, b = r.randrange(len(l)), r.randrange(len(l)); return a if l[a] <= l[b] else b
print("average 100 per server; fullest at random:", fullest(one), "| best of two:", fullest(two))
```

## API gateway

One door for the outside world: routing, login, limits, TLS, logs, sometimes combining several answers.

Keep it **stupid**. If business rules move in there, a new monolith arises, one that belongs to all and that nobody dares to touch.

## Service mesh

Every service needs timeouts, repeats, encryption, metrics. Building this into each in five languages is tiresome. A **mesh** puts a small proxy next to each service (**sidecar**) or on each machine, and it takes care of it: Istio, Linkerd, Cilium.

- **mTLS** everywhere: every service proves who it is.
- Distribute traffic: 5% to the new version.
- The same metrics for all.

The price: another layer that can fail, more delay, more memory, a great deal of knowledge. With ten services, a common library is enough. With two hundred in five languages, a mesh is worth it.

Careful: if application, mesh *and* gateway each try three times, one request becomes 27. Repeat in **one** layer.

## Contracts

How do you notice that a change breaks others, *before* deploying? With **consumer-driven contracts** (Pact), each caller writes down what it needs. The provider tests against all of them in its pipeline.

!!! A name instead of an address, a stupid gateway, a mesh only with many services, and repeats in one layer only.

?? Application, mesh and gateway each make up to 3 attempts. How many requests can hit a service that's already overloaded?
- 3
- 9
+ 27
>> 3 × 3 × 3. That is how a small disturbance becomes a storm. Repeat in one layer, and limit it by a budget.

@src microservices.io: Service discovery | https://microservices.io/patterns/client-side-discovery.html
@src Istio: What is Istio? | https://istio.io/latest/docs/overview/what-is-istio/
@src Mitzenmacher: The power of two choices in randomized load balancing | https://www.eecs.harvard.edu/~michaelm/postscripts/tpds2001.pdf

=== resilience | Resilience | 2 | microservices, idempotency

In a system of many parts, something is always broken. Resilience means that *your* users notice as little of it as possible, and that you don't make things worse.

## 1. Timeout

Every call needs one. How long? Look at the 99.9th percentile and add something. And pass on the *remaining* time: if the user waits 2 seconds at most, a service three levels down shouldn't still be calculating after 5 (**deadline propagation**).

## 2. Retry, carefully

Only for passing faults (timeout, 503), only if [repeating is safe](#idempotency), at most two or three times, with growing pauses **and chance**.

```py run Why randomness is needed
import random
from collections import Counter
rng = random.Random(1)
def busiest(delay): return max(Counter(int(delay(n) * 10) for _ in range(1000) for n in range(3)).values())
print("requests in the busiest tenth of a second after a blip, 1,000 clients:")
print("  fixed pause:        ", busiest(lambda n: 1))
print("  doubling:           ", busiest(lambda n: 2 ** n))
print("  doubling + jitter:  ", busiest(lambda n: rng.uniform(0, 2 ** n)))
```

Without chance, all come back at the same moment and knock the service over again.

With a **retry budget**: at most 10% of requests may be repeats. If more fail, repeating won't help any more anyway.

## 3. Circuit breaker

If a service keeps failing, stop asking for a while. It recovers, and you don't waste time.

@diagram circuit-breaker | Closed, open, half-open

```py run A circuit breaker
class Breaker:
    def __init__(self, limit=3, rest=30): self.limit, self.rest, self.fails, self.opened = limit, rest, 0, None
    def call(self, fn, now, fallback):
        if self.opened is not None and now - self.opened < self.rest: return f"{fallback} (open, not even asked)"
        try: r = fn()
        except Exception:
            self.fails += 1
            if self.fails >= self.limit: self.opened = now
            return f"{fallback} (failed)"
        self.fails, self.opened = 0, None
        return r
b, up = Breaker(), False
def service():
    if not up: raise ConnectionError
    return "live recommendations"
for now in (0, 1, 2, 3, 20, 33): up = now > 25; print(f"{now:>3}s", b.call(service, now, "bestsellers"))
```

## 4. Bulkhead

Ships have separate compartments, so that one leak doesn't sink them. Give each dependency its own, limited pool. If the slow partner uses up *its* 10 connections, 40 remain for everything else.

## 5. Fallback

- An older answer from the cache.
- A simpler one: bestsellers instead of personal recommendations.
- Leave it out: the page without reviews.
- Accept and do later: a queue.

Ask of each dependency: *do we need it for the most important thing?* Selling without recommendations is possible. Selling without prices isn't.

## 6. Shed load

If too much comes in, refuse part of it **at once** and serve the rest well. More in [Limits](#rate-limiting).

## Cascading failure

@chart cascade | Load, and what comes out

One server fails, the others take over its load, exceed their limit, get slow, clients repeat, more load. Soon everything is down, *and it doesn't come back*, although the original cause has long gone: the repeats alone keep it down (**metastable failure**). The way out is usually to take away load and let it in again slowly.

Against it: limits on concurrency, retry budgets, reserves, and an upper bound on queues.

!!! Timeout always, repeat rarely and with chance, stop asking when it's hopeless, separate pools, and have a plan B.

?? A dependency has been failing completely for ten minutes. What does the circuit breaker bring?
- It repairs the dependency
+ Answers come at once from the fallback instead of after a timeout, and the dependency can recover
- It repeats faster
>> Without it, each request waits for the timeout, and the pile of waiting requests brings your service down too.

@src AWS Builders' Library: Timeouts, retries and backoff with jitter | https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
@src Release It!, 2nd edition, Michael Nygard | https://pragprog.com/titles/mnee2/release-it-second-edition/
@src Google SRE book: Addressing cascading failures | https://sre.google/sre-book/addressing-cascading-failures/
@src Bronson and others: Metastable failures in distributed systems | https://sigops.org/s/conferences/hotos/2021/papers/hotos21-s11-bronson.pdf

=== multi-tenancy | Many customers, one system | 2 | authorization, sharding

SaaS means: a thousand companies use the same software. How strictly do you separate them? This decision affects price, safety and every table.

## Three models

@diagram tenancy | Shared, divided, separate

| | Separation | Cost per customer | Effort |
|---|---|---|---|
| **Everything shared,** `tenant_id` in every table | through code | tiny | low |
| **Own schema or database** | through the database | medium | migrations × N |
| **Own installation** | complete | high | high |

Usual: small customers share, and large ones or those with special requirements get their own. Build it so that a customer can **move** from one to the other.

## Never mix

The worst mistake of a SaaS company: customer A sees customer B's data. So don't rely on everybody thinking of `WHERE tenant_id = …`:

1. The tenant comes from the **session**, never from the request.
2. A layer adds the filter automatically.
3. **Row-level security** in the database as a second line of defence.
4. Foreign keys that include `tenant_id`, so that no row can refer to another customer.
5. Caches, search indexes, files, queues, logs: the tenant is part of the key everywhere.
6. An automatic test: create two customers, call *every* endpoint as A with ids from B, expect 404.

```py run A repository that can't forget
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE doc(id INTEGER PRIMARY KEY, tenant TEXT, title TEXT); INSERT INTO doc VALUES(1,'acme','plan'),(2,'globex','secret');")
class Docs:
    def __init__(self, tenant): self.tenant = tenant                      # from the session, once
    def get(self, id_): return db.execute("SELECT title FROM doc WHERE tenant = ? AND id = ?", (self.tenant, id_)).fetchone()
print(Docs("acme").get(1), Docs("acme").get(2))
```

## Noisy neighbours

One customer imports ten million rows, and it gets slow for everybody. Against it:

- [Limits](#rate-limiting) per customer: requests, jobs, storage.
- **Fair queues:** not one queue for all, but take from each customer in turn.
- Heavy work into its own pool.
- Measure per customer, or you won't find the cause.

**Shuffle sharding:** give each customer a random *pair* out of eight servers. If a customer brings down their two, only those customers with exactly the same pair lose everything. There are 28 pairs. With 100 servers and five each, there are 75 million.

## What customers ask for

Single sign-on (SAML, OIDC), automatic user management (SCIM), roles, an audit log, data in a certain country, exporting everything, deleting everything. Plan for the first four early.

!!! Share to keep it cheap, separate where it's required. The tenant comes from the session, gets into every key, and is tested with foreign ids.

?? Where may the tenant's id come from when handling a request?
- From the address, such as `?tenant=acme`
+ From the logged-in session
- From the body
>> Everything in the request can be changed by the user. Only the session has been checked by you.

@src AWS: SaaS tenant isolation strategies | https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/saas-tenant-isolation-strategies.html
@src AWS Builders' Library: Workload isolation using shuffle sharding | https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/
@src PostgreSQL docs: Row security policies | https://www.postgresql.org/docs/current/ddl-rowsecurity.html

=== evolving-systems | Rebuilding a system while it runs | 3 | refactoring, microservices

Nobody starts from nothing. The real art is to change a system that a thousand customers are using at this moment.

## Why rewriting fails

Netscape began again from zero in 1998 and had no new major version for about three years. The old one contains hundreds of small corrections whose reason nobody remembers. During the rewrite, it runs on, and the new one never catches up.

## The strangler fig, step by step

@diagram migration-steps | Extract a service from a monolith

1. **Put a layer in front** that decides who answers. At first, always the old.
2. **Choose a first piece:** useful, but not vital, with few connections. Not the login and not the core.
3. **Separate it inside** first: a module with a door, *in* the monolith.
4. Build the new one. Let both run and **compare**.
5. Redirect: 1%, 10%, 100%. With a switch to go back.
6. **Remove the old.** This step is often forgotten, and then you have two systems forever.

## Compare without risk

```py run Shadow traffic
import random
rng = random.Random(2)
def old(cart): return round(sum(cart) * 0.9) if len(cart) >= 3 else sum(cart)
def new(cart): return round(sum(cart) * 0.9) if len(cart) > 3 else sum(cart)       # a small mistake
different = []
def price(cart):
    a = old(cart)
    try:
        b = new(cart)
        if a != b: different.append((len(cart), a, b))
    except Exception as e: different.append(e)
    return a                                                     # the customer always gets the old answer
for _ in range(1000): price([rng.randrange(100, 900) for _ in range(rng.randrange(1, 6))])
print(len(different), "of 1,000 differ, all with", {d[0] for d in different}, "items")
```

It works for reading. With writing, be careful that things don't happen twice.

## Moving data

The hardest part. In phases, each reversible:

1. The old one writes and reads.
2. **Both** are written; the old one is read. Copy old data over.
3. Compare continuously until the number of differences is zero.
4. Read the new one, still write both. The way back is open.
5. Only the new.

Dual writing has the [known problem](#outbox-and-sagas). Better: *one* writes, and changes flow across through the log (CDC).

## A deadline for the end

A migration that is 80% finished costs *more* than none: two systems, two sets of knowledge. So plan the last step from the beginning. Will Larson calls it the only scalable fix for technical debt, and its phases: *reduce risk, enable, finish*. The last 20% often have to be done by the migrating team itself, instead of asking others again and again.

## Laws of old systems

- **Hyrum's law:** with enough users, *every* observable behaviour is relied upon by somebody, no matter what you've promised.
- **Gall's law:** a complex system that works has invariably evolved from a simple one that worked.
- **Second-system effect:** the second version is overloaded with everything left out of the first.

## Saying it to the business

Not "we need to clean up", but: "every change in the order process takes three weeks today. In four months, it will be three days. In between, you'll get these two features."

!!! Piece by piece, compare, with a way back, and really finish. Data moves in phases. The old system knows more than you think.

?? What's the most frequently forgotten step of a migration?
- Building the new
+ Switching off and deleting the old
- The drawing
>> As long as both run, you pay for both, and nobody knows for sure which one is right.

@src Joel Spolsky: Things you should never do, part I | https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/
@src Will Larson: Migrations, the sole scalable fix to tech debt | https://lethain.com/migrations/
@src GitHub: Scientist, for carefully refactoring critical paths | https://github.com/github/scientist
@src Hyrum's law | https://www.hyrumslaw.com/
