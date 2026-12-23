%% Software engineering | Engineering | amber | Writing code with other people, over years: clean code, tests, reviews, planning, and working well with AI.

=== clean-code | Code that others can read | 1 | functions

Code is read far more often than it is written, often by you in six months. Readable code isn't decoration. It is what lets a team stay fast.

## Names

A good name saves a comment.

| Weak | Better |
|---|---|
| `d` | `days_until_due` |
| `data`, `info`, `manager` | what is it really? `invoice`, `PriceList` |
| `check()` | `is_expired()` |
| `list2` | `unpaid_orders` |

The wider the reach of a name, the longer it may be. `i` in a three-line loop is fine. If you can't find a name, the thing probably does two things.

## Flat instead of nested

```py run The same rules, twice
def shipping_nested(order):
    if order:
        if order["items"]:
            if order["country"] == "DE":
                if order["total"] >= 50: return 0
                else: return 5
            else: return 15
        else: return None
    else: return None

FREE_FROM, HOME, ABROAD = 50, 5, 15
def shipping(order):
    if not order or not order["items"]: return None      # the special cases leave first
    if order["country"] != "DE": return ABROAD
    return 0 if order["total"] >= FREE_FROM else HOME

for o in ({"items": [1], "country": "DE", "total": 60}, {"items": [1], "country": "FR", "total": 60}, None):
    assert shipping(o) == shipping_nested(o)
print("same results, half the indentation")
```

**Guard clauses** deal with special cases first. After that, the normal way is a straight line.

## Functions

- One level: either *what* happens (`check`, `charge`, `confirm`) or *how*, not mixed.
- Few parameters. `create(true, false, 3)` is a riddle. Name them, or make two functions.
- Either change something or answer a question. A `get_user` that also writes is a trap.

Length alone is a poor measure. Five functions that only make sense together are harder to read than one of forty lines. John Ousterhout calls good modules **deep**: a small interface with much behind it.

## Comments

Say **why**, not what.

```py
i += 1                       # add one to i               ← useless
time.sleep(0.2)              # the provider allows 5 requests a second  ← valuable
```

Also valuable: which alternatives failed, a link to the bug, units, borders. A wrong comment is worse than none.

## Repetition

**DRY**, "don't repeat yourself", means *knowledge*, not letters. The tax rate belongs in one place. But two functions that look alike by chance and change for different reasons should stay apart. A wrong abstraction costs more than some repetition. Wait for the third case.

And **YAGNI**, "you aren't gonna need it": don't build for a future that you only imagine.

## Leave the small stuff to machines

Formatting (Prettier, Ruff, gofmt) isn't a matter for discussion. Set it up once, automatically. Then reviews are about content.

!!! Clear names, special cases first, comments that say why, and no abstraction before the third case.

?? Two functions calculate discount and tax with the same formula, by coincidence. Do you merge them?
- Yes, never repeat code
+ No: they change for different reasons
- Only if they are long
>> Tomorrow the tax changes and the discount doesn't. Then the shared function gets a switch, and later another.

@src John Ousterhout: A Philosophy of Software Design | https://web.stanford.edu/~ouster/cgi-bin/book.php
@src Google: Code health, testing on the toilet | https://testing.googleblog.com/search/label/Code%20Health
@src Sandi Metz: The wrong abstraction | https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction

=== testing | Testing | 2 | errors-and-debugging, clean-code

Tests aren't there to prove that code is right. They let you change it on Friday afternoon without fear.

## A test has three parts

