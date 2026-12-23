%% The developer's tools | Foundations | amber | Terminal, shell scripts, Git from first commit to its insides, editors, builds, and finding out why something is slow.

=== terminal | The terminal | 1

The terminal is a text window where you type a command and read the answer. It looks old. It is still the fastest way to do many things, and the only way on most servers.

## Moving around

Files live in folders, and folders in folders. You are always *in* one of them.

```sh The first ten commands
pwd                     # where am I?
ls -la                  # what is here? -a shows hidden files too
cd projects/shop        # go there. cd .. goes up, cd ~ goes home
mkdir -p src/lib        # make folders
cp a.txt b.txt          # copy
mv b.txt src/           # move, or rename
rm old.txt              # delete. There is no bin to restore it from
cat notes.txt           # show a file
less big.log            # look through a long file. q leaves
man ls                  # the manual. Or: ls --help
```

A **path** that starts with `/` is absolute: it means the same everywhere. `src/lib` is relative to where you are. `.` is here, `..` is one up, `~` is your home.

## The parts of a command

`grep -i --count error app.log` has a program (`grep`), options (`-i`, `--count`) and arguments (`error`, `app.log`). The shell splits at spaces, so a name with a space needs quotes: `cat "my file.txt"`.

## Pipes: the big idea

Each program reads text and writes text. The sign `|` connects the output of one to the input of the next. Small tools become a big one.

```sh The ten most frequent addresses in a log
cut -d' ' -f1 access.log | sort | uniq -c | sort -rn | head -10
```

Take the first column, sort it, count equal neighbours, sort by count, show ten. Nobody had to write a "top addresses" program.

@diagram pipes | Small programs, connected

| Sign | Meaning |
|---|---|
| `a \| b` | the output of a goes into b |
| `a > f` | write the output to file f, replacing it |
| `a >> f` | add to the end of f |
| `a 2> f` | write only the errors to f |
| `a && b` | run b only if a worked |
| `a &` | run a in the background |

## Finding things

```sh
grep -rn "TODO" src/            # in the text of files. rg does the same, faster
find . -name "*.log" -size +10M # by name and size
which python3                   # where does this command live?
history | grep docker           # what did I type last week? Ctrl+R searches as you type
```

## Exit codes and variables

Every program ends with a number: 0 means it worked, anything else means it didn't. `echo $?` shows the last one. Build systems, `&&` and schedulers rely on it.

**Environment variables** are settings that programs inherit: `export API_URL=https://…`. `PATH` is the list of folders where the shell looks for commands. When a command is "not found" though you installed it, `PATH` is the usual reason.

## Careful

- `rm -rf` deletes a folder and everything in it, without asking. Read the line again before you press Enter.
- Don't paste commands from a website that you don't understand, above all when they start with `sudo`, which runs them with full power.

!!! Commands are small programs that read and write text. The pipe connects them. Exit code 0 means success.

?? What does `cat app.log | grep ERROR | wc -l` tell you?
+ How many lines of the log contain ERROR
- The first line with an ERROR
- The size of the log
>> `grep` keeps the matching lines and `wc -l` counts lines.

@src MIT Missing Semester: The shell | https://missing.csail.mit.edu/2020/course-shell/
@src The Art of Command Line | https://github.com/jlevy/the-art-of-command-line
@src explainshell: paste a command, see its parts | https://explainshell.com/

=== shell-scripts | Shell scripts | 1 | terminal

A shell script is a file of commands. It is the right tool for gluing programs together, and the wrong one for anything with real logic.

## A careful script

```sh backup.sh
#!/usr/bin/env bash
set -euo pipefail                       # stop at the first problem

source_dir="${1:?usage: backup.sh FOLDER}"
target="backup-$(date +%Y-%m-%d).tar.gz"

if [[ ! -d "$source_dir" ]]; then
  echo "No such folder: $source_dir" >&2
  exit 1
fi

tar -czf "$target" "$source_dir"
echo "Wrote $target ($(du -h "$target" | cut -f1))"

for old in $(ls -t backup-*.tar.gz | tail -n +8); do
  rm -- "$old"                          # keep the newest seven
done
```

