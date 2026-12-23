%% Programming from zero | Foundations | amber | Your first language: values, decisions, loops, functions, data, errors, and how to think in steps.

=== how-programs-run | What a program is | 1

A program is a list of instructions that a computer follows exactly, one after another. The skill of programming is breaking a problem into steps so small that a machine can do them.

## Instructions, in order

The computer never guesses what you mean. It does what the text says, from top to bottom.

```py run A complete program
price = 40
people = 3
total = price * people
print("The tickets cost", total)
```

Read it line by line. `price = 40` stores a number under a name. `total = price * people` works something out and stores the result. `print` shows it. That is most of programming: **store, compute, decide, repeat, show**.

## From text to electricity

A processor understands only numbers that stand for tiny operations: *add these*, *copy that*, *jump there*. People write in a **programming language**, and another program translates.

- A **compiler** translates everything before the program starts. C, Go and Rust work like this.
- An **interpreter** reads and carries out the program as it goes. Python works roughly like this.
- Many languages mix both. Java and JavaScript translate the busiest parts while the program runs. The lesson [How languages run](#how-languages-run) explains it.

@diagram program-runs | What happens when you run a program

## Order matters

```py run The same lines, another order
x = 5
y = x + 1
x = 10
print(x, y)
```

`y` is still 6. The line `y = x + 1` was carried out once, when `x` was 5. It is not a rule that stays true, as in maths. It is an action that happened.

## Errors are normal

Programs fail in three ways:

| Kind | Example | When you notice |
|---|---|---|
| **Syntax error** | a missing bracket | Before it starts |
| **Runtime error** | dividing by zero | While it runs, at that line |
| **Logic error** | adding where you should multiply | Nothing crashes. The answer is wrong |

The third is the dangerous one. Most of the methods in this course, such as tests, types and reviews, exist to catch it.

!!! A program is a list of exact steps. Each line happens once, in order, with the values of that moment.

?? What does this print: `a = 2`, `b = a * 3`, `a = 100`, `print(b)`?
+ 6
- 300
- An error
>> `b` was worked out when `a` was 2. Changing `a` later doesn't go back and change `b`.

@src Python tutorial: An informal introduction | https://docs.python.org/3/tutorial/introduction.html
@src Harvard CS50x: Introduction to Computer Science | https://cs50.harvard.edu/x/
@src MIT 6.100L: Introduction to CS and Programming Using Python | https://ocw.mit.edu/courses/6-100l-introduction-to-cs-and-programming-using-python-fall-2022/

=== values-and-names | Values, types and names | 1 | how-programs-run

Everything a program works with is a value. Every value has a type, and the type decides what you can do with it.

## The basic types

```py run Ask a value what it is
for value in (42, 3.14, "hello", True, None):
    print(repr(value), "is", type(value).__name__)
```

| Type | Holds | Used for |
|---|---|---|
| `int` | whole numbers, of any size in Python | counting, ids, money in cents |
| `float` | numbers with a point, about 15 to 17 digits | measuring |
| `str` | text | names, messages |
| `bool` | `True` or `False` | decisions |
| `None` | "nothing here" | a missing value |

The same sign can mean different things for different types:

```py run Types decide the meaning
print(2 + 3, "2" + "3", "ha" * 3)
print(int("2") + 3, str(2) + "3")
print(7 / 2, 7 // 2, 7 % 2, 2 ** 10)
```

`/` divides, `//` divides and drops the rest, `%` gives the rest, `**` is a power. The rest, called **modulo**, is more useful than it looks: `n % 2 == 0` asks whether `n` is even, and `hour % 24` wraps a clock.

## A name is a label, not a box

A **variable** is a name that points to a value. Two names can point to the same value. That matters as soon as the value can change:

```py run Two names, one list
a = [1, 2, 3]
b = a          # a second name for the same list
c = a.copy()   # a new list
b.append(4)
print(a, b, c)
print(a is b, a is c)
```

Numbers and strings can't change, so sharing them is harmless. Lists and dictionaries can. "I changed it here and it changed over there" is one of the most common surprises for beginners, and for experienced people too.

## Good names

Names are for people. `d` could be anything; `days_until_due` needs no comment. Use nouns for values, verbs for functions (`send_invoice`), and a question for true or false (`is_paid`).

## Computers and decimals

```py run Not a bug
print(0.1 + 0.2)
print(0.1 + 0.2 == 0.3)
print(round(0.1 + 0.2, 2) == 0.3)
```

A `float` is stored in binary, and 0.1 has no exact binary form, just as 1/3 has no exact decimal form. So never compare floats with `==`, and never store money in them. [Numbers in a computer](#numbers-in-memory) shows why.

!!! A value has a type, and the type gives meaning to the operations. A variable is a name for a value, and two names can share one value.

?? After `x = [1]`, `y = x`, `y.append(2)`, what is `x`?
- `[1]`
+ `[1, 2]`
- An error
>> Both names point to the same list. `y = x` copies the label, not the list.

?? Which is the best way to store the price 19.99 in a shop?
- `19.99` as a float
+ `1999`, a whole number of cents
- `"19.99"` as text
>> Whole numbers are exact. Decimal types work too. Floats collect tiny errors that show up in sums.

@src Python docs: Built-in types | https://docs.python.org/3/library/stdtypes.html
@src Python docs: Floating-point arithmetic, issues and limitations | https://docs.python.org/3/tutorial/floatingpoint.html
@src Ned Batchelder: Facts and myths about Python names and values | https://nedbatchelder.com/text/names.html

=== decisions-and-loops | Decisions and loops | 1 | values-and-names

A program gets interesting when it can choose and repeat. Two tools are enough for every program ever written: a condition and a loop.

## Choosing with if

```py run A decision
def ticket(age):
    if age < 6:
        return "free"
    elif age < 18:
        return "half price"
    else:
        return "full price"

for age in (4, 6, 17, 18):
    print(age, ticket(age))
```

The first condition that is true wins, and the rest are skipped. Test the **edges**: 5, 6, 17 and 18, not 10 and 30. Most mistakes sit exactly there: `<` where `<=` was meant. They have a name, **off-by-one errors**.

## Combining conditions

`and` needs both, `or` needs one, `not` turns it around. Python stops as soon as the answer is clear. This is called **short-circuiting**, and it is useful:

```py run The second part is never reached
user = None
if user is not None and user["age"] > 18:
    print("adult")
else:
    print("no user, and no crash")
```

## Repeating

Use `for` when you go through things, and `while` when you wait for something to become true.

```py run Two kinds of loops
for letter in "abc":
    print(letter, end=" ")
print()

for i in range(3):       # 0, 1, 2: three numbers, starting at 0
    print(i, end=" ")
print()

money, years = 1000, 0
while money < 2000:      # how long until it doubles at 7 percent?
    money *= 1.07
    years += 1
print(years, "years")
```

`break` leaves a loop, `continue` jumps to the next round.

## Loops that never end

A `while` loop needs something that moves it towards the end. Forget it, and it runs forever. Before writing one, ask: *what changes in each round, and why must it stop?* That question has a grown-up name, the **termination argument**, and it returns when we prove that algorithms work.

## Loops inside loops

```py run Every pair
colours, sizes = ["red", "blue"], ["S", "M", "L"]
count = 0
for colour in colours:
    for size in sizes:
        count += 1
        print(colour, size, end="; ")
print("\n", count, "combinations")
```

Two lists of 1,000 items make a million rounds. Nested loops are the first thing to look at when a program is slow. The lesson on [Big O](#big-o) turns this into a method.

!!! `if` chooses, `for` goes through things, `while` waits for a condition. Test the edges, and make sure every loop moves towards its end.

?? How many times does `for i in range(2, 6)` run?
- 3
+ 4
- 5
>> It gives 2, 3, 4 and 5. The end is not included, so the count is 6 − 2.

@src Python tutorial: More control flow tools | https://docs.python.org/3/tutorial/controlflow.html
@src Automate the Boring Stuff with Python (free online) | https://automatetheboringstuff.com/

=== functions | Functions | 1 | decisions-and-loops

A function is a named piece of work. You give it something, it gives something back. Functions are how programs stay understandable when they grow.

## Define once, use often

```py run Parameters and results
def with_tax(price, rate=0.2):
    """Return the price including tax, in cents."""
    return round(price * (1 + rate))

print(with_tax(1000))
print(with_tax(1000, rate=0.07))
```

- `price` and `rate` are **parameters**. `rate` has a **default**, so you can leave it out.
- `return` hands the result back and ends the function.
- The text below the first line is a **docstring**. Editors show it.

`print` and `return` are different things. `print` shows text to a person. `return` gives a value to the rest of the program. A function that prints its answer can't be reused.

## Names inside stay inside

```py run Scope
total = 100

def add(n):
    total = n + 1     # a new, local name
    return total

print(add(5), total)
```

The `total` inside is a different name. This is **scope**: each call gets its own small workspace, which disappears when the call ends. It means you can read a function without knowing the whole program.

## The call stack

When a function calls another, the computer remembers where to continue. These notes are stacked: the last one added is the first one removed. When something breaks, the error message prints that stack. That is why it lists several places.

@diagram call-stack | Functions waiting for each other

## Pure functions and side effects

A **pure** function depends only on its inputs and changes nothing else. `with_tax` is pure. A function that saves a file, sends a mail or changes a global value has a **side effect**.

Programs need side effects, or nothing would ever happen. But pure functions are easier to test, to reuse and to trust. A pattern that works in every language: keep the *deciding* pure and push the *doing* to the edge.

## A trap worth knowing

```py run A default that remembers
def add_item(item, basket=[]):       # one list, made once
    basket.append(item)
    return basket

print(add_item("tea"), add_item("milk"))

def add_item_fixed(item, basket=None):
    basket = [] if basket is None else basket
    return basket + [item]

print(add_item_fixed("tea"), add_item_fixed("milk"))
```

Python creates default values once, when the function is defined. Never use a list or dictionary as a default.

## How big should a function be?

Small enough to have an honest name. If the name needs an "and", such as `check_and_save_and_notify`, it is several functions. If you can't name it at all, the piece may be cut in the wrong place.

!!! A function takes inputs and returns a result. Keep most of them pure, give them honest names, and let the names tell the story.

?? What is the difference between `print(x)` and `return x`?
- None, they both output x
+ `print` shows it to a person, `return` gives it to the calling code
- `return` is faster
>> A returned value can be stored, tested and passed on. Printed text is gone once it is on the screen.

@src Python tutorial: Defining functions | https://docs.python.org/3/tutorial/controlflow.html#defining-functions
@src Composing Programs, UC Berkeley CS 61A: Building abstractions with functions | https://www.composingprograms.com/pages/11-getting-started.html

=== collections | Lists, dictionaries and sets | 1 | functions

Real programs handle many values. Choosing the right container is often half of the solution.

## Four containers

| Container | Written | Good for |
|---|---|---|
| **List** | `[3, 1, 2]` | Things in order, which may repeat |
| **Tuple** | `(48.1, 11.5)` | A fixed group that belongs together |
| **Dictionary** | `{"ada": 36}` | Finding a value by its key |
| **Set** | `{1, 2, 3}` | "Is it in there?", and no duplicates |

```py run The daily operations
prices = [30, 10, 20]
prices.append(40)
print(prices[0], prices[-1], prices[1:3], sorted(prices), sum(prices))

ages = {"ada": 36, "alan": 41}
ages["grace"] = 85
print(ages["ada"], ages.get("nobody", "unknown"), list(ages))

print({"a", "b", "a"}, {1, 2, 3} & {2, 3, 4}, {1, 2} | {2, 3}, {1, 2, 3} - {2})
```

Counting starts at 0. `prices[-1]` is the last item, `prices[1:3]` is a **slice** from position 1 up to, not including, 3.

## The dictionary is the workhorse

Counting, grouping, looking up and remembering all become short with a dictionary:

```py run Count and group
words = "the cat and the dog and the bird".split()

counts = {}
for w in words:
    counts[w] = counts.get(w, 0) + 1
print(counts)

by_length = {}
for w in set(words):
    by_length.setdefault(len(w), []).append(w)
print({n: sorted(ws) for n, ws in sorted(by_length.items())})
```

Looking something up in a dictionary takes about the same time whether it holds ten items or ten million. In a list, the computer must look at each item in turn. The lesson on [hash tables](#hash-tables) shows how that is possible.

## Building lists in one line

```py run Comprehensions
orders = [{"id": 1, "cents": 1200, "paid": True}, {"id": 2, "cents": 500, "paid": False}, {"id": 3, "cents": 300, "paid": True}]

print([o["id"] for o in orders if o["paid"]])
print(sum(o["cents"] for o in orders if o["paid"]))
print(sorted(orders, key=lambda o: o["cents"])[0]["id"])
```

Read a comprehension from the middle: *for each order, if it is paid, give its id*. If it doesn't fit on one line comfortably, write a loop.

## Nesting

Lists of dictionaries, dictionaries of lists: this is the shape of nearly all data that travels between programs. JSON, the format of most web services, is exactly that.

!!! Lists keep order, dictionaries find things by key, sets answer "is it there?". When code gets complicated, first ask whether another container would make it simple.

?? You read 2 million user ids and must report which appear more than once. Which container helps most?
- A list, checking `id in list` each time
+ A set of the ids seen so far
- A tuple
>> A set answers "seen before?" in about constant time. With a list, each check walks through everything before it, which would take hours.

@src Python tutorial: Data structures | https://docs.python.org/3/tutorial/datastructures.html
@src Python docs: collections | https://docs.python.org/3/library/collections.html

=== text-and-files | Text, files and JSON | 1 | collections

Programs talk to the world through text and files. A little care here saves you from broken names, lost data and strange signs like Ã©.

## Working with text

```py run Everyday string work
line = "  Ada Lovelace, 1815, London  "
name, year, city = [part.strip() for part in line.split(",")]
print(name.upper(), int(year) + 100, city[:3])
print(" | ".join([name, city]))
print(f"{name:>20}|{3.14159:.2f}|{1234567:,}|{7:03}")
print("love" in name.lower(), name.replace("Ada", "A."))
```

A string can't be changed. Every operation returns a new one. Joining ten thousand pieces with `+` in a loop copies the text again and again; `"".join(pieces)` does it once.

## Text is numbers

A file holds **bytes**, numbers from 0 to 255. An **encoding** says which bytes mean which letters. **UTF-8** can write every script in the world and is the right answer today.

```py run One letter can be several bytes
word = "né 😀"
data = word.encode("utf-8")
print(len(word), "characters,", len(data), "bytes")
print(data)
print(data.decode("utf-8") == word)
print("é".encode("utf-8").decode("latin-1"))   # the wrong encoding
```

The last line is the famous broken é. If you see it, someone read UTF-8 as something else. Always say `encoding="utf-8"` when you open a file.

## Files

```py run Write, then read
from pathlib import Path

path = Path("notes.txt")
path.write_text("milk\nbread\n", encoding="utf-8")

with path.open("a", encoding="utf-8") as f:    # "a" adds to the end
    f.write("tea\n")

with path.open(encoding="utf-8") as f:
    for number, line in enumerate(f, start=1):
        print(number, line.rstrip())
```

`with` closes the file even when something fails in between. Reading line by line works for files larger than memory, because only one line is held at a time.

## JSON

**JSON** is text that describes lists, dictionaries, strings, numbers, booleans and null. Almost every web service speaks it.

```py run There and back
import json

user = {"name": "Ada", "tags": ["maths", "code"], "active": True, "boss": None}
text = json.dumps(user)
print(text)
print(json.loads(text) == user)

try:
    json.loads("{'name': 'Ada'}")
except json.JSONDecodeError as e:
    print("not JSON:", e)
```

JSON needs double quotes, allows no comments, and has no type for dates. People send dates as text in the form `2026-12-23T09:30:00Z` (ISO 8601, in UTC).

## Regular expressions, in one minute

A **regular expression** describes a pattern in text: `\d+` is one or more digits, `[a-z]*` any number of small letters, `^` the start, `$` the end, `( )` a group to keep.

```py run Find the pattern
import re
log = "2026-12-23 ERROR disk full; 2026-12-24 INFO ok; 2026-12-25 ERROR no route"
print(re.findall(r"(\d{4}-\d{2}-\d{2}) ERROR ([^;]+)", log))
```

They are excellent for searching and simple formats. For nested formats such as HTML, JSON or a programming language, use a real parser.

!!! Files hold bytes, and an encoding turns them into text. Use UTF-8 everywhere, `with` for files, and JSON to exchange data.

?? A name shows up as "JosÃ©". What went wrong?
- The file is damaged
+ UTF-8 bytes were read with another encoding
- The font has no é
>> In UTF-8, é is two bytes. An older encoding shows each as its own sign: Ã and ©.

@src Joel Spolsky: The absolute minimum every developer must know about Unicode | https://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/
@src Python docs: Reading and writing files | https://docs.python.org/3/tutorial/inputoutput.html#reading-and-writing-files
@src RFC 8259: The JSON data interchange format | https://www.rfc-editor.org/rfc/rfc8259
@src Python docs: Regular expression how-to | https://docs.python.org/3/howto/regex.html

=== errors-and-debugging | Errors and debugging | 1 | functions

Every programmer spends a large part of the day finding out why something doesn't work. Debugging is a method you can learn, not a talent.

## Read the message

```py run An error, read from the bottom
import traceback

def average(numbers):
    return sum(numbers) / len(numbers)

def report(days):
    return {day: average(values) for day, values in days.items()}

try:
    report({"mon": [3, 5], "tue": []})
except ZeroDivisionError as e:
    lines = traceback.format_exception(e)
    print(lines[-1].strip())
    print([f"{f.name} line {f.lineno}" for f in traceback.extract_tb(e.__traceback__)])
```

The last line says **what**. The list above it says **where**, from the outside in. Here: `average` divided by zero, because Tuesday has no numbers. The message shows where it crashed, not where the mistake is. The mistake may be in the code that allowed an empty list.

## Raising and catching

An **exception** stops the normal flow and travels up through the calls until somebody catches it.

```py run Fail early, with a useful message
def withdraw(balance, amount):
    if amount <= 0:
        raise ValueError(f"amount must be positive, got {amount}")
    if amount > balance:
        raise ValueError(f"cannot withdraw {amount}, only {balance} left")
    return balance - amount

for amount in (30, -5, 500):
    try:
        print("ok, left:", withdraw(100, amount))
    except ValueError as e:
        print("refused:", e)
```

Three rules:

1. **Catch only what you can handle.** `except ValueError`, not a bare `except:`, which hides typos and real faults.
2. **Fail early.** Check inputs where they arrive. A wrong value found ten calls later is ten times harder to trace.
3. **Never swallow an error silently.** `except Exception: pass` is where bugs go to hide.

`finally` runs in every case and is the place for cleaning up. `with` does the same for files, locks and connections.

## The method

1. **Make it happen again.** A bug you can repeat is half solved. Find the smallest input that shows it.
2. **Read what it says.** Slowly, all of it.
3. **Make a guess you can test.** "I think the list is empty here."
4. **Check with one experiment.** Print the value, or stop there with a debugger.
5. **Cut the problem in half.** Is the value right in the middle of the program? Then the fault is in the second half.
6. **Fix the cause, not the sign.** Then write a test so it can't return.

`breakpoint()` stops a Python program at that line and lets you look around: `p name` shows a value, `n` goes to the next line, `s` steps into a call, `c` continues. Editors offer the same with a click.

## Explain it to a duck

Say aloud, line by line, what the code does, to a colleague or a rubber duck. You will often hear the mistake as you say it, because explaining forces you to look at what is *written* instead of what you *meant*.

!!! Reproduce, read, guess, test one thing, halve the search. Debugging is a small science experiment.

?? A function returns wrong totals only on some days. What do you do first?
- Rewrite the function more cleanly
+ Find one input that always gives a wrong total
- Add `try` and `except` around it
>> Without a repeatable case you can't tell whether a change fixed anything. With it, every guess takes seconds to test.

@src Python tutorial: Errors and exceptions | https://docs.python.org/3/tutorial/errors.html
@src MIT Missing Semester: Debugging and profiling | https://missing.csail.mit.edu/2020/debugging-profiling/
@src Julia Evans: What does debugging a program look like? | https://jvns.ca/blog/2019/06/23/a-few-debugging-resources/

=== recursion | Recursion | 1 | functions

A recursive function calls itself on a smaller version of the same problem. It feels strange for a week, and then you see it everywhere: folders in folders, comments under comments, formulas in formulas.

## Two parts

Every recursion has a **base case**, small enough to answer directly, and a **recursive step**, which makes the problem smaller.

```py run Sum a nested list
def total(items):
    result = 0
    for x in items:
        result += total(x) if isinstance(x, list) else x
    return result

print(total([1, [2, 3], [4, [5, [6]]]]))
```

Try this with loops only. You would need to know how deep the nesting goes. Recursion doesn't care.

## The leap of faith

Don't follow every call in your head. Ask two questions:

1. Is the smallest case right?
2. *If* the function works for the smaller parts, does this step combine them correctly?

If both are yes, the whole thing is right. That is a proof by **induction**, the mathematical twin of recursion.

```py run The towers of Hanoi
def hanoi(n, start, goal, spare):
    if n == 0:
        return []
    return hanoi(n - 1, start, spare, goal) + [(n, start, goal)] + hanoi(n - 1, spare, goal, start)

moves = hanoi(3, "A", "C", "B")
print(len(moves), "moves:", " ".join(f"{n}:{a}→{b}" for n, a, b in moves))
print("10 discs need", 2**10 - 1, "moves")
```

To move three discs, move two out of the way, move the big one, and move the two back on top. You never had to think about *how* the two are moved.

## The price

Each call waits on the stack until the inner one is done, and the stack is limited.

```py run Too deep
import sys

def count_down(n):
    return "done" if n == 0 else count_down(n - 1)

print(count_down(500))
try:
    count_down(10**6)
except RecursionError as e:
    print("RecursionError:", e)
print("limit:", sys.getrecursionlimit())
```

Some languages reuse the same place on the stack when the call is the very last thing a function does (a **tail call**). Python, Java and most JavaScript engines don't. For deep problems, use a loop with your own list as the stack.

## Doing the same work twice

```py run Remember the answers
from functools import cache

calls = 0
def slow(n):
    global calls; calls += 1
    return n if n < 2 else slow(n - 1) + slow(n - 2)

@cache
def fast(n):
    return n if n < 2 else fast(n - 1) + fast(n - 2)

print(slow(20), "with", calls, "calls")
print(fast(90), "with", fast.cache_info().misses, "calls")
```

Remembering results is called **memoisation**. It turns an impossible calculation into an instant one, and it is the doorway to [dynamic programming](#dynamic-programming).

!!! Handle the smallest case, make the problem smaller, trust the rest. Use recursion for nested data, and a loop when the depth could be huge.

?? What happens when a recursive function has no base case?
- It returns None
+ It calls itself until the stack is full, then fails
- The compiler refuses it
>> Nothing ever stops the calls. Python raises RecursionError, C programs crash with a stack overflow.

@src Structure and Interpretation of Computer Programs, 1.2 Procedures and the processes they generate | https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/6515/sicp.zip/full-text/book/book-Z-H-11.html
@src Composing Programs: Recursive functions | https://www.composingprograms.com/pages/17-recursive-functions.html

=== modules-and-packages | Modules, packages and projects | 1 | functions

One file is fine for a hundred lines. After that, a program needs rooms: files with a clear purpose, and a way to use other people's code safely.

## A file is a module

```text A small project
shop/
  pyproject.toml     what the project is and what it needs
  src/shop/
    __init__.py
    prices.py        rules about money
    orders.py        uses prices
    cli.py           the command people run
  tests/
    test_prices.py
```

In `orders.py`, `from shop.prices import with_tax` makes that function available. Group files by **what they are about**, not by what they are: `orders`, `prices` and `customers` tell a story. `helpers`, `utils` and `misc` collect dust.

## The standard library

Before you write or install something, look at what comes with the language. Python has dates, CSV, SQLite, HTTP, compression, statistics and more. Fewer dependencies mean fewer things that can break.

## Using other people's code

A **package manager** downloads libraries and the libraries they need: `pip` and `uv` for Python, `npm` for JavaScript, `cargo` for Rust, Maven and Gradle for Java.

Give every project its own set of packages, so that two projects can use different versions of the same library:

```sh A project of its own
uv init shop && cd shop
uv add httpx          # writes it to pyproject.toml, and the exact version to uv.lock
uv run python -c "import httpx; print(httpx.__version__)"
```

There are two files with different jobs. The **manifest** (`pyproject.toml`, `package.json`) says what you accept: "version 2 or newer". The **lockfile** (`uv.lock`, `package-lock.json`) records exactly what was installed, down to a fingerprint of each file. Commit both. The lockfile is why it works on your colleague's machine and on the server too.

## Version numbers

Most packages follow **semantic versioning**, `MAJOR.MINOR.PATCH`:

| Change | Meaning |
|---|---|
| 2.4.1 → 2.4.2 | A bug fix. Should be safe |
| 2.4.1 → 2.5.0 | Something new, nothing taken away |
| 2.4.1 → 3.0.0 | Something you use may have changed |

It is a promise made by people, so tests still matter.

## Before adding a dependency

Every dependency is code you are responsible for and didn't write. Ask: Is it maintained? How many packages does it pull in? Could I write the ten lines I need? Is the licence fine? Is the name spelled right? Attackers publish packages with names one letter off. See [the software supply chain](#supply-chain).

!!! Split code by topic, isolate each project's packages, commit the lockfile, and treat each dependency as a decision.

?? Why commit the lockfile?
- It makes the program faster
+ Everybody, and the server, installs exactly the same versions
- The package manager requires it
>> The manifest allows a range. Without the lockfile, two people who install on different days can get different code.

@src Python Packaging User Guide | https://packaging.python.org/en/latest/
@src Semantic Versioning 2.0.0 | https://semver.org/
@src uv documentation: Working on projects | https://docs.astral.sh/uv/guides/projects/

=== thinking-in-steps | From problem to program | 1 | collections, errors-and-debugging

Beginners often know the syntax and still stare at an empty file. This lesson is about the step before the code.

## A worked example

*Given a list of meetings with start and end times, how many rooms does the office need?*

**1. Say it back, with examples.** Meetings 9–10, 9:30–11 and 10–11. The first two overlap, the third starts as the first ends. So two rooms. Ask about the edge: if one ends at 10 and another starts at 10, can they share? Let's say yes.

**2. Solve it by hand.** Draw the day as a line. Walk along it. When a meeting starts, take a room. When one ends, give it back. The answer is the largest number of rooms in use at one moment.

**3. Write the steps in words.**

```text
make a list of events: +1 at each start, -1 at each end
sort by time, and put ends before starts at the same time
walk through, keep a running count, remember the largest
```

**4. Now write the code.** It is almost a translation.

```py run The program
def rooms_needed(meetings):
    events = [(start, 1) for start, _ in meetings] + [(end, -1) for _, end in meetings]
    in_use = most = 0
    for _, change in sorted(events):      # at the same time, -1 sorts before 1
        in_use += change
        most = max(most, in_use)
    return most

assert rooms_needed([]) == 0
assert rooms_needed([(9, 10)]) == 1
assert rooms_needed([(9, 10), (10, 11)]) == 1
assert rooms_needed([(9, 10), (9.5, 11), (10, 11)]) == 2
assert rooms_needed([(9, 17), (10, 11), (10, 12), (11, 13)]) == 3
print("all checks passed")
```

**5. Try to break it.** Empty list, one item, everything at once, the same time twice. Write these checks *before* you trust the code.

## Useful questions when you are stuck

- Can I solve a smaller version? Two meetings instead of a hundred?
- What would I do with pen and paper?
- What do I need to **remember** as I go through the data? That tells you the variables.
- What do I need to **look up** quickly? That tells you the container.
- Would it be easier if the data were sorted?
- Have I seen a problem with the same shape? This one is "how many intervals overlap", which also answers how many servers or taxis you need.

## Make it work, make it right, make it fast

In that order. First a version that gives correct answers, however clumsy. Then clean names and structure, protected by your checks. Then, only if it is too slow, measure and improve. Many programs never need the third step.

!!! Restate the problem, do it by hand, write the steps in words, then code. Check the edges before you believe it.

?? You have no idea how to start on a problem. What helps most?
- Open the editor and type what comes to mind
+ Solve a tiny example by hand and watch what you do
- Look for a library
>> Your hands already know an algorithm. Slowing down and writing the steps turns it into a program.

@src How to Design Programs, second edition | https://htdp.org/
@src Polya's four steps, How to Solve It (overview) | https://en.wikipedia.org/wiki/How_to_Solve_It
@src Advent of Code: small puzzles to practise on | https://adventofcode.com/
