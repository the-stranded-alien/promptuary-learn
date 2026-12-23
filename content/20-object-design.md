%% Object design and patterns | Low-level design | violet | Low-level design: objects, principles and patterns, and a method for turning a problem into classes.

=== oop-basics | Objects and classes | 1 | functions, collections

An object keeps data together with the functions that look after it. The goal isn't to model the world but to keep rules in one place.

## A class with a purpose

```py run An account that guards its rule
class Account:
    def __init__(self, owner: str):
        self.owner = owner
        self._cents = 0                       # "_" says: please don't touch from outside

    def deposit(self, cents: int) -> None:
        if cents <= 0: raise ValueError("must be positive")
        self._cents += cents

    def withdraw(self, cents: int) -> None:
        if cents > self._cents: raise ValueError(f"only {self._cents} available")
        self._cents -= cents

    @property
    def balance(self) -> int: return self._cents

a = Account("Ada"); a.deposit(1000); a.withdraw(300)
print(a.balance)
try: a.withdraw(5000)
except ValueError as e: print(e)
```

If anybody could change `_cents`, you'd have to check the whole program to know that the balance is never negative. Like this, it's these few lines. That is an **invariant**: something that always holds.

## Four words

- **Encapsulation:** the inside is hidden, and rules are kept.
- **Abstraction:** a simple view of something complicated. You call `send()`, not twelve steps of SMTP.
- **Polymorphism:** the same call, different behaviour.
- **Inheritance:** a class takes over another's behaviour.

```py run Polymorphism: no if needed
from abc import ABC, abstractmethod
class Shape(ABC):
    @abstractmethod
    def area(self) -> float: ...
class Square(Shape):
    def __init__(self, a): self.a = a
    def area(self): return self.a ** 2
class Circle(Shape):
    def __init__(self, r): self.r = r
    def area(self): return 3.14159 * self.r ** 2

print([round(s.area(), 1) for s in (Square(2), Circle(1))])
```

A new shape is a new class. The loop doesn't change.

## Composition over inheritance

Inheritance is the strongest tie there is. A change in the parent can break all children. And you quickly want things that don't fit in a tree: a penguin is a bird and doesn't fly.

```py run Put it together instead of inheriting it
class Duck:
    def __init__(self, name, fly, sound): self.name, self.fly, self.sound = name, fly, sound
    def show(self): return f"{self.name}: {self.fly()}, {self.sound()}"
wings, none = lambda: "flies", lambda: "stays on the ground"
print(Duck("Mallard", wings, lambda: "quack").show())
print(Duck("Rubber duck", none, lambda: "squeak").show())
```

Rule: inherit only if *every* place that expects the parent can also work with the child. Otherwise, an object **has** another.

## Values and entities

- A **value** is defined by its content: 5 euros, a date, an address. Two equal ones are interchangeable. Make them unchangeable.
- An **entity** has an identity: customer 7 remains customer 7, even with a new name.

`Money(500, "EUR")` as a type of its own prevents adding euros to dollars. Passing plain numbers and texts everywhere is a smell called *primitive obsession*.

!!! Hide data behind methods that keep a rule. Compose rather than inherit. Make values unchangeable.

?? Why shouldn't everybody be able to change `_cents` directly?
- It would be slower
+ Then nobody could guarantee any more that the balance stays valid
- Python forbids it
>> The rule "never below zero" holds only if every change goes through the method that checks it.

@src Refactoring.Guru: Basics of OOP | https://refactoring.guru/design-patterns/book
@src Python docs: Classes | https://docs.python.org/3/tutorial/classes.html
@src Oracle: Object-oriented programming concepts | https://docs.oracle.com/javase/tutorial/java/concepts/

=== solid | SOLID, coupling and cohesion | 2 | oop-basics

Good design has one aim: that the next change is easy. Everything here is a means to that, and none of it is an end in itself.

## The two forces