```py run Arrange, act, assert
import unittest
from datetime import date, timedelta

def fee(due: date, returned: date, per_day=20, most=500) -> int:
    late = max(0, (returned - due).days)
    return min(late * per_day, most)

class LateFee(unittest.TestCase):
    due = date(2026, 3, 1)
    def test_no_fee_on_the_last_day(self): self.assertEqual(fee(self.due, self.due), 0)
    def test_early_return_costs_nothing(self): self.assertEqual(fee(self.due, self.due - timedelta(3)), 0)
    def test_every_day_counts(self): self.assertEqual(fee(self.due, self.due + timedelta(3)), 60)
    def test_never_above_the_maximum(self): self.assertEqual(fee(self.due, self.due + timedelta(900)), 500)

result = unittest.TextTestRunner(stream=open("/dev/null", "w")).run(unittest.defaultTestLoader.loadTestsFromTestCase(LateFee))
print(result.testsRun, "tests,", len(result.failures), "failed")
```

The names read like a specification. Test the **borders**: zero, one, the maximum, empty, the last day.

## Which tests, and how many?

@diagram test-levels | Fast and many, slow and few

| Level | Checks | Finds |
|---|---|---|
| **Unit** | logic, without disk or network | mistakes in calculation |
| **Integration** | code with a real database | wrong SQL, wrong assumptions |
| **Contract** | do the two sides of an API agree? | breaks between teams |
| **End to end** | the whole path | wrong wiring |

Whether you call it a pyramid or a trophy matters little. What matters: quick, reliable, close to real use. Run the **real** database in a container (Testcontainers) instead of faking it. An imitation accepts SQL that the real one refuses.

## Test doubles

- **Stub:** gives fixed answers.
- **Fake:** a simple, working version, such as a mail service that writes into a list.
- **Mock:** checks that it was called in a certain way.

Prefer fakes. Tests with many mocks repeat the code line by line: they break at each change and still find no mistakes. Replace what you don't control: time, chance, other companies' services.

## Make code testable

If something is hard to test, the design is trying to tell you something. The usual fix: separate **calculating** from **doing**. A pure function decides, and a thin shell reads and writes. Pass time in as a parameter instead of asking the clock inside.

## Test-driven development

**Red:** write a test that fails. **Green:** the simplest code that passes. **Refactor:** tidy up. The strength lies in seeing the interface as a user before you build it. It fits clear rules and bug fixes very well, and exploring less so.

For every bug: first a test that shows it. Then it can't come back unnoticed.

## More than examples

**Property-based** tests look for counterexamples themselves:

```py run Let the machine invent cases
import random
def encode(s): 
    out, i = [], 0
    while i < len(s):
        j = i
        while j < len(s) and s[j] == s[i]: j += 1
        out.append((s[i], j - i)); i = j
    return out
def decode(p): return "".join(c * n for c, n in p)

rng = random.Random(1)
for _ in range(5000):
    s = "".join(rng.choice("ab ") for _ in range(rng.randrange(12)))
    assert decode(encode(s)) == s, s
print("5,000 random texts survive the round trip")
```

## Coverage

It shows what is certainly *not* tested. 100% doesn't say that anything is checked. **Mutation testing** is more honest: it builds mistakes into your code and sees whether a test notices.

A **flaky** test, that fails now and then, damages trust in all the others. Repair or delete it the same day.

!!! Test behaviour at its borders, quickly and reliably. Use the real database, fakes instead of mocks, and a test for every bug.

?? A colleague renames a private helper function, and 30 tests fail though everything works. What is wrong?
- The colleague should ask first
+ The tests depend on the inside and not on the behaviour
- There are too few tests
>> Tests should allow exactly this kind of change. Test through the public interface.

@src Software Engineering at Google: Testing chapters (free) | https://abseil.io/resources/swe-book/html/ch11.html
@src Martin Fowler: The practical test pyramid | https://martinfowler.com/articles/practical-test-pyramid.html
@src Hypothesis: Property-based testing | https://hypothesis.readthedocs.io/

=== refactoring | Refactoring and old code | 2 | testing, git-basics

**Refactoring** changes the structure without changing the behaviour. Most of your work will be in code that already exists, so this is your most important craft.

## Small steps

Never "refactor everything for two weeks". Instead: one small change, tests green, commit. And again. Each step can be undone, and you can stop at any time.

