%% Start here | | amber | How the course works, and where to begin.

=== welcome | Learn software engineering | 0

<div>
<p class="lead">A free course on software engineering. It starts with your first line of code. It ends with systems that serve millions of people, and with the reasons they are built the way they are.</p>
<div class="actions"><a class="button main" id="continue" href="#how-programs-run">Start with lesson 1</a><a class="button" href="#paths">Choose a path</a><a class="button" href="#map">See every lesson</a></div>
</div>

## Pick a goal

The whole course takes months, and nobody needs all of it. A path is a short list that leads to one goal.

@generate pathcards

## What you will find

@generate parts

## How a lesson works

- **Plain words first.** Each lesson starts with the idea and why it matters. Then come the details.
- **Code that was run.** Every example marked "Output" printed exactly that when this course was built.
- **Things to move.** Step through drawings, and pull the sliders of charts.
- **Trade-offs, not rules.** Engineering is choosing. Lessons say when an idea is a bad fit too.
- **A question or two,** so you notice what did not stick.
- **Sources.** Each lesson links to the course, book, paper or official page to read next.

You need no account, and nothing you do here leaves your browser. Your progress is saved on this device only. You can back it up in Settings.

## Do I need to know how to program?

No. The first module teaches it from zero, with Python. If you already program, skip to the part you need: lessons name the ones they build on under "Read first".

## Which languages does it use?

**Python** for ideas, algorithms and design, because it reads almost like plain English. **JavaScript and TypeScript** for the browser and the frontend. **SQL** for databases. A few lines of C, Go and shell appear where they show something the others hide. The ideas carry over to Java, C#, Kotlin, Rust and the rest.

=== paths | Choose a path | 0

The whole course takes months. You don't need all of it. Pick the goal that is closest to yours and follow the list from top to bottom.

A tick appears next to each lesson you have finished. The lists skip things on purpose: come back for them later.

@generate paths

=== map | Every lesson | 0

All modules in order, with the level of every lesson.

@generate map

=== set-up | Set up your computer | 0

You can read everything without installing anything. To run and change the examples, you need two free programs and an editor.

## What to install

| Tool | What it is for | Where |
|---|---|---|
| Python 3.12 or newer | Most examples | [python.org](https://www.python.org/downloads/) |
| Node.js 24 or newer | JavaScript and TypeScript examples | [nodejs.org](https://nodejs.org/en/download) |
| An editor | Writing code | [Visual Studio Code](https://code.visualstudio.com/), or any you like |
| Git | Saving versions of your work | [git-scm.com](https://git-scm.com/) |

The Python examples use only what comes with Python. There is nothing else to install. The SQL examples run in SQLite, which also comes with Python.

## Check that it works

Open a terminal. On a Mac it is called Terminal, on Windows use PowerShell or, better, [WSL](https://learn.microsoft.com/en-us/windows/wsl/install).

```sh
python3 --version
node --version
git --version
```

Save this as `hello.py` and run it with `python3 hello.py`:

```py run Your first check
name = "world"
print(f"Hello, {name}. 2 + 2 is {2 + 2}.")
```

TypeScript files run directly: save one as `hello.ts` and run `node hello.ts`. Node removes the types and runs the rest.

## Try SQL without installing a server

```sh
python3 -m sqlite3
```

This opens an empty database. Paste any SQL example from the course. Type `.quit` to leave.

For the PostgreSQL parts, the quickest way is a container: `docker run --rm -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:18`. The lesson on [containers](#containers) explains what that does.

## When something goes wrong

- **"command not found".** The program isn't installed, or the terminal was open before you installed it. Open a new one.
- **An error you don't understand.** Read the *last* line first in Python, the *first* line in Node. It says what went wrong. The other lines say where.
- **It works, but the output differs.** Check the version. Then change one thing at a time.

=== how-to-learn | How to use this course | 0

Reading feels like learning, but doing is what sticks. A few habits make a big difference.

## Five habits

1. **Guess before you look.** Cover the output of an example and say what it will print. A wrong guess teaches you more than a right one.
2. **Change one thing.** Copy the code, change it, and run it again. What broke? What didn't?
3. **Explain it.** Write three sentences about the lesson as if for a friend. The place where you get stuck is the place to read again.
4. **Come back.** Look at a topic again after a day, a week and a month. The [practice quiz](#practice) and the [flashcards](#flashcards) are made for this.
5. **Build something.** Choose from the [projects](#projects). One finished project teaches more than ten half-watched courses.

## Don't read it like a novel

The modules are in an order that works, but knowledge is a web, not a line. Read the module you need for the thing you are building. When a word is new, look in the [glossary](#words) or search with the box at the top.

## Go deep in one place

It is better to know one language, one database and one cloud well than five of each a little. The ideas behind them are the same. Once you understand why PostgreSQL keeps old row versions, MySQL and Oracle are quick to learn.

## About AI helpers

An assistant that writes code is now part of the job, and a patient tutor. Ask it to explain a line, to quiz you, or to find your mistake. Two warnings. If it writes everything, you learn little, and you can't judge what you can't do. And it can be wrong with full confidence, so check facts against the sources of the lesson. [Working with AI coding tools](#ai-coding-tools) says more.
