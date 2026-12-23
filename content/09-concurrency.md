%% Concurrent programs | Computer science | coral | Many things at once without losing your mind: models, patterns, atomics and memory order.

=== concurrency-models | Four ways to do many things | 2 | threads-and-locks, io-models

**Concurrency** is dealing with many things at once. **Parallelism** is doing many things at once. One cook with three pots is concurrent. Three cooks are parallel. Languages offer different ways to say what you want.

## The four models

| Model | Idea | Where |
|---|---|---|
| **Threads and locks** | shared memory, guarded | Java, C++, C#, everywhere |
| **Event loop** | one thread, never blocks | JavaScript, Python's asyncio |
| **Channels (CSP)** | small processes pass values along | Go, Clojure, Kotlin |
| **Actors** | each owns its data and reads its mail | Erlang, Elixir, Akka |

## Channels: share by talking

Go's motto: *don't communicate by sharing memory; share memory by communicating*. A value moves through a channel, and with it the right to use it.

```go Three workers, one channel
func main() {
    jobs, results := make(chan int, 10), make(chan int, 10)
    for w := 0; w < 3; w++ {
        go func() {
            for n := range jobs { results <- n * n }
        }()
    }
    for i := 1; i <= 5; i++ { jobs <- i }
    close(jobs)                       // the workers' loops end
    for i := 0; i < 5; i++ { fmt.Println(<-results) }
}
```

The same shape in Python, with a thread-safe queue as the channel:

```py run Workers and a queue
import queue, threading
jobs, results = queue.Queue(), queue.Queue()

def worker():
    while (n := jobs.get()) is not None: results.put(n * n)

team = [threading.Thread(target=worker) for _ in range(3)]
for t in team: t.start()
for i in range(1, 6): jobs.put(i)
for _ in team: jobs.put(None)              # one goodbye for each worker
for t in team: t.join()
print(sorted(results.queue))
```

## Actors: a mailbox each

An actor has private state and a mailbox. It handles one message at a time, so there is nothing to lock. It can send messages, start other actors, and change its own state.

```py run An account as an actor
import asyncio

class Account:
    def __init__(self): self.money, self.mail = 100, asyncio.Queue()
    async def run(self):
        while (m := await self.mail.get()) is not None:
            kind, amount, reply = m
            if kind == "withdraw" and amount > self.money: reply.set_result("refused"); continue
            self.money += amount if kind == "deposit" else -amount
            reply.set_result(self.money)
    async def ask(self, kind, amount):
        reply = asyncio.get_running_loop().create_future()
        await self.mail.put((kind, amount, reply)); return await reply

async def main():
    a = Account(); task = asyncio.create_task(a.run())
    print(await asyncio.gather(a.ask("withdraw", 80), a.ask("withdraw", 80), a.ask("deposit", 5)))
    await a.mail.put(None); await task
asyncio.run(main())
```

Erlang adds supervision: if an actor crashes, a supervisor starts it again with a clean state. "Let it crash" is easier than handling every strange case. WhatsApp served hundreds of millions of users with a few dozen engineers on this base.

## Choosing

- Much waiting, little computing: event loop, or light threads.
- Computing on several cores: threads or processes, one per core.
- Things with their own state, such as players, devices or documents: actors.
- Steps of a pipeline: channels.
- When in doubt, use what your language does best.

!!! Concurrency is structure, parallelism is speed. Prefer passing data on to sharing it.

?? Why does an actor need no lock for its own data?
- Actors are always on one computer
+ It handles one message at a time, and nobody else can touch the data
- Its data never changes
>> The mailbox puts all requests in a line. The order is decided there and not by a race.

@src Rob Pike: Concurrency is not parallelism | https://go.dev/blog/waza-talk
@src Effective Go: Concurrency | https://go.dev/doc/effective_go#concurrency
@src Erlang: Design principles and supervision | https://www.erlang.org/doc/system/design_principles.html

=== concurrency-patterns | Patterns that keep you safe | 2 | concurrency-models, coordination

Nearly every concurrent program is made of the same few parts. Use these and you will rarely touch a bare lock.

## Thread pool

Starting a thread for every task is wasteful and has no limit. A **pool** has a fixed number of workers and a queue.

```py run A pool, and results as they come
from concurrent.futures import ThreadPoolExecutor, as_completed
import time

def fetch(n): time.sleep(n / 50); return f"page {n}"

with ThreadPoolExecutor(max_workers=3) as pool:
    waiting = [pool.submit(fetch, n) for n in (3, 1, 2)]
    print([f.result() for f in as_completed(waiting)])
```

How large? For computing, as many as cores. For waiting, roughly *cores × (1 + waiting time ÷ computing time)*. Then measure. **Little's law** helps: *things in progress = arrivals per second × time for each*. With 200 requests a second that take 0.1 s each, 20 are in progress at any moment.