- **Cohesion:** what is inside a module belongs together. *High is good.*
- **Coupling:** how much modules must know about each other. *Low is good.*

The test: *how many files do I touch for a typical change?*

## SOLID

**S, single responsibility.** One reason to change. If the finance department and the design team both ask for changes to the same class, it's two.

**O, open/closed.** New behaviour through new code, not by changing the old. A new payment method is a new class, not another `elif`.

**L, Liskov substitution.** A child must keep what the parent promises.

```py run The famous square
class Rectangle:
    def __init__(self, w, h): self.w, self.h = w, h
    def set_width(self, w): self.w = w
    def area(self): return self.w * self.h
class Square(Rectangle):
    def __init__(self, a): super().__init__(a, a)
    def set_width(self, w): self.w = self.h = w          # keeps it square, breaks the promise

def double_the_width(r):
    before = r.area(); r.set_width(r.w * 2)
    return r.area() == before * 2
print("rectangle:", double_the_width(Rectangle(2, 3)), "| square:", double_the_width(Square(3)))
```

In mathematics, a square is a rectangle. In code that changes the width, it isn't. *Behaviour* counts.

**I, interface segregation.** Small interfaces. Whoever only reads shouldn't depend on `delete`.

**D, dependency inversion.** The important logic doesn't depend on details. Both depend on an interface.

@diagram dependency-inversion | Turn the arrow around

```py run Dependency injection, without a framework
from typing import Protocol
class Notifier(Protocol):
    def send(self, to: str, text: str) -> None: ...

class Orders:
    def __init__(self, notifier: Notifier): self.notifier = notifier      # it's handed in
    def place(self, customer): self.notifier.send(customer, "Thank you for your order"); return "placed"

class Email:
    def send(self, to, text): print("email to", to)
class FakeNotifier:
    def __init__(self): self.sent = []
    def send(self, to, text): self.sent.append(to)

Orders(Email()).place("ada")
fake = FakeNotifier(); Orders(fake).place("bo"); print("test sees:", fake.sent)
```

`Orders` doesn't know about mail. In the test, you put in a fake. That's all **dependency injection** is: pass it in rather than create it inside.

## More good rules

- **Law of Demeter:** `order.customer.address.city.tax` knows too much. Ask `order.tax()`.
- **Tell, don't ask:** `account.withdraw(5)`, not `if account.balance > 5: account.balance -= 5`.
- **Make illegal states unrepresentable:** an order that is either `Draft`, `Paid(at)` or `Sent(at, tracking)` can't be "sent but unpaid".

## The other side

An interface with only one implementation, a factory for a factory, eight files for "save user": that is also bad design. Each layer costs everyone who reads it. Add flexibility where changes *really happen*. You recognise the place at the second or third change.

!!! Things that change together belong together. Pass dependencies in, keep the parent's promises, and don't build layers in advance.

?? You need to test a class that charges real cards. What helps most?
- Test in production
+ Hand the payment service in through an interface, and use a fake in the test
- No test
>> The class doesn't care who is behind it. This is dependency inversion in practice.

@src Robert C. Martin: The principles of OOD | http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod
@src Martin Fowler: Inversion of control containers and dependency injection | https://martinfowler.com/articles/injection.html
@src Dan North: CUPID, for joyful coding | https://dannorth.net/blog/cupid-for-joyful-coding/

=== uml | Drawing designs | 1 | oop-basics

A drawing with five boxes explains more than two pages of text. You need no tool and no complete UML, only a handful of signs that everybody understands.

## Class diagram

@diagram class-diagram | An order and its parts

| Sign | Means | Example |
|---|---|---|
| line with number | knows, how many | order `1` to `1..*` items |
| filled diamond | consists of; dies together | order ◆ items |
| empty diamond | has; lives on its own | team ◇ people |
| hollow triangle | is a | card ▷ payment |
| dashed, open arrow | uses for a moment | |

In the box: name, the most important data, the most important methods. Leave out getters and everything obvious.

## Sequence diagram