Keep the two hats apart: *either* change behaviour *or* structure, never in the same commit. Then the reviewer knows what to look for.

Kent Beck: *first make the change easy (this may be hard), then make the easy change.*

## Smells

| Smell | Medicine |
|---|---|
| Long function | extract, with a good name |
| Same `switch` in many places | polymorphism, or a table |
| Long list of parameters | an object |
| One change touches ten files | bring together what belongs together |
| One file changes for ten reasons | divide |
| `if type == …` everywhere | a union with a complete `match` |
| Comment that explains a block | a function with that name |

```py run From conditions to a table
def price_before(kind, days):
    if kind == "book":
        if days > 14: return (days - 14) * 20
        return 0
    elif kind == "film":
        if days > 3: return (days - 3) * 100
        return 0
    elif kind == "game":
        return days * 150

RULES = {"book": (14, 20), "film": (3, 100), "game": (0, 150)}      # free days, cents a day
def price(kind, days):
    free, rate = RULES[kind]
    return max(0, days - free) * rate

assert all(price(k, d) == price_before(k, d) for k in RULES for d in range(60))
print("identical in", 3 * 60, "cases")
```

Look at the last lines: comparing old and new over many inputs is the quickest safety net.

## Code without tests

Michael Feathers calls that *legacy code*. The way in:

1. **Characterisation test:** write down what it does *now*, right or wrong.
2. Find a **seam**, a place where you can put in something else: a parameter for the clock, a fake for the mail service.
3. Change in small steps.
4. If something odd appears, ask before you repair it. Somebody may depend on it.

**Chesterton's fence:** don't take down a fence until you know why it was put up. `git log -S` and `git blame` often know.

## Replacing something large

Rewriting from zero is tempting and usually goes wrong: for two years no new features, and the old one runs ahead. The better way is the **strangler fig**:

@diagram strangler | The new grows around the old

Put a layer in front. Move one area after another. Run both in parallel and compare the results. At the end, switch off the old.

## Technical debt

Taking a short cut *on purpose* to deliver on Tuesday can be right. It is a loan: you pay interest with each later change. Not every ugly corner is debt, though. Code that nobody touches costs no interest.

So work where the changes are. Which files change most often *and* are complicated? `git log --format= --name-only | sort | uniq -c | sort -rn | head` gives a first answer. Explain it with numbers: "every change here takes three days instead of one", not "it's ugly".

!!! Small steps with green tests, structure and behaviour in separate commits, replace large things piece by piece.

?? You want to add a feature and tidy up the function on the way. How do you commit?
- All together
+ First the tidying on its own, then the feature
- Only the feature, and tidy up never
>> The first commit changes no behaviour and is quickly checked. The second is small, because the ground is prepared.

@src Martin Fowler: Refactoring catalogue | https://refactoring.com/catalog/
@src Michael Feathers: Working Effectively with Legacy Code | https://www.oreilly.com/library/view/working-effectively-with/0131177052/
@src Martin Fowler: Strangler fig application | https://martinfowler.com/bliki/StranglerFigApplication.html

=== code-review | Code review | 1 | git-together

A second pair of eyes finds mistakes. But that is only the smaller half of the benefit. Reviews spread knowledge, and they make the code belong to the team and not to one person.

## As the author

- **Small.** 200 lines get a real review, 2,000 get "looks good". If it's large, divide it.
- **Explain why.** What problem, which solution, what did you try, how did you test it? Pictures for interfaces.
- **Read it yourself first.** You'll find half the comments.
- The machine checks format, types and tests before a person looks.

```text A good description
Limit password resets to 5 per hour and account

Why: support saw 300 reset mails to one customer yesterday (#812).
What: token bucket in Redis, by account and by address.
If Redis is down we let requests through; a missing reset is worse than a flood.
Tested: unit tests, and by hand against staging. Not included: the limit on logins (#815).
```

## As the reviewer

In this order:

1. **Should this exist?** Does it solve the right problem?
2. **Design:** does it fit? Is there a simpler way?
3. **Correctness:** borders, errors, concurrency, [permissions](#authorization).
4. **Tests:** would they fail if the code were wrong?
5. **Readability:** do I understand it without asking?
6. Style: the machine's job.

Answer within a working day, ideally in a few hours. A waiting change costs the author's concentration and piles up conflicts.

Google's standard is worth keeping: approve when the change *clearly improves* the code, even if it isn't perfect. There is no perfect code.

## The tone

| Not | But |
|---|---|
| "Why did you do this?" | "What happens if the list is empty here?" |
| "This is wrong." | "If two requests arrive together, both read 5. Shall we use `UPDATE … WHERE`?" |
| "I would do it differently." | nothing, unless it's *better* |

Speak about the code, not the person. Mark what is optional: `nit:`. Praise what is good, too. If three rounds go back and forth, talk for five minutes.

As an author: your code isn't you. If a reviewer doesn't understand something, others won't either. Then change the *code*, not only the answer in the comment.

## When you don't need it before

Pairs who write together have already reviewed. Some teams merge small, safe changes at once and look at them afterwards. What must hold: every change is seen by someone, and what touches money, permissions or data beforehand.

## Reviewing what AI wrote

AI writes much and writes convincingly. So the review becomes the bottleneck, and it is more important than before. Whoever submits it answers for it, whoever typed it. See [Working with AI](#ai-coding-tools).

!!! Small changes with a reason, answers within a day, first the design, then details. Improve the code, not the person.

?? You receive a change of 1,800 lines. What helps most?
- Read quickly and approve
+ Ask the author to divide it into steps that can be understood one by one
- Refuse without a reason
>> With large changes, reviewers find hardly anything any more. Several small ones go through faster and better.

@src Google: Code review developer guide | https://google.github.io/eng-practices/review/
@src Conventional comments | https://conventionalcomments.org/

=== requirements | From wish to requirement | 1

The most expensive mistake is building the wrong thing well. A few good questions at the start save weeks.

## Ask for the problem

"We need an export to Excel" is a solution. Ask: *What do you do with it?* "Every Monday I check which invoices are open." Perhaps a list on Monday morning is better, and easier.

Ask **why** several times. Watch people at work instead of only asking them. They forget to mention the detours they've got used to.

## Write it down so it can be checked

```text As a story
As a bookkeeper I want to see unpaid invoices older than 30 days,
so that I can remind customers.

Done when:
- the list shows customer, amount, due date, days late, oldest first
- a paid invoice disappears within a minute
- with none, it says "Everything is paid"
- only bookkeepers can open it
```

The last lines are **acceptance criteria**. They make tests, and they prevent the discussion about whether it is finished. Ask especially about: none, very many, wrong input, no permission, twice at once.

## What nobody says aloud

**Non-functional** requirements shape the design more than features do:

| Question | Not | But |
|---|---|---|
| Speed | "fast" | 95% of pages under 300 ms |
| Amount | "many users" | 2,000 at once, 5 million orders |
| Availability | "always" | 99.9%, maintenance at night allowed |
| Data | "safe" | at most 5 minutes lost, back within an hour |
| Law | | keep for ten years, delete on request |

## The smallest useful version

Cut a **vertical slice**: from the button to the database, but only for one case. Not "first all tables, then all APIs, then all pages", or for months there is nothing to try. After the first slice you know if the idea holds.

**MVP** doesn't mean "bad version one". It is the smallest version from which you *learn* something.

## Sometimes: don't build

Could a spreadsheet, a purchased product or a changed rule do the job? Code costs for as long as it lives. The best feature is often the one you leave out.

!!! Understand the problem, write checkable criteria, put numbers on qualities, and deliver a thin slice early.

?? "The page must be fast." What do you do with it?
- Build it as fast as possible
+ Agree on a number, for example 95% of requests under 300 ms with 500 users at once
- Ignore it
>> Only a number can be tested. And it decides whether you need a cache at all.

@src Shape Up, Ryan Singer (free) | https://basecamp.com/shapeup
@src Mountain Goat Software: User stories | https://www.mountaingoatsoftware.com/agile/user-stories
@src Marty Cagan: Inspired | https://www.svpg.com/books/inspired-how-to-create-tech-products-customers-love-2nd-edition/

=== planning | Planning, estimating and agile | 2 | requirements

Software projects are often late, not because people are lazy but because the work reveals itself only while you do it. Good planning accepts this.

## Why it's hard to estimate

You estimate the known. Time is eaten by the unknown: the API behaves differently from its description, somebody is ill, a question remains open. So the actual time has a long tail to the right.

```py run Ten tasks of "about three days"
import random
rng = random.Random(4)
def project(): return sum(rng.triangular(2, 9, 3) for _ in range(10))       # best 2, most likely 3, worst 9
runs = sorted(project() for _ in range(20_000))
print("adding up the likely values: 30 days")
for p in (50, 85, 95): print(f"{p}% of cases are done within {runs[len(runs) * p // 100]:.0f} days")
print(f"done in 30 days or fewer: {sum(r <= 30 for r in runs) / len(runs):.1%}")
```

Add up the *most likely* values and you'll nearly never make it. So:

- Give **ranges** and probabilities: "85% by mid-May".
- Divide until pieces take a day or two. The difficulties become visible while you divide.
- Look at what similar things **really** took.
- An estimate isn't a promise. Say which one you mean.
- Too uncertain? Agree on a **spike**: two days of trying out, then estimate.

If the date is fixed, the scope must be variable. If both are fixed, quality gives way, and you pay for it later.

## Agile in one paragraph

Deliver in small steps, show them to real people, learn, change the plan. The manifesto of 2001 says this in four sentences. Everything else is a tool.

| | Scrum | Kanban |
|---|---|---|
| Rhythm | sprints of one to four weeks | continuous |
| Limit | what fits in a sprint | how many things at once (**WIP limit**) |
| Fits | product teams with a plan | support, operations |

Signs that something has gone wrong: status meetings for the boss, points as a measure of performance, sprints without anything that somebody can use.

## Less at the same time

**Little's law:** *time to finish = things in progress ÷ things finished per week*. With 12 open and 4 finished per week, a new one takes three weeks. With 4 open, one week. Don't start more. Finish.

@chart littles-law | More at once, later finished

## Is it going well?

The **DORA** measures have held up in research:

- How often do you deploy?
- How long from commit to production?
- How often does a deployment cause a failure?
- How quickly is it repaired?

Good teams are better at speed *and* stability. The two help each other, since small changes are less risky. Never compare *people* with such numbers, or everybody will optimise the number.

## Everyday

- A short **retrospective** every two weeks. One improvement that is really carried out beats a list of twenty.
- Bad news early. "We won't make it" on Monday is information. On Friday it's a crisis.
- **Brooks's law:** adding people to a late project makes it later. They need to be shown around, and everyone has more people to talk to.

!!! Give ranges, cut small, do less at once, show early. A plan is a guess that you improve each week.

?? The date is fixed, and it turns out to be too much work. What is the best lever?
- Work nights
- Skip tests
+ Reduce the scope, and deliver the most important part first
>> Nights and missing tests bring mistakes that cost more time than they save.

@src Manifesto for agile software development | https://agilemanifesto.org/
@src DORA: Software delivery performance metrics | https://dora.dev/guides/dora-metrics/
@src Fred Brooks: The Mythical Man-Month | https://www.oreilly.com/library/view/mythical-man-month-the/0201835959/

=== writing-docs | Writing for engineers | 2 | clean-code

The higher you rise, the more you write. A clear page replaces ten meetings and still works when you're asleep or gone.

## Four kinds of documentation

The **Diátaxis** model. Mixing them is the usual reason why documentation doesn't help.

| | Answers | Form |
|---|---|---|
| **Tutorial** | "I'm new, take me along" | one safe path that works |
| **How-to** | "How do I do X?" | steps, no theory |
| **Reference** | "What exactly does this parameter do?" | complete, dry |
| **Explanation** | "Why is it like this?" | background, trade-offs |

A **README** answers in the first ten lines: what is it, for whom, how do I start it?

## The design document

Before a larger change, two to five pages:

```text
Title, author, date, status
1. Problem and goals. And what is NOT a goal
2. Background a newcomer needs
3. The proposal, with a drawing
4. Alternatives, and why not
5. Risks: security, data, operation, cost, how do we get back?
6. Open questions
```

The greatest value is in part 4. Whoever writes down only one solution hasn't thought long enough. Changing a paragraph takes a minute, and changing a finished system takes months.

## Decisions: ADR

An **architecture decision record** is one page per decision, in the repository: *context, decision, consequences*. It is never changed, only replaced by a new one. In two years, somebody will ask "why on earth do we use X?" Here is the answer.

## Writing clearly

- The most important thing first. Many read only the first paragraph.
- Short sentences, common words, one thought per paragraph.
- Active: "the worker deletes the file", not "the file is deleted". By whom?
- Say it concretely: "answers in 40 ms", not "very fast".
- An example is worth more than a definition.
- Remove the first draft's introduction. It was for you, not for the reader.

## Asking well

Say what you want to achieve, what you tried, what you expected and what happened, with the exact message. While writing it down, you'll solve a third of your questions yourself (*rubber duck*). And ask the actual question at once, instead of just "hi, do you have a minute?"

## Keeping it true

Documentation lives next to the code and is changed in the same commit. Test examples automatically. Delete what is outdated: wrong documentation costs more than none.

!!! Know which of the four kinds you're writing. Put decisions and their reasons in the repository. The most important thing goes first.

?? Which section of a design document prevents the most later discussion?
- The title
+ The alternatives, with reasons why they weren't chosen
- The list of files
>> It shows that you looked at them, and it answers "why didn't you simply…" before anyone asks.

@src Diátaxis | https://diataxis.fr/
@src Google: Technical writing courses (free) | https://developers.google.com/tech-writing
@src Malte Ubl: Design docs at Google | https://www.industrialempathy.com/posts/design-docs-at-google/
@src Architecture decision records | https://adr.github.io/

=== ai-coding-tools | Working with AI | 2 | testing, code-review

AI writes code in seconds that you'd need an hour for. It also makes convincing mistakes. Whoever knows the fundamentals gets much out of it. That is one reason to learn them.

## What it's good at, and what not

| Good | Careful |
|---|---|
| Explaining foreign code | security, permissions, money |
| First drafts, routine work, tests | architecture for years to come |
| Changing the same pattern in 80 places | knowledge that isn't written anywhere |
| Finding a bug from an error message | very new or rare libraries |
| Another language that you half know | "is this right?" without a way to check it |

## How agents work

A **coding agent** reads files, runs commands, sees the result and continues, in a loop. It's as good as the *feedback* it gets. If tests, types and a linter say within seconds what is wrong, it corrects itself. If not, it guesses.

So what helps people helps agents as well: quick tests, clear names, small modules, a README that is true.

@diagram agent-loop | Plan, change, check

## A way of working

1. **Understand first.** Let it explain the code and make a plan. Read the plan. Correct it now, not after 900 lines.
2. **Say what you know:** the goal, the limits, an example of the style, how to check it.
3. **Small steps** with a commit after each. Then going back is easy.
4. **Let it prove it.** "Write a failing test first" and "show me the output" are worth more than "make sure it works".
5. **Read everything** before you submit it. You answer for it.
6. If it's going in circles, start again with a better description. Don't argue.

Rules that always hold go into a file in the repository, such as `AGENTS.md` or `CLAUDE.md`: how to build and test, conventions, what must never be touched.

## Typical mistakes

- **Invented** functions, options and packages. Attackers register such names ([supply chain](#supply-chain)).
- Tests that check only what the code does, not what it should do. Or a test that was weakened until it's green.
- Too much: extra layers, unnecessary error handling, changes nobody asked for.
- Old habits: outdated versions of a library.
- Holes in permissions, because the example on the internet had none.

## Safety

An agent that can run commands has *your* rights. Give it only what it needs, a container or a sandbox for risky things, no production keys. Texts from the internet may contain instructions to it. Check company rules about which code may go to which service.

## Staying good

If you let it solve everything, you learn nothing. For learning, turn it round: *you* write, *it* asks and criticises. Explain a solution in your own words before you accept it. If you couldn't have checked it, you're not finished.

!!! Give it a goal, limits and a way to check. Go in small steps, read everything, and keep the judgement for yourself.

?? What improves an agent's results most?
- A longer, politer request
+ Tests and types that it can run itself
- A larger font
>> With quick feedback, it notices its own mistakes and corrects them. Without it, you have to find them all.

@src Anthropic: Claude Code best practices | https://code.claude.com/docs/en/best-practices
@src Simon Willison: Using LLMs to help me write code | https://simonwillison.net/2025/Mar/11/using-llms-for-code/
@src AGENTS.md | https://agents.md/

=== career | Growing as an engineer | 1

Nobody is born senior. What changes over the years is less how much you know than how large, how unclear and how far-reaching the problems are that you can be trusted with.

## Levels

| | You are given | You deliver |
|---|---|---|
| **Junior** | a clear task | code, with help |
| **Mid-level** | a feature | a working solution, alone |
| **Senior** | a problem | the right solution, and others get better through you |
| **Staff** | a direction | clarity and progress over several teams |

From senior on, the work is increasingly done *through others*: designs, reviews, teaching, decisions.

## How to get better

- **Finish things.** A small published project teaches more than ten started ones.
- **Go one level deeper.** Whenever something is magic to you, look behind it once: what does the ORM send? What does the framework do?
- **Read code,** such as that of a library you use every day.
- **Seek feedback** that you can use: "what one thing should I do differently?"
- **Write it down.** Whoever explains it notices the gaps.
- **Depth in one field, breadth in many:** the T shape.

## Open source

Start with the software you use. Improve a sentence in the documentation, reproduce a bug, answer a question. Read `CONTRIBUTING`, ask before large changes, and be patient: most maintainers do this in their free time.

A project without a licence may *not* simply be used. **MIT** and **Apache 2.0** allow nearly everything. **GPL** requires that you pass on your changes under the same terms when you distribute the software. For a company, ask before you decide.

## Finding work

- A CV of one page: what did you *achieve*, with numbers. "Reduced loading time from 4 s to 1 s", not "responsible for performance".
- Two projects that somebody can try, with a good README, beat twenty copied tutorials.
- For [coding interviews](#coding-interviews) and [design interviews](#design-method), practise aloud.
- For questions about your past, prepare five stories in the form *situation, task, action, result*: a conflict, a failure, something hard, something you led, something you learned.
- You're interviewing them too: How do you deploy? What happened at the last outage? What would you change?

## Staying healthy

It's a marathon. Learning has no end, so choose, and leave the rest with a clear conscience. The feeling that everybody else knows more is widespread, even among those you admire. Rest is part of the work: many hard problems are solved on a walk.

!!! Take on bigger and less clear problems, finish what you begin, look one level deeper, and help others grow.

?? What distinguishes a senior engineer most?
- Typing speed
- Knowing many languages
+ Turning an unclear problem into the right, simple solution, together with others
>> Knowledge is the condition. Judgement and effect on others are the difference.

@src Will Larson: Staff Engineer guides | https://staffeng.com/guides/
@src Choose an open source license | https://choosealicense.com/
@src Open Source Guides: How to contribute | https://opensource.guide/how-to-contribute/
@src The Missing Semester of Your CS Education | https://missing.csail.mit.edu/