## Fan-out, fan-in, with a limit

Start many calls, collect all results. Always with an upper limit, or you attack your own database.

```py run At most two at a time
import asyncio
running = most = 0

async def call(n, gate):
    global running, most
    async with gate:
        running += 1; most = max(most, running)
        await asyncio.sleep(0.01); running -= 1
        return n * 10

async def main():
    gate = asyncio.Semaphore(2)
    print(await asyncio.gather(*(call(n, gate) for n in range(6))), "most at once:", most)
asyncio.run(main())
```

## Structured concurrency

Tasks started in a block must end before the block does. If one fails, the others are cancelled. Nothing keeps running unnoticed in the background.

```py run One fails, the rest are stopped
import asyncio
async def ok(): 
    try: await asyncio.sleep(1)
    except asyncio.CancelledError: print("cancelled in time"); raise
async def broken(): raise ValueError("no route")

async def main():
    try:
        async with asyncio.TaskGroup() as g:
            g.create_task(ok()); await asyncio.sleep(0); g.create_task(broken())
    except* ValueError as e: print("the group failed:", e.exceptions[0])
asyncio.run(main())
```

Kotlin, Swift, Python and newer Java have this. In Go, a `Context` is passed along for the same purpose. Pass a **deadline** too: if the user is gone after 2 seconds, work for them should stop.

## Data that never changes

What can't change can be shared freely. Build a new configuration, then switch a single reference to it. Readers see the old or the new, never a mixture.

## Partition