Who speaks with whom, and in what order? For processes with several participants, this is the most useful diagram of all. Time runs from top to bottom.

```text
Browser        Orders        Stock         Payment
   │ place(cart) │             │              │
   │────────────▶│ reserve     │              │
   │             │────────────▶│              │
   │             │◀──── ok ────│              │
   │             │ charge      │              │
   │             │───────────────────────────▶│
   │             │◀────────── declined ───────│
   │             │ release     │              │
   │             │────────────▶│              │
   │◀─ declined ─│             │              │
```

As soon as you draw it, you ask: *what if this answer never comes?*

## State diagram

For things with a life: order, ticket, subscription. Which states, which transitions, what is forbidden?

```py run A state machine as a table
MOVES = {("draft", "pay"): "paid", ("paid", "ship"): "sent", ("paid", "cancel"): "refunded", ("draft", "cancel"): "cancelled"}
def move(state, event): return MOVES.get((state, event), f"not allowed: {event} while {state}")
print(move("draft", "pay"), "|", move("sent", "cancel"))
states = {"draft", "paid", "sent", "refunded", "cancelled"}
print("ends:", sorted(states - {s for s, _ in MOVES}))
```

## C4: maps at four scales

For whole systems, Simon Brown's **C4 model**:

1. **Context:** your system, its users, and the systems around it.
2. **Container:** applications and data stores (nothing to do with Docker).
3. **Component:** the parts inside one of them.
4. **Code:** seldom worth it.

Draw the first two for each system. They belong in the README.

## Good drawings

- One question per drawing.
- Label the arrows: *what* flows there?
- A title and a date.
- As text in the repository (**Mermaid**, D2, PlantUML), so that they change along with the code.

!!! Class diagrams for structure, sequence diagrams for processes, state diagrams for lives, C4 for systems. Five boxes are enough.

?? You want to explain what happens between four services when a payment fails. Which diagram?
- Class diagram
+ Sequence diagram
- A table
>> It shows who tells whom what in which order, including the case that something doesn't answer.

@src C4 model | https://c4model.com/
@src Mermaid | https://mermaid.js.org/intro/
@src Martin Fowler: UML Distilled | https://martinfowler.com/books/uml.html

=== creational-patterns | Patterns for creating | 2 | solid

A **design pattern** is a proven solution with a name. The name is half the value: "a builder" says more than five sentences. This lesson is about how objects come into being.

## Factory

One place decides *which* class is created.

```py run Choose by a value
import json
class Csv:
    def write(self, rows): return "\n".join(",".join(map(str, r)) for r in rows)
class Json:
    def write(self, rows): return json.dumps(rows)
EXPORTERS = {"csv": Csv, "json": Json}
def exporter(kind):
    try: return EXPORTERS[kind]()
    except KeyError: raise ValueError(f"unknown format {kind!r}, choose from {sorted(EXPORTERS)}") from None
print(exporter("csv").write([[1, "tea"], [2, "pot"]]))
```

In languages with functions as values, a dictionary is often enough. **Abstract factory** is the larger relative: it creates whole families that fit together, for instance all controls for macOS or for Windows.

## Builder

For objects with many, partly optional parts, step by step. Everything is checked at the end.

```py run A query, step by step
class Query:
    def __init__(self, table): self.table, self.wheres, self.args, self.n = table, [], [], None
    def where(self, condition, value): self.wheres.append(condition); self.args.append(value); return self
    def limit(self, n): self.n = n; return self
    def build(self):
        sql = f"SELECT * FROM {self.table}"
        if self.wheres: sql += " WHERE " + " AND ".join(self.wheres)
        if self.n: sql += f" LIMIT {self.n}"
        return sql, self.args
print(Query("orders").where("cents > ?", 1000).where("status = ?", "open").limit(5).build())
```

In Python and Kotlin, named parameters with default values often replace the builder. In Java, it's everywhere.

## Singleton