Make it executable with `chmod +x backup.sh` and run `./backup.sh photos`.

The line `set -euo pipefail` matters most. Without it, a script carries on after an error:

| Option | Stops when |
|---|---|
| `-e` | a command fails |
| `-u` | a variable isn't set, so `rm -rf "$FOLDER/"` can't become `rm -rf /` |
| `-o pipefail` | any part of a pipe fails, not only the last |

## Quote your variables

`rm $file` with a file called `my notes.txt` tries to delete `my` and `notes.txt`. `rm "$file"` does what you mean. When in doubt, quote. The tool [ShellCheck](https://www.shellcheck.net/) finds these mistakes for you.

## Common shapes

```sh
name="${NAME:-guest}"                   # a default when NAME isn't set
today=$(date +%F)                       # the output of a command as a value
while read -r line; do echo "> $line"; done < input.txt
trap 'rm -f "$tmp"' EXIT                # clean up, whatever happens
```

## Running things on a schedule

`cron` starts commands at fixed times. Five fields: minute, hour, day of month, month, day of week.

```text crontab -e
0 3 * * *   /home/ada/backup.sh /srv/data >> /var/log/backup.log 2>&1
```

That is every day at three in the morning. Cron jobs run with almost no environment, so use full paths and write the output somewhere. A job that fails silently is worse than no job.

## When to stop

Move to Python or another language when you need lists of things with several fields, arithmetic beyond counting, JSON, tests, or more than about a hundred lines.

!!! Start scripts with `set -euo pipefail`, quote every variable, and change language when the logic grows.

?? A script runs `cd /tmp/build` and then `rm -rf *`. The folder doesn't exist. What happens without `set -e`?
- Nothing, the script stops
+ It deletes everything in the folder you were in
- It creates the folder
>> `cd` fails, the script goes on, and `rm -rf *` runs where you started. `set -e` or `cd /tmp/build && rm -rf *` prevents it.

@src Bash reference manual | https://www.gnu.org/software/bash/manual/bash.html
@src Google Shell Style Guide | https://google.github.io/styleguide/shellguide.html
@src MIT Missing Semester: Shell tools and scripting | https://missing.csail.mit.edu/2020/shell-tools/

=== git-basics | Git: saving your work | 1 | terminal

Git records snapshots of your project. You can go back to any of them, see who changed what and why, and work with others without sending files around.

## Three places

A change moves through three places on your computer:

1. The **working folder**: the files you edit.
2. The **staging area**: what will go into the next snapshot.
3. The **repository**: the history of snapshots, called **commits**.

@diagram git-places | From an edit to your team

```sh The daily loop
git status                     # what did I change?
git diff                       # show me the changes
git add src/prices.py          # this goes into the next commit
git commit -m "Round tax to whole cents"
git log --oneline -5           # the last five commits
```

Staging looks like an extra step. It lets you make two clean commits out of an afternoon in which you did two things. `git add -p` even picks single parts of a file.

## A good commit

- **One idea.** You can undo it without losing something else.
- **A message that says why.** The change itself shows *what*. The first line is short, in the form of an order: "Add", "Fix", "Remove". Explain the reason below, after an empty line.
- **Works by itself.** Every commit should pass the tests, so you can later search for the one that broke something.

```text
Retry the payment call twice before giving up

The provider answers 503 for a second or two during its deploys.
Users saw "payment failed" although a second try worked.
```

## Sharing

A **remote** is a copy on another computer, usually called `origin`.

```sh
git clone https://github.com/you/shop.git   # get a copy
git pull                                     # get what others did
git push                                     # send your commits
```

## Undoing

| I want to | Command |
|---|---|
| throw away edits in a file | `git restore file.py` |
| take a file out of staging | `git restore --staged file.py` |
| correct the last commit, not pushed yet | `git commit --amend` |
| undo a commit that others already have | `git revert abc123` |
| go back one commit and keep the edits | `git reset --soft HEAD~1` |

`git restore file.py` deletes your edits for good, because they were never in a commit. Nearly everything that *was* committed can be found again with `git reflog`. So commit early and often.

## What stays out

A `.gitignore` file lists what Git should not see: installed packages, build results, logs and, above all, **passwords and keys**. A secret that was pushed once must be treated as stolen. Deleting it in the next commit doesn't help, because the history keeps it. Change the secret.

!!! Edit, stage, commit, push. One idea in each commit, and a message that says why.

?? You pushed a commit with an API key, then deleted the key in a second commit. What now?
- Nothing, it is gone
- Make the repository private
+ Cancel the key and create a new one
>> The first commit still holds it, and bots scan public pushes within seconds. Only a new key makes the old one useless.

@src Pro Git, the free book | https://git-scm.com/book/en/v2
@src Git reference | https://git-scm.com/docs
@src Conventional Commits | https://www.conventionalcommits.org/en/v1.0.0/

=== git-together | Git: branches and teamwork | 1 | git-basics

A branch is a separate line of work. It lets you try something without disturbing anyone, and lets the team look at a change before it becomes part of the product.

## Branches are cheap

A branch is only a movable label on a commit. Creating one takes no time and no space.

```sh
git switch -c faster-search     # create and go there
# edit, add, commit …
git switch main                 # back to main: your files change with it
git branch -d faster-search     # remove the label when done
```

## Merge or rebase

While you worked, `main` moved on. There are two ways to bring the lines together.

@diagram merge-rebase | Two ways to join two lines of work

- **Merge** creates a commit with two parents. Nothing is rewritten. The history shows what really happened, with all its loops.
- **Rebase** takes your commits and replays them on top of the new `main`. The history is a straight line. But the replayed commits are *new* commits with new ids.

One rule: **don't rebase commits that others have built on.** On your own branch, rebase as you like. Many teams "squash" a branch into a single commit when it is merged, which makes the question small.

## Conflicts

If two people changed the same lines, Git asks you:

```text A conflict
<<<<<<< HEAD
limit = 50
=======
limit = 100
>>>>>>> faster-search
```

Above the line is what the branch you are on has, below what comes in. Decide what the right code is (maybe neither), delete the marks, run the tests, `git add` the file and continue. A conflict isn't an error. It is two people having two opinions about one line.

Small branches that live a day or two have small conflicts. Branches that live a month have terrible ones.

## The pull request

A **pull request** (GitHub) or merge request (GitLab) says: *please look at this branch, then merge it*. Automatic checks run, somebody reads the change, you talk about it.

A good one is small, says what and why, and says how it was tested. People find real problems in a change of 200 lines and wave through one of 2,000. See [code review](#code-review).

## Two ways a team can work

| | Trunk-based | Long-lived branches (Git flow) |
|---|---|---|
| Branches live | hours to two days | weeks |
| Unfinished work | hidden behind a [feature flag](#deployment-strategies) | waits on its branch |
| Releases | from `main`, any time | from a release branch |
| Fits | web services, most teams | software installed by customers in several versions |

The research behind the book *Accelerate* links trunk-based work with teams that deliver faster and break less.

## Finding the guilty commit

```sh
git blame src/prices.py         # who changed each line last, and in which commit
git log -S "round(" --oneline   # commits that added or removed this text
git bisect start HEAD v1.4      # search between bad and good, by halves
```

`bisect` finds the one commit out of a thousand that broke something in about ten steps, because each test halves what is left.

!!! A branch is a label. Merge keeps history as it was, rebase makes it straight. Keep branches short and changes small.

?? When is `git rebase` a bad idea?
- On a branch only you use
+ On a branch a colleague has already built on
- Before opening a pull request
>> Rebase makes new commits. Your colleague still has the old ones, and the two histories no longer fit together.

@src Pro Git: Branching | https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell
@src Learn Git Branching, an interactive game | https://learngitbranching.js.org/
@src Trunk Based Development | https://trunkbaseddevelopment.com/
@src DORA: Trunk-based development | https://dora.dev/capabilities/trunk-based-development/

=== git-inside | How Git works inside | 2 | git-basics

Git has many confusing commands on top of a very simple idea. Once you see the idea, the commands make sense.

## Content by its fingerprint

Git stores objects, and the name of each is a **hash** of its content: a fingerprint of 40 hexadecimal digits. The same content always gets the same name. We can calculate one ourselves:

```py run What git hash-object does
import hashlib

def blob_id(content: bytes) -> str:
    return hashlib.sha1(b"blob %d\0" % len(content) + content).hexdigest()

print(blob_id(b"hello\n"))
print(blob_id(b"hello!\n"))
```

Run `echo hello | git hash-object --stdin` and you get the first number. One more sign, and the name is completely different.

## Three kinds of objects

| Object | Holds |
|---|---|
| **Blob** | The content of a file, without its name |
| **Tree** | A folder: names, and the ids of blobs and other trees |
| **Commit** | The id of a tree, the ids of the parents, author, date, message |

A commit is a full snapshot, not a list of changes. It stays small because files that didn't change have the same id and are stored once.

A commit's id depends on its content, and its content includes the parent's id. Change something old, and every id after it changes. So nobody can quietly rewrite history. The same structure, a **Merkle tree**, sits in blockchains and in databases that compare copies.

## Branches are files

```sh Look for yourself
cat .git/HEAD                    # ref: refs/heads/main
cat .git/refs/heads/main         # one commit id. That is the whole branch
git cat-file -p HEAD             # the commit as text
git cat-file -p 'HEAD^{tree}'    # the folder it points to
```

A branch is a file with 41 characters. `HEAD` says which branch you are on. Now the commands read differently:

- `commit` writes objects and moves the label of the current branch forward.
- `switch` moves `HEAD` and changes your files to match.
- `reset` moves the current branch's label somewhere else.
- `merge` writes a commit with two parents.
- `rebase` writes *new* commits with the same changes and moves the label.
- "Detached HEAD" means that `HEAD` points to a commit directly, and no label will follow your new commits.

## A tiny Git

```py run Commits as a chain of fingerprints
import hashlib, json

store = {}
def put(obj):
    data = json.dumps(obj, sort_keys=True)
    key = hashlib.sha1(data.encode()).hexdigest()[:7]
    store[key] = obj
    return key

def commit(files, message, parent=None):
    tree = put({name: put(text) for name, text in files.items()})
    return put({"tree": tree, "parent": parent, "message": message})

a = commit({"a.txt": "one", "b.txt": "two"}, "first")
b = commit({"a.txt": "one", "b.txt": "TWO"}, "shout", parent=a)

branches = {"main": b}
at = branches["main"]
while at:
    print(at, store[at]["message"])
    at = store[at]["parent"]
print(len(store), "objects: 2 commits, 2 trees, 3 blobs. a.txt is stored once.")
```

Twenty-five lines, and the core idea is there.

## Nothing is lost quickly

Old commits without a label stay for weeks until `git gc` cleans up. `git reflog` lists where `HEAD` has been. If you lost work after a bad `reset`, find the id there and run `git branch rescue abc123`.

!!! Git is a store of objects named by their content, plus labels that point into it. Commands create objects or move labels.

?? Why does amending a commit change its id?
- Git picks random ids
+ The id is a fingerprint of the content, and the content changed
- The date is always different
>> Tree, parents, author, date and message all go into the hash. It is a new commit, and the old one is still there without a label.

@src Pro Git: Git objects | https://git-scm.com/book/en/v2/Git-Internals-Git-Objects
@src MIT Missing Semester: Version control (Git) | https://missing.csail.mit.edu/2020/version-control/
@src Git from the bottom up | https://jwiegley.github.io/git-from-the-bottom-up/

=== editor-and-automation | Editor, linters and automation | 1 | git-basics

Good tools find mistakes before you do. An hour of setup pays back every day.

## What an editor should do for you

- **Go to definition** and **find all uses**. Reading code is mostly jumping.
- **Rename** safely everywhere.
- **Show errors** while you type.
- **Debug**: stop at a line and look at the values.
- **Search the whole project**, also with patterns.

Behind these sits a **language server**, a program that understands your language and talks to any editor. Learn ten shortcuts of your editor really well: open file, go to symbol, multiple cursors, move a line, rename, toggle the terminal.

## Four kinds of checks

| Tool | Finds | Python | TypeScript |
|---|---|---|---|
| **Formatter** | nothing: it ends arguments about layout | Ruff | Prettier, Biome |
| **Linter** | suspicious patterns, unused code | Ruff | ESLint, Biome |
| **Type checker** | values of the wrong kind | mypy, Pyright | tsc |
| **Tests** | wrong behaviour | pytest | Vitest |

Let the formatter run on save and never discuss spaces again.

```py A linter would warn about two lines here
def find(items, wanted):
    for i, item in enumerate(items):    # i is never used
        if item == wanted:
            return item
    if wanted == None:                  # use "is None"
        return None
```

## Run checks by themselves

**On your computer:** a Git *hook* runs the quick checks before each commit. **On a server:** the same checks run for every pull request, so "it works on my machine" is not the last word. That is [continuous integration](#ci-cd).

Use one command for each task, with the same name in every project, and write it down in the README:

```text Makefile
test:      ; uv run pytest
lint:      ; uv run ruff check . && uv run mypy src
dev:       ; uv run python -m shop --reload
```

## Make it easy to start

A new person should go from `git clone` to a running program within minutes. Measure it with the next person who joins. Write down what they had to ask, then turn it into a script.

!!! Let machines check what machines can check. Save human attention for the questions that need judgement.

?? Your team argues about tabs and line length in reviews. What is the best fix?
- A longer style guide
+ An automatic formatter that runs for everybody
- Leave it to each person
>> A formatter ends the discussion and keeps changes small, because nobody reformats a file by accident.

@src Language Server Protocol | https://microsoft.github.io/language-server-protocol/
@src Ruff documentation | https://docs.astral.sh/ruff/
@src MIT Missing Semester: Editors | https://missing.csail.mit.edu/2020/editors/

=== build-systems | Builds and dependencies | 2 | modules-and-packages

A build turns source files into something that runs. For one file it is one command. For a thousand it is a question: what must be done again, and in which order?

## A graph of steps

Every build is a graph. Each result needs some inputs, and those may be results themselves. A build tool walks the graph and redoes only what is out of date.

```py run A build tool in twenty lines
steps = {                       # result: (what it needs, how to make it)
    "app":     (["main.o", "lib.o"], "link"),
    "main.o":  (["main.c", "lib.h"], "compile"),
    "lib.o":   (["lib.c", "lib.h"], "compile"),
}
changed = {"main.c"}            # what you edited

def build(target, done=None):
    done = {} if done is None else done
    if target in done: return done[target]
    if target not in steps:
        done[target] = target in changed
        return done[target]
    needs, how = steps[target]
    dirty = any([build(n, done) for n in needs])
    print(f"{how:8}{target}" if dirty else f"{'skip':8}{target}")
    done[target] = dirty
    return dirty

build("app")
changed = {"lib.h"}; print("--- after changing lib.h")
build("app")
```

This is the idea of `make`, from 1976. Modern tools such as Bazel, Nx, Turborepo, Gradle and Buck2 add two things: they compare **content** instead of file dates, and they share a **cache**, so what a colleague built this morning you simply download.

## Repeatable builds

The same source should give the same result, today and next year, here and on the server. Things that break this:

- versions that float ("latest"),
- the time or the folder name written into the result,
- a tool installed on one machine only,
- downloading something during the build.

Lockfiles, containers and tools that forbid undeclared inputs solve most of it. If the result is the same byte for byte, anybody can check that a published program really comes from its source.

## When dependencies disagree

Your app needs A and B. A needs `log 1.x`, B needs `log 2.x`. This is the **diamond problem**.

- **npm** installs both versions, each where it is needed. Larger, but it works.
- **Python and Java** normally load one version, so the package manager must find one that suits everybody, or refuse.
- **Go** picks the lowest version that satisfies all.

Finding versions that satisfy every rule is a hard puzzle in general, as hard as any in the class NP. That is why solving dependencies sometimes takes a while.

## One repository or many

A **monorepo** holds many projects in one repository. One change can update a library and everybody who uses it. In return, it needs a build tool that only builds and tests what a change touches. Many **separate repositories** keep teams independent, and make changes across them slow. Both work. What hurts is a monorepo without good tooling, or fifty repositories that must always change together.

!!! A build is a graph. Redo only what changed, name every input, and fix every version.

?? Changing one header file causes 400 files to be compiled again. Why?
- The build tool is broken
+ All 400 depend on it, directly or through others
- Headers are always compiled twice
>> The graph says that their result could differ. Splitting a header that everybody uses is a classic way to speed up a build.

@src GNU Make manual | https://www.gnu.org/software/make/manual/make.html
@src Bazel: Build basics, why a build system? | https://bazel.build/basics/build-systems
@src Reproducible Builds | https://reproducible-builds.org/
@src Russ Cox: Version SAT | https://research.swtch.com/version-sat

=== profiling | Finding out why it is slow | 2 | errors-and-debugging

People are bad at guessing where a program spends its time. A profiler measures it. Always measure first.

## Profile, then change

```py run Where does the time go?
import cProfile, io, pstats

def has_duplicates(items):
    seen = []                        # the mistake: a list
    for x in items:
        if x in seen: return True
        seen.append(x)
    return False

def load(): return [i * 7 for i in range(3000)]
def main(): return has_duplicates(load())

profile = cProfile.Profile()
profile.runcall(main)
stats = pstats.Stats(profile)
slowest = max((v[2], k[2]) for k, v in stats.stats.items())
print("most of the time is spent in:", slowest[1])
```

Now you know what to change: `seen = set()`. Without measuring, you might have "optimised" `load`.

## Kinds of tools

| Question | Tool |
|---|---|
| Which function uses the processor? | A sampling profiler: `py-spy`, `perf`, the Chrome performance panel |
| Who calls it? | A **flame graph** |
| Who uses the memory? | A heap profiler: `tracemalloc`, heap snapshots in the browser |
| Which calls to the system or disk? | `strace`, `dtrace` |
| Which step of a request is slow across services? | [Tracing](#observability) |

In a **flame graph**, each bar is a function and its width is the share of time. Look for wide bars at the top. The height only shows how deep the calls go.

## Is it computing or waiting?

If the processor is busy, look at the code. If it is idle, the program is *waiting*: for the disk, the network, a database, a lock. A faster algorithm doesn't help a program that sends 200 database queries one after another. In web applications, waiting is the usual answer.

## Measure honestly

- Test with **realistic data**. Everything is fast with ten rows.
- Repeat, and look at the spread, not one number.
- Watch the **slow tail**: the 99th percentile, not the average. If a page makes 50 calls, one of them is nearly always in the slowest two percent.
- Change one thing, measure again, and keep the change only if it helped.

## Amdahl's law

If a part takes 20 percent of the time, making it a hundred times faster saves at most 20 percent.

$$\text{speed-up} = \frac{1}{(1-p) + p/s}$$

Here $p$ is the share you improve and $s$ is how much faster it gets. Work on the biggest share first. The same law limits what more processors can bring:

@chart amdahl | How much faster can it get?

!!! Measure, find the widest bar, change it, measure again. First ask whether the program computes or waits.

?? A function takes 5% of the run time. You make it 10 times faster. How much faster is the program?
- About 10 times
- About 50%
+ Less than 5%
>> At most 5 percent can be saved, and here 4.5. The other 95 percent is where the work is.

@src Brendan Gregg: Flame graphs | https://www.brendangregg.com/flamegraphs.html
@src Python docs: The Python profilers | https://docs.python.org/3/library/profile.html
@src Brendan Gregg: The USE method | https://www.brendangregg.com/usemethod.html