Split the work so that every piece belongs to one worker: customer 1 to 1000 here, 1001 to 2000 there. Kafka does this with partitions, and [sharding](#sharding) does it with whole databases.

## Once only

If a thousand requests need the same missing value, let one fetch it while the others wait for its result. It is called **single flight**, and it protects against a [cache stampede](#caching).

!!! Pools, limits, groups that end together, unchangeable data and clear ownership replace most locks.

?? 500 requests per second arrive, and each needs 40 ms of a database connection. How many connections are busy on average?
- 500
+ 20
- 12,500
>> Little's law: 500 × 0.04 = 20. Plan for some more, because arrivals come in bursts.

@src Python docs: concurrent.futures | https://docs.python.org/3/library/concurrent.futures.html
@src Nathaniel J. Smith: Notes on structured concurrency | https://vorpus.org/blog/notes-on-structured-concurrency-or-go-statement-considered-harmful/
@src Go blog: Go concurrency patterns, pipelines and cancellation | https://go.dev/blog/pipelines

=== atomics-and-memory | Atomics and memory order | 3 | modern-processors, threads-and-locks

Two threads, two variables, no lock, and the result is "impossible". Processors and compilers change the order of reads and writes. This lesson explains the rules that let you predict what happens.

## A result that shouldn't exist

```text Both start at 0
Thread 1:  x = 1;  a = y
Thread 2:  y = 1;  b = x
```

Try every order in which these four steps can be mixed. In each, at least one of a and b is 1. On a real machine, you will sometimes see **a = 0 and b = 0**. Each core puts its write in a **store buffer** and reads ahead before the write is visible to the others.

```py run All orders, if nothing were moved
from itertools import permutations
steps = {"x=1": 1, "a=y": 1, "y=1": 2, "b=x": 2}
results = set()
for order in permutations(steps):
    if order.index("x=1") < order.index("a=y") and order.index("y=1") < order.index("b=x"):
        m = {"x": 0, "y": 0}
        for s in order:
            left, right = s.split("=")
            m[left] = 1 if right == "1" else m[right]
        results.add((m["a"], m["b"]))
print(sorted(results), "so (0, 0) can't happen, in theory")
```

## Happens-before

A **memory model** is a contract: if you follow the rules, the machine behaves as if steps happened one after another. The central idea is **happens-before**:

- Within one thread, earlier comes before later.
- *Releasing* a lock happens before the next *taking* of the same lock.
- Writing a *volatile* or *atomic* value happens before a read that sees it.
- Starting a thread happens before its first step; its last step happens before `join` returns.

If two threads touch the same data, at least one writes, and nothing orders them, you have a **data race**. In C and C++, then *anything* may happen.

**Locks do two jobs:** they keep others out, and they make your writes visible to the next holder.

## Atomics

An atomic value can be read, written and changed in one step that can't be divided.

```java A counter without a lock
AtomicLong hits = new AtomicLong();
hits.incrementAndGet();

// The pattern behind all of them: read, work out, swap if nobody was faster
long old;
do { old = hits.get(); } while (!hits.compareAndSet(old, Math.max(old, candidate)));
```

This **compare-and-swap** loop is the base of lock-free structures. Somebody always gets ahead, even if a thread is put to sleep in the middle. But under heavy use, all threads try again and again on the same cache line. Java's `LongAdder` therefore keeps several counters and adds them up when asked.

## The ABA problem

You read A. Someone changes it to B and back to A. Your compare-and-swap succeeds, though the world has changed. Fix it with a version number next to the value. The same thing happens with [optimistic locking](#isolation-levels) in databases.

## Advice

1. Use a lock. It is correct, and without competition it costs about 20 ns.
2. If you have measured that it's too slow, use the ready-made concurrent collections.
3. Write lock-free code yourself only with an expert at your side, and tools such as ThreadSanitizer.

"Double-checked locking" was in textbooks for years before people noticed that it was broken without `volatile`.

!!! Without rules, other threads can see your steps in another order. Locks, atomics and joins create the order. Everything else is a data race.

?? Thread A sets `data = 42` and then `ready = true`, both plain variables. Thread B waits for `ready` and reads `data`. Is it safe?
- Yes, A writes data first
+ No, B may see `ready` before it sees `data`
- Only on one core
>> Nothing orders them for B. If `ready` is atomic or volatile, everything before the write to it becomes visible too.

@src Russ Cox: Hardware memory models | https://research.swtch.com/hwmm
@src Java Language Specification: Threads and locks | https://docs.oracle.com/javase/specs/jls/se21/html/jls-17.html
@src Jeff Preshing: Acquire and release semantics | https://preshing.com/20120913/acquire-and-release-semantics/

=== testing-concurrency | Finding concurrency bugs | 3 | concurrency-patterns

A race can hide for years. Tests that pass a thousand times prove little. You need ways to make the bad order happen.

## Control the order

Don't hope for bad luck. Produce it. If the code under test is written as steps, a test can try **every** order:

```py run Check all interleavings
from itertools import permutations

def orders(*threads):
    tags = [i for i, t in enumerate(threads) for _ in range(t)]
    return set(permutations(tags))

def transfer(state, locked):
    def step1(me): me["seen"] = state["n"]
    def step2(me): state["n"] = me["seen"] + 1
    return [lambda me: (step1(me), step2(me))] if locked else [step1, step2]

def try_all(locked):
    bad, all_orders = 0, orders(*(1, 1) if locked else (2, 2))
    for order in all_orders:
        state, mine, at = {"n": 0}, [{}, {}], [0, 0]
        steps = transfer(state, locked)
        for t in order: steps[at[t]](mine[t]); at[t] += 1
        bad += state["n"] != 2
    return f"{bad} of {len(all_orders)} orders lose an update"

print("two steps:", try_all(False)); print("one locked step:", try_all(True))
```

Four of six orders are wrong, and a normal test would probably never see one. Tools do this for real code: **loom** for Rust, **jcstress** for Java, **TLA+** for designs.

## Tools that watch

- **ThreadSanitizer** (C, C++, Go with `go test -race`) reports two unordered accesses *even when the result was right this time*. Turn it on in your tests.
- **Thread dumps** show what each thread waits for. Two that wait for each other: deadlock.
- **Stress:** more threads than cores, random pauses at dangerous places, many repeats.

## Test the design instead

- Keep the part with decisions **pure** and without threads. Test it normally.
- Keep the part with threads tiny, and build it from known pieces.
- Use a clock and a scheduler that the test controls. `sleep(1)` in a test is slow, and still sometimes wrong. Wait for a *condition* instead.

**Deterministic simulation** takes this to the end. FoundationDB runs a whole cluster in one thread, with simulated network, disks and time, all from one random seed. A failure can be repeated exactly. Such systems have gone through the equivalent of centuries of accidents before customers saw them.

## Signs in production

| You see | Suspect |
|---|---|
| Totals that are a little off | a lost update |
| Everything stands still, processor idle | deadlock, or an exhausted pool |
| Processor at 100%, no progress | livelock, or spinning |
| Only fails under load | a race, or a missing limit |
| Slower with more threads | competition for a lock, false sharing |

!!! Make the order something you control. Turn on the race detector, keep threads out of the logic, and never "fix" a race with a sleep.

?? A flaky test passes after someone adds `sleep(0.5)`. What do you say?
- Good, it is fixed
+ The race is still there and only less likely
- Use a longer sleep
>> On a busy machine the pause will be too short. Wait for the event itself, or control the order.

@src Go documentation: Data race detector | https://go.dev/doc/articles/race_detector
@src FoundationDB: Simulation and testing | https://apple.github.io/foundationdb/testing.html
@src Clang: ThreadSanitizer | https://clang.llvm.org/docs/ThreadSanitizer.html