Exactly one object for the whole program. Convenient, and today often seen as an anti-pattern: a global variable in disguise. Tests influence each other, and nobody sees who uses it.

The better way: create **one** at the start and *pass it in*. "Only one exists" is then a decision made at the top, not a property of the class.

If you do need it: in Python, a module is already one. In Java, an `enum` with one value is safe with threads.

## Prototype

Copy an existing object and change a little: `dataclasses.replace(order, status="paid")`, `{ ...order, status: "paid" }`. For unchangeable objects, this is everyday life.

## Object pool

Reuse what is expensive to make, such as [database connections](#database-access) and threads. For ordinary objects, no: the garbage collector is quicker.

!!! A factory chooses, a builder assembles, a pool lends. Instead of a singleton, create one object and hand it on.

?? Why is a singleton often a problem in tests?
- It is slow
+ State from one test remains for the next, and you can't put in a fake
- Tests can't call it
>> Hand the dependency in, and each test gets a fresh one.

@src Refactoring.Guru: Creational patterns | https://refactoring.guru/design-patterns/creational-patterns
@src Python Patterns Guide, Brandon Rhodes | https://python-patterns.guide/

=== structural-patterns | Patterns for composing | 2 | solid

How do you put parts together without having to change them? These patterns wrap, translate and simplify.

## Adapter

Makes something foreign fit your interface.

```py run Two providers, one interface
class PayFast:                                        # foreign, not to be changed
    def make_payment(self, amount_eur, ref): return {"state": "OK", "ref": ref, "amount": amount_eur}
class PayFastAdapter:                                 # ours
    def __init__(self, api): self.api = api
    def charge(self, cents, order_id): return self.api.make_payment(cents / 100, f"order-{order_id}")["state"] == "OK"
print(PayFastAdapter(PayFast()).charge(2900, 42))
```

Your code knows only `charge(cents, order_id)`. If you change the provider, you write one new adapter. In domain-driven design, a whole layer of these is called an **anti-corruption layer**.

## Decorator

Puts something around an object with the *same* interface and adds behaviour. Can be stacked.

```py run Layers around a call
import functools
def retry(times):
    def wrap(fn):
        @functools.wraps(fn)
        def inner(*a):
            for n in range(1, times + 1):
                try: return fn(*a)
                except ConnectionError:
                    print(f"  attempt {n} failed")
                    if n == times: raise
        return inner
    return wrap
def cached(fn):
    memory = {}
    def inner(*a):
        if a not in memory: memory[a] = fn(*a)
        return memory[a]
    return inner

failures = iter([True, True, False])
@cached
@retry(3)
def price(product):
    if next(failures): raise ConnectionError
    return 2900
print(price("pot")); print(price("pot"), "from the cache")
```

Middleware in web frameworks is the same idea. Note the order: here, the cache is outside, so a hit needs no attempts.

## Facade

One simple door in front of a complicated house: `checkout.place(cart)` instead of calling eight services in the right order.

## Proxy

The same interface, but controls access: loads later (*lazy*), checks permissions, or stands for an object on another machine. It looks like a decorator. The purpose differs: a decorator *adds*, a proxy *controls*.

## Composite

A single thing and a group are treated alike. For trees:

```py run Files and folders
class File:
    def __init__(self, name, size): self.name, self._size = name, size
    def size(self): return self._size
class Folder:
    def __init__(self, name, *children): self.name, self.children = name, children
    def size(self): return sum(c.size() for c in self.children)
home = Folder("home", File("a.txt", 10), Folder("photos", File("1.jpg", 500), File("2.jpg", 700)))
print(home.size())
```

## Bridge and flyweight

- **Bridge:** two things that vary independently, for instance *kind of message* × *channel*. Not `UrgentEmail, UrgentSms, NormalEmail, NormalSms`, but a message that *has* a channel. 2 + 2 classes instead of 2 × 2.
- **Flyweight:** share what is the same. In a text with a million letters, each "a" doesn't need its own picture.

!!! An adapter translates, a decorator adds, a facade simplifies, a proxy controls, a composite makes trees uniform.

?? You want to log every call to a repository without changing the repository. Which pattern?
- Adapter
+ Decorator
- Composite
>> Same interface, something added around it. The rest of the program doesn't notice.

@src Refactoring.Guru: Structural patterns | https://refactoring.guru/design-patterns/structural-patterns
@src SourceMaking: Structural patterns | https://sourcemaking.com/design_patterns/structural_patterns

=== behavioural-patterns | Patterns for behaviour | 2 | solid

Who decides what, and who tells whom? These patterns distribute behaviour so that new rules don't mean longer `if` chains.

## Strategy

Interchangeable algorithms.

```py run Discounts as strategies
from dataclasses import dataclass
@dataclass
class Cart: cents: int; items: int
none = lambda c: 0
percent = lambda p: lambda c: c.cents * p // 100
three_for_two = lambda c: (c.items // 3) * (c.cents // max(c.items, 1))
best_of = lambda *ds: lambda c: max(d(c) for d in ds)

for name, d in {"none": none, "10%": percent(10), "3 for 2": three_for_two, "best": best_of(percent(10), three_for_two)}.items():
    print(f"{name:8} −{d(Cart(6000, 6))}")
```

In many languages, a strategy is just a function.

## Observer

Whoever is interested registers. When something happens, everybody is told.

@diagram observer | One event, many listeners

```py run Loose ends
from collections import defaultdict
class Events:
    def __init__(self): self.listeners = defaultdict(list)
    def on(self, name, fn): self.listeners[name].append(fn); return lambda: self.listeners[name].remove(fn)
    def emit(self, name, data):
        for fn in list(self.listeners[name]):
            try: fn(data)
            except Exception as e: print("  one listener failed:", e)
bus = Events()
bus.on("order.paid", lambda o: print("send mail for", o))
bus.on("order.paid", lambda o: 1 / 0)
stop = bus.on("order.paid", lambda o: print("update stock for", o))
bus.emit("order.paid", 42); stop(); bus.emit("order.paid", 43)
```

`Orders` doesn't know mail or stock. The price: you no longer see in the code what follows. And forgotten subscriptions are a typical memory leak.

## State

Behaviour depends on the state. Instead of `if state == …` in every method, each state is an object, or you use a table as in [Drawing designs](#uml). You use it in the [vending machine](#lld-vending-machine).

## Command

An action becomes an object: it can be queued, logged, repeated and **undone**.

```py run Undo and redo
class Insert:
    def __init__(self, at, text): self.at, self.text = at, text
    def do(self, s): return s[:self.at] + self.text + s[self.at:]
    def undo(self, s): return s[:self.at] + s[self.at + len(self.text):]
class Editor:
    def __init__(self): self.text, self.done, self.undone = "", [], []
    def run(self, c): self.text = c.do(self.text); self.done.append(c); self.undone.clear()
    def undo(self):
        if self.done: c = self.done.pop(); self.text = c.undo(self.text); self.undone.append(c)
    def redo(self):
        if self.undone: c = self.undone.pop(); self.text = c.do(self.text); self.done.append(c)
e = Editor(); e.run(Insert(0, "tea")); e.run(Insert(0, "green "))
print(e.text); e.undo(); print(e.text); e.redo(); print(e.text)
```

## Chain of responsibility

A request passes through several stations. Each handles it or passes it on: middleware, approval up to 100 euros by the team lead, above that by management.

## Template method

The framework fixes the sequence and leaves gaps. "Read, process, write", where you fill in only *process*. With functions as parameters, this often works without inheritance.

## Iterator, mediator, visitor, memento

- **Iterator:** go through something without knowing its structure. Built into most languages.
- **Mediator:** ten parts don't talk to each other but to one in the middle. Like a control tower.
- **Visitor:** new operations over a fixed set of types, typical for [compilers](#build-a-language). Where a language has pattern matching, you rarely need it.
- **Memento:** save a state to come back to it later.

## Don't look for nails

Patterns are answers. First have the problem. Two `if`s are easier than a strategy with an interface and three classes. Introduce the pattern when the third case comes.

!!! Strategy exchanges rules, observer tells listeners, state changes behaviour, command makes actions undoable. A function is often enough.

?? An editor needs undo. Which pattern fits?
- Strategy
+ Command
- Facade
>> Each change is an object that can do itself and undo itself. A list of them is the history.

@src Refactoring.Guru: Behavioral patterns | https://refactoring.guru/design-patterns/behavioral-patterns
@src Game Programming Patterns, Robert Nystrom (free) | https://gameprogrammingpatterns.com/
@src Peter Norvig: Design patterns in dynamic languages | https://norvig.com/design-patterns/

=== lld-method | A method for low-level design | 2 | behavioural-patterns, uml

"Design a parking lot." In interviews and at work, the task is vague on purpose. This method brings you from there to clean classes in about 45 minutes.

## Six steps

@diagram lld-steps | From question to code

**1. Requirements (5 min).** Ask. *Several floors? Which vehicles? How is payment made? What happens when it's full?* Write down what's in, and what's **out**. Three to five use cases are enough.

**2. Things and actions (5 min).** Nouns become candidates for classes, verbs for methods. Then delete: a noun with one value and no behaviour is only a field.

**3. Relations (5 min).** Who has whom, how many? Who is responsible for which rule? Whoever has the data should also decide.

**4. Interfaces (5 min).** The public methods, with types, before any code:

```py
class ParkingLot:
    def enter(self, plate: str, kind: Kind) -> Ticket: ...      # raises LotFull
    def leave(self, ticket_id: str, now: datetime) -> Receipt: ...
```

**5. Code (20 min).** The most important path first, completely. Then errors. Then extras.

**6. Test (5 min).** Go through it by hand: normal, full, twice, unknown. Then talk about extensions.

## What reviewers and interviewers look at

| | Good | Weak |
|---|---|---|
| Clarity | asks, states limits | starts at once |
| Responsibility | rules in the right place | one `Manager` that does everything |
| Extension | new kinds without changing the old | `if kind == …` in seven places |
| Correctness | errors and borders | only the sunny day |
| Concurrency | says what happens when two act at once | never mentioned |
| Proportion | simple, patterns with a reason | five patterns for a coffee machine |

## Where do patterns come from?

By themselves, from one question: *what will probably change?*

| "This could change" | Pattern |
|---|---|
| how the price is worked out | strategy |
| which kinds there are | factory, or a table |
| who must be told | observer |
| what's allowed in which phase | state |
| actions must be undoable | command |
| rules one after another | chain |

## Concurrency, always

Ask at each change: *what if two do it at the same moment?* In one program: a lock around the check and the change together. In a real system with several servers, the [database](#transactions) decides, with a condition or a unique index. Say both.

## Time and chance from outside

Pass `now` and random numbers in. Then a parking ticket of three days can be tested in a millisecond.

The next module works through ten such tasks. Try each **yourself first**, for 30 minutes, and only then read the solution. There is never only one.

!!! Clarify, find things, distribute responsibility, define interfaces, write the main path, test. Ask what changes, and what happens at the same time.

?? What do you do first when someone says "design a lift"?
- Write a class `Elevator`
+ Ask questions: how many, how many floors, what is the goal, what is out of scope?
- Choose a pattern
>> One lift in a house and forty in a tower are different tasks. Without limits, you design past the question.

@src Awesome Low Level Design | https://github.com/ashishps1/awesome-low-level-design
@src Hello Interview: Low level design in a hurry | https://www.hellointerview.com/learn/low-level-design/in-a-hurry/introduction
@src Head First Design Patterns, 2nd edition | https://www.oreilly.com/library/view/head-first-design/9781492077992/
