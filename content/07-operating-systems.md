%% Operating systems | Computer science | coral | How one machine runs hundreds of programs at once, keeps them apart, and doesn't lose your files when the power fails.

=== what-an-os-does | What an operating system does | 1 | gates-to-cpu

Your laptop runs hundreds of programs on a handful of cores. None of them knows about the others. The operating system creates this illusion.

## Three jobs

1. **Share** the hardware: who gets the processor, the memory, the disk, and when.
2. **Protect:** one program must not read or damage another.
3. **Simplify:** programs see files, processes and connections, not disk blocks, interrupts and radio waves.

The book *Operating Systems: Three Easy Pieces* names the three themes: **virtualisation** (everyone thinks they have the machine alone), **concurrency** (many things at once) and **persistence** (data that survives).

## Kernel and user mode

The processor has two modes. In **kernel mode**, everything is allowed. In **user mode**, programs may calculate, but not touch hardware or other programs' memory. If they try, the processor stops them and calls the kernel.

## System calls

To do anything in the real world, a program asks the kernel through a **system call**.

@diagram system-call | Reading a file, step by step

```sh Watch a program ask (Linux)
strace -e trace=openat,read,write cat notes.txt
```

You would see `openat("notes.txt")`, `read(3, "milk\n…")`, `write(1, "milk\n…")`. There are only a few hundred such calls, and all software rests on them. A call takes roughly a tenth of a microsecond to a microsecond, much longer than a normal function call. So libraries collect small writes in a **buffer** and send them together.

## File descriptors

Open files, connections, pipes and devices are all represented by a small number. 0 is input, 1 output, 2 errors. This is the Unix idea "everything is a file": the same `read` and `write` work for all.

```py run Small numbers for open things
import os, tempfile
fd, path = tempfile.mkstemp()
print(type(fd).__name__, fd > 2)
os.write(fd, b"hello"); os.lseek(fd, 0, 0)
print(os.read(fd, 100)); os.close(fd)
r, w = os.pipe()                       # not a file at all, same functions
os.write(w, b"through a pipe"); print(os.read(r, 100))
```

"Too many open files" means that a process has used up its numbers. Usually someone forgets to close connections.

## Interrupts

How does the kernel get control back from a program in an endless loop? A timer interrupts the processor every few milliseconds, and the kernel decides who goes next. The keyboard, network and disk also use **interrupts** to say "something happened".

!!! The kernel shares, protects and simplifies. Programs ask it through system calls, which are cheap but not free.

?? Why is writing one byte at a time to a file so slow?
- Disks can only store large files
+ Each write is a system call, which costs far more than copying a byte
- The bytes are checked for errors
>> Entering and leaving the kernel has a price. A buffer turns thousands of calls into one.

@src Operating Systems: Three Easy Pieces (free book) | https://pages.cs.wisc.edu/~remzi/OSTEP/
@src MIT 6.1810: Operating System Engineering | https://pdos.csail.mit.edu/6.1810/
@src Linux man pages: system calls | https://man7.org/linux/man-pages/man2/syscalls.2.html

=== processes | Processes | 1 | what-an-os-does

A process is a running program: its code, its memory, its open files, and the place it has reached. The same program can run many times, as many processes.

## Born from a parent

On Unix, a process is created by copying another one. `fork` makes the copy, `exec` replaces its program with a new one. Your shell does this for each command.

```py run One process becomes two (Mac and Linux)
import os
print("start", flush=True)
pid = os.fork()
if pid == 0:
    print("child: I am new", flush=True)
    os._exit(7)
_, status = os.waitpid(pid, 0)
print("parent: my child ended with", os.waitstatus_to_exitcode(status))
```

`fork` returns twice: 0 in the child, the child's id in the parent. Copying sounds expensive, but the memory is shared until one of them writes to it (**copy on write**).

A child that has ended stays in the table as a **zombie** until its parent asks for the result.

## States

A process is **running**, **ready** (it could run but has no core), or **blocked** (it waits for a disk, the network, a lock). Most processes are blocked nearly all the time. That is why hundreds fit on a few cores.

## Switching

To change from one process to another, the kernel saves the registers and loads those of the next. This **context switch** takes a few microseconds. The hidden cost is larger: the caches are full of the other program's data.

## Talking to each other

Processes don't share memory, so they need help:

| Way | Good for |
|---|---|
| **Pipe** | a stream from one to the next |
| **Socket** | also between machines |
| **Shared memory** | large data, very fast, needs care |
| **Signal** | "stop", "reload" |
| **File** | simple, slow |

## Signals

`Ctrl+C` sends SIGINT. `kill 1234` sends SIGTERM: *please stop*. A well-written server then takes no new requests, finishes the current ones, and leaves. SIGKILL (`kill -9`) can't be caught. Nothing is cleaned up. During a deployment, containers get SIGTERM and some seconds later SIGKILL, so handle the first.

```py run A polite ending
import os, signal
running = True
def stop(number, frame):
    global running; running = False
signal.signal(signal.SIGTERM, stop)
rounds = 0
while running:
    rounds += 1
    if rounds == 3: os.kill(os.getpid(), signal.SIGTERM)   # someone asks us to stop
print("finished the current work after", rounds, "rounds, then left")
```

!!! A process is a program with its own memory and open files. They talk through pipes, sockets and signals, and are blocked most of the time.

?? Your server drops requests at every deployment. What is likely missing?
- More memory
+ Handling SIGTERM: stop accepting, finish what is running, then exit
- A second database
>> Without a handler, the process ends at once, in the middle of its work.

@src OSTEP: Processes and the process API | https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-api.pdf
@src Linux man pages: signal(7) | https://man7.org/linux/man-pages/man7/signal.7.html

=== scheduling | Who runs next? | 2 | processes

More work than cores: somebody must wait. A scheduler decides who, many times a second. The same questions appear in job queues, thread pools and Kubernetes.

## Two goals that fight

- **Turnaround:** finish work soon. Good for computing jobs.
- **Response time:** react quickly. Good for people who type.

```py run Three policies, the same jobs
def simulate(jobs, slice_=None, shortest=False):
    left, clock, first, end = dict(jobs), 0, {}, {}
    queue = sorted(left, key=left.get) if shortest else list(left)
    while queue:
        j = queue.pop(0); first.setdefault(j, clock)
        run = left[j] if slice_ is None else min(slice_, left[j])
        clock += run; left[j] -= run
        if left[j]: queue.append(j)
        else: end[j] = clock
    n = len(jobs)
    return f"finished after {sum(end.values()) / n:5.1f}, first reaction after {sum(first.values()) / n:4.1f}"

jobs = {"A": 100, "B": 10, "C": 10}
print("first come, first served:", simulate(jobs))
print("shortest first:          ", simulate(jobs, shortest=True))
print("round robin, 1 each:     ", simulate(jobs, slice_=1))
```

- **First come, first served:** a long job makes everyone behind it wait. You know it from the supermarket.
- **Shortest first:** the best average, but you must know the lengths, and long jobs may **starve**.
- **Round robin:** everyone gets a short turn. It reacts quickly, and finishes later.

## Learning from behaviour

Real systems don't know how long a job will take. A **multi-level feedback queue** watches: whoever uses its whole turn is probably computing and moves down in priority. Whoever gives up early, waiting for input, stays on top. From time to time everybody moves back to the top, so nobody starves.

Linux gives each process a fair share of time. For many years this was the *Completely Fair Scheduler*. Since version 6.6 it is EEVDF, which also considers how urgently a task needs to run.

## Priority inversion

A low-priority task holds a lock that a high-priority one needs. A medium one keeps the low one from running. So the medium task blocks the high one, though they have nothing to do with each other. In 1997 this kept resetting the Mars Pathfinder on Mars. The fix was to lend the lock holder the priority of whoever waits (**priority inheritance**).

## The queue near full load

What happens to waiting time as a system gets busier? It doesn't grow in a straight line. For random arrivals at one server, the average time in the system is

$$T = \frac{S}{1 - \rho}$$

where $S$ is the time for one job and $\rho$ the share of time the server is busy.

@chart queue | Busy servers make long queues

At 50% load, a job takes twice its service time. At 90% ten times. At 99% a hundred times. This is why nobody plans for servers that are 100% busy, and why a small increase in traffic can suddenly make everything slow.

!!! Every policy favours somebody. Waiting time explodes as load nears 100%, so leave room.

?? A server is 80% busy and answers in 50 ms. Traffic grows until it is 90% busy. What answer time do you expect?
- About 56 ms
+ About 100 ms
- 500 ms
>> The time is S / (1 − load). S is 10 ms here. With 90% load, that gives 100 ms. Ten points more load, twice the time.

@src OSTEP: Scheduling | https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-sched.pdf
@src Linux kernel docs: EEVDF scheduler | https://docs.kernel.org/scheduler/sched-eevdf.html
@src Mike Jones: What really happened on Mars? | https://www.cs.cornell.edu/courses/cs614/1999sp/papers/pathfinder.html

=== virtual-memory | Virtual memory | 2 | memory-hierarchy, processes

Every process believes it has all addresses for itself, starting near zero. None of these addresses is real. The hardware translates each one, and this trick solves several problems at once.

## Pages

Memory is divided into **pages** of 4 KB (16 KB on Apple's chips). Each process has a **page table**: virtual page 5 is in physical frame 912, and so on. The processor looks it up for every access.

@diagram virtual-memory | From a virtual address to a real one

```py run Translate an address
PAGE = 4096
table = {0: 912, 1: 37, 5: 400}          # virtual page → physical frame

def translate(address):
    page, offset = divmod(address, PAGE)
    if page not in table: return f"{address:>6}: page fault, page {page} isn't there"
    return f"{address:>6}: page {page}, offset {offset} → {table[page] * PAGE + offset}"

for a in (10, 5000, 20500, 9000): print(translate(a))
```

## What it gives us

- **Isolation:** a process can't even name another's memory.
- **Sharing:** the same library is in memory once and appears in many processes.
- **More than there is:** pages that nobody uses can be on the disk (**swap**).
- **Laziness:** ask for 10 GB, and get real memory only when you touch it.
- **Files as memory:** `mmap` makes a file look like an array. Pages are loaded when you read them.

## The TLB

Looking up a table for every access would double the work. So the processor remembers recent translations in a small, fast cache: the **TLB**. Programs that jump over a large area miss it often. **Huge pages** (2 MB or 1 GB) help databases and virtual machines, because one entry covers more.

## Page faults

If a page isn't in memory, the processor calls the kernel. That is a **page fault**, and usually nothing bad:

- first use of fresh memory: give a page of zeros,
- on disk: load it, which takes about 100 µs or more,
- not allowed at all: a **segmentation fault**, and the program ends.

## Running out

When memory gets tight, the kernel throws out pages. If it must throw out what will be needed a moment later, the machine does nothing but move pages. That is **thrashing**: the disk is busy, and everything stands still.

Linux promises more memory than it has (**overcommit**), because programs rarely use all they ask for. When the promise breaks, the **OOM killer** ends a process, usually the largest. In containers, the limit is enforced in the same way. If your service disappears with exit code 137 and no message in the log, it was killed for using too much memory.

!!! Virtual addresses give isolation, sharing and lazy loading. The TLB makes it fast. Page faults are normal, thrashing isn't.

?? Two processes both print the address 0x5000 of a variable, with different values. How?
- One of them is wrong
+ Each has its own page table, so the same address leads to different places
- They share the variable
>> Addresses are private to a process. The hardware sends them to different physical frames.

@src OSTEP: Paging and faster translations | https://pages.cs.wisc.edu/~remzi/OSTEP/vm-paging.pdf
@src Julia Evans: What is a page fault? (memory posts) | https://jvns.ca/blog/2014/12/14/fun-with-threads/
@src Linux kernel docs: Memory management concepts | https://docs.kernel.org/admin-guide/mm/concepts.html

=== threads-and-locks | Threads and locks | 2 | processes, stack-and-heap

Threads are several lines of execution inside one process. They share memory. That makes them fast, and it makes them dangerous.

## Shared memory, own stack

Threads of a process share the heap, global values and open files. Each has its own stack and registers. Starting one costs far less than starting a process, and sharing data is just using the same variable.

## The race

```py run Two withdrawals, one account
balance = 100

def withdraw(amount):                     # written as steps, so we can choose the order
    global balance
    seen = balance;  yield                # read
    if seen >= amount: balance = seen - amount   # write what we worked out
    yield

a, b = withdraw(80), withdraw(80)
for step in (a, b, a, b): next(step)      # a reads, b reads, a writes, b writes
print("paid out 160, balance:", balance)
```

Both read 100, both think it is enough, both write 20. This is a **race condition**: the result depends on who is faster. Even `counter += 1` is three steps: read, add, write.

Races are nasty. They appear once in a million runs, never on your laptop, and vanish when you add a print.

@diagram race | How an update gets lost

## Locks

A **mutex** (lock) lets one thread at a time into a **critical section**.

```py run With a lock
import threading
balance, paid, lock = 1000, 0, threading.Lock()

def withdraw(amount):
    global balance, paid
    with lock:                            # check and change belong together
        if balance >= amount:
            balance -= amount; paid += amount

threads = [threading.Thread(target=withdraw, args=(30,)) for _ in range(100)]
for t in threads: t.start()
for t in threads: t.join()
print(balance, paid, balance + paid)
```

The lock must cover the *whole* decision: check **and** change. Protecting each step alone doesn't help.

## How a lock works

The processor has instructions that read and write in one step that can't be divided, such as **compare-and-swap**: *if the value is still 0, set it to 1, and tell me whether it worked*. A **spin lock** tries again and again. It is good for very short waits. A normal mutex tries briefly, then asks the kernel to sleep until the lock is free.

## How much to lock

One big lock is simple, and everybody waits for everybody. Many small locks allow more at once, and more mistakes. Begin with one. Split only when you have *measured* that threads wait for it.

Rules that keep you sane:

- Hold a lock as briefly as possible. **Never** while waiting for the network or a disk.
- Write down which lock protects which data.
- Best of all: don't share. Data that never changes, or that belongs to one thread, needs no lock.

## A word on Python

In the usual build of Python, the **global interpreter lock** lets only one thread run Python code at a time. Threads help while waiting for the network, not for computing. Races between steps are still possible. Since version 3.13 there are builds without this lock.

!!! Threads share memory, so any "read, decide, write" can be interrupted. One lock around the whole decision, held briefly.

?? A map is protected: every `get` and every `put` takes the lock. Is `if not m.get(k): m.put(k, v)` safe with many threads?
- Yes, both calls are locked
+ No, another thread can put the key between the two calls
- Only in Java
>> The lock is free between the calls. The check and the change must be in one locked section, or use an operation such as putIfAbsent.

@src OSTEP: Concurrency and locks | https://pages.cs.wisc.edu/~remzi/OSTEP/threads-locks.pdf
@src Python docs: threading | https://docs.python.org/3/library/threading.html
@src Python docs: Free-threaded CPython | https://docs.python.org/3/howto/free-threading-python.html

=== coordination | Semaphores, conditions and deadlock | 2 | threads-and-locks

Locks keep threads apart. Often they must also wait for each other: until there is work, until there is room, until everybody is ready.

## Condition variables: wait until

A consumer should sleep until something is in the queue, not ask a million times.

```py run A queue with a limit
import threading
from collections import deque

class BoundedQueue:
    def __init__(self, limit):
        self.items, self.limit, self.changed = deque(), limit, threading.Condition()

    def put(self, x):
        with self.changed:
            while len(self.items) == self.limit: self.changed.wait()   # lets go of the lock while asleep
            self.items.append(x); self.changed.notify_all()

    def get(self):
        with self.changed:
            while not self.items: self.changed.wait()
            x = self.items.popleft(); self.changed.notify_all()
            return x

q, got = BoundedQueue(3), []
def produce():
    for i in range(10): q.put(i)
    q.put(None)                          # "no more"
def consume():
    while (x := q.get()) is not None: got.append(x)

p, c = threading.Thread(target=produce), threading.Thread(target=consume)
c.start(); p.start(); p.join(); c.join()
print(got)
```

Always `while`, never `if`: when a thread wakes up, another may have taken the item already. This **producer–consumer** pattern is in every server. Languages have it ready: `queue.Queue`, `BlockingQueue`, Go channels.

## Semaphores: at most n

A **semaphore** is a counter. `acquire` takes one and waits at zero, `release` gives one back. "At most 10 connections to the database at once" is a semaphore with 10.

A **read-write lock** lets many readers in together, or a single writer. It pays only if reading is frequent and takes a while.

## Deadlock

Thread 1 holds A and wants B. Thread 2 holds B and wants A. Both wait forever.

@diagram deadlock | Two threads, two locks

It needs four things at once: exclusive use, holding while waiting, no taking away, and a circle. Break one and it can't happen. The practical way is to break the circle: **always take locks in the same order**.

```py run Same order, no deadlock
import threading
class Account:
    def __init__(self, id, money): self.id, self.money, self.lock = id, money, threading.Lock()

def transfer(a, b, amount):
    first, second = sorted((a, b), key=lambda x: x.id)    # the order doesn't depend on the direction
    with first.lock, second.lock:
        a.money -= amount; b.money += amount

x, y = Account(1, 1000), Account(2, 1000)
ts = [threading.Thread(target=transfer, args=((x, y, 1) if i % 2 else (y, x, 2))) for i in range(200)]
for t in ts: t.start()
for t in ts: t.join()
print(x.money, y.money, x.money + y.money)
```

Other ways: wait only for a limited time, or detect the circle and stop one of them. Databases do the latter. Your transaction gets the error "deadlock detected", and you should simply try again.

**Livelock** is the polite sister: both step aside, again and again, and nobody gets through. Random waiting times solve it. **Starvation** means that one never gets its turn.

!!! Wait in a `while` loop on a condition, limit with a semaphore, and take several locks always in the same order.

?? Why must you check the condition again after waking up?
- To save energy
+ Another thread may have changed it before you got the lock back
- The wait function returns the wrong value
>> Waking up means "something changed", not "it is your turn". The world may be different when you hold the lock again.

@src OSTEP: Common concurrency problems | https://pages.cs.wisc.edu/~remzi/OSTEP/threads-bugs.pdf
@src The Little Book of Semaphores (free) | https://greenteapress.com/wp/semaphores/

=== file-systems | Files and disks | 2 | what-an-os-does

A disk is a long row of numbered blocks. File systems turn it into folders and names, and see to it that a power cut doesn't leave a mess.

## Names, inodes, blocks

On Unix-like systems, a file is an **inode**: size, owner, permissions, times, and the list of blocks. It does not contain its name. A **folder** is a list of names with inode numbers.

```py run Two names, one file
import os, tempfile
os.chdir(tempfile.mkdtemp())
open("a.txt", "w").write("hello")
os.link("a.txt", "b.txt")                       # a second name (hard link)
print(os.stat("a.txt").st_ino == os.stat("b.txt").st_ino, "names:", os.stat("a.txt").st_nlink)
os.remove("a.txt")
print(open("b.txt").read())                     # the content is still there
```

A file goes away when it has no names left *and* nobody has it open. That explains a classic puzzle: you delete a huge log, and the disk stays full. The server still has it open.

## Your write isn't on the disk

`write` copies into the kernel's **page cache** and returns. The disk gets it seconds later. A power cut in between loses it. To be sure, call `fsync` and wait. It is slow, from a tenth of a millisecond to several, so databases do it once for a group of transactions.

```py Replace a file safely
import os
def save(path, data):
    temp = path + ".tmp"
    with open(temp, "wb") as f:
        f.write(data); f.flush(); os.fsync(f.fileno())
    os.replace(temp, path)        # all or nothing
    # for full safety, fsync the folder as well
```

Renaming is **atomic**. A reader sees the old file or the new one, never half of each. Never overwrite an important file in place.

## Crashes in the middle

Adding to a file changes several blocks: the data, the inode, the map of free blocks. If the power fails between them, they don't agree. The answer is a **journal**: first write down what you will do, then do it. After a crash, repeat or drop what is in the journal. ext4, NTFS and XFS do this. Databases use the same idea and call it a [write-ahead log](#wal-and-recovery).

ZFS, Btrfs and APFS take another way, **copy on write**: never overwrite anything, write the new version elsewhere, then switch one pointer. Snapshots come for free.

## Hard disks and SSDs

| | Hard disk | SSD |
|---|---|---|
| One random read | 5 to 10 ms, the head must move | about 0.05 to 0.1 ms |
| Random reads per second | about 100 | hundreds of thousands |
| In a row | 200 MB/s | several GB/s |
| Peculiarity | order matters a lot | can't overwrite; erases large blocks, wears out |

Reading and writing in a row is faster on both. Whole designs rest on it, such as [LSM trees](#btree-and-lsm) and [Kafka's log](#event-streams).

## Several disks: RAID

- **RAID 0:** spread data over disks. Fast, and any failure loses everything.
- **RAID 1:** two copies.
- **RAID 5 and 6:** parity; survives one or two failed disks.

RAID isn't a backup. If you delete a file, all copies delete it.

!!! A name points to an inode, the inode to blocks. Writes wait in memory until `fsync`. To replace a file, write a new one and rename it.

?? A program saves settings by opening the file and writing over it. The computer crashes at that moment. What can happen?
- The old settings are always kept
+ The file can be empty or half written
- The new settings are always saved
>> Opening for writing cuts the file to zero first. Write to a second file, flush it, and rename.

@src OSTEP: Crash consistency, FSCK and journaling | https://pages.cs.wisc.edu/~remzi/OSTEP/file-journaling.pdf
@src Dan Luu: Files are hard | https://danluu.com/file-consistency/
@src LWN: Ensuring data reaches disk | https://lwn.net/Articles/457667/

=== io-models | Waiting for thousands of connections | 3 | threads-and-locks, file-systems

A chat server has 100,000 open connections, and nearly all are silent. How do you wait for all of them at once? The answer shaped nginx, Node.js, Redis and every modern web framework.

## One thread each

The simplest way: a thread for every connection, which calls `read` and sleeps. The code is easy to follow. But each thread has a stack and must be scheduled. Some thousands work, a hundred thousand are a burden.

## Ask the kernel once

Tell the kernel: *here are my connections, wake me when any of them has something*. That is `epoll` on Linux and `kqueue` on a Mac. One thread serves them all in an **event loop**.

```py run An event loop with three connections
import selectors, socket

sel, pairs = selectors.DefaultSelector(), [socket.socketpair() for _ in range(3)]
for i, (server, client) in enumerate(pairs):
    server.setblocking(False)
    sel.register(server, selectors.EVENT_READ, data=f"connection {i}")

pairs[2][1].sendall(b"hi"); pairs[0][1].sendall(b"hello")      # only two of them speak

for key, _ in sorted(sel.select(timeout=1), key=lambda e: e[0].data):
    print(key.data, "says", key.fileobj.recv(100))
print("and connection 1 cost us nothing")
```

@diagram event-loop | One thread, many connections

The one rule: **never block the loop**. A slow calculation or a blocking call stops *all* connections. Give such work to a pool of threads.

## async and await

Handling events by hand scatters one story over many small functions. `async`/`await` lets you write it as one. At each `await`, the function steps aside and the loop does something else.

```py run Three waits at the same time
import asyncio, time

async def fetch(name, seconds):
    await asyncio.sleep(seconds)        # stands for a call over the network
    return name

async def main():
    began = time.perf_counter()
    print(await asyncio.gather(fetch("user", 0.2), fetch("orders", 0.3), fetch("ads", 0.1)))
    print(f"about {time.perf_counter() - began:.1f} s, not 0.6")

asyncio.run(main())
```

## Threads without the weight

**Go** gives every connection a *goroutine* with a tiny stack. The runtime puts many of them on few real threads and uses `epoll` below. You write simple, blocking-looking code. Java has offered the same since version 21, as **virtual threads**.

## The next step: io_uring

With `epoll`, the kernel says "you can read now", and you still have to call. With Linux's `io_uring`, you put requests in a ring shared with the kernel and pick up finished results from another. Many operations need no system call at all, and it works for files too. Because of a history of security holes, some environments switch it off.

| Model | Code | Connections | For |
|---|---|---|---|
| Thread for each | simple | thousands | few connections, heavy work |
| Event loop | callbacks or async | hundreds of thousands | much waiting |
| Goroutines, virtual threads | simple | hundreds of thousands | most servers |

!!! Waiting is cheap if one thread waits for everybody. Never block an event loop.

?? A Node.js server answers in 5 ms. Then someone adds a report that computes for 2 seconds. What happens?
- Only the report is slow
+ All requests wait up to 2 seconds while the report is computed
- Node starts more threads by itself
>> There is one loop. While it computes, nobody else is served. Move the work to a worker thread or a job queue.

@src Dan Kegel: The C10K problem | http://www.kegel.com/c10k.html
@src Python docs: asyncio | https://docs.python.org/3/library/asyncio.html
@src OpenJDK: JEP 444, Virtual threads | https://openjdk.org/jeps/444

=== containers-inside | What a container really is | 3 | processes, file-systems

There is no "container" in the Linux kernel. There are ordinary processes with a restricted view. Three features together make the illusion.

## Namespaces: what you can see

Each kind hides one part of the system:

| Namespace | The process sees |
|---|---|
| pid | only its own processes; it is number 1 |
| net | its own network cards and ports |
| mount | its own file tree |
| user | its own user ids; root inside, nobody outside |
| uts, ipc | its own host name, its own shared memory |

```sh A container by hand (Linux)
sudo unshare --pid --fork --mount-proc --uts --net bash
hostname box; ps aux          # two processes. The rest of the machine is gone
```

## Cgroups: how much you can use

**Control groups** limit and measure: at most 512 MB of memory, at most one and a half cores. Above the memory limit, the process is killed. Above the processor limit, it is *paused* for the rest of each 100 ms period. This **throttling** causes strange slow requests in services that look idle on average.

## A layered file system

An image is a stack of read-only layers. **OverlayFS** shows them as one tree, with a thin writable layer on top. Ten containers from one image share its files on disk and in memory. What a container writes is gone when it is deleted, unless it goes to a **volume**.

@diagram container-parts | A process in a box

## Not a virtual machine

| | Container | Virtual machine |
|---|---|---|
| Kernel | shared with the host | its own |
| Start | tens of milliseconds | seconds, or about 0.1 s for tiny ones |
| Overhead | almost none | memory for a whole system |
| Isolation | a kernel bug can break it | much stronger |

Because all containers share a kernel, running code from strangers needs more. **gVisor** puts a second kernel, written in Go, in between. **Firecracker** starts tiny virtual machines in about an eighth of a second, and AWS Lambda runs on it.

## Process number 1

The first process in a container has special duties. It must pass on signals and clean up zombies. If you start your app through a shell, SIGTERM may never reach it, and every stop takes ten seconds until it is killed. Start the app directly, or use a small init such as `tini`.

How to use them day to day is in [Containers and Docker](#containers).

!!! A container is a process with namespaces, cgroups and a layered file system. It shares the kernel, so it isolates less than a virtual machine.

?? Average processor use is 20%, but some requests are very slow, and the container has a limit of one core. What do you check?
- The hard disk
+ Whether it is being throttled in short bursts
- The number of images
>> Several threads can use up the allowance in the first few milliseconds of a period. Then all of them are paused until the next.

@src Linux man pages: namespaces(7) | https://man7.org/linux/man-pages/man7/namespaces.7.html
@src Linux kernel docs: Control group v2 | https://docs.kernel.org/admin-guide/cgroup-v2.html
@src Firecracker: Lightweight virtualization for serverless applications | https://www.usenix.org/conference/nsdi20/presentation/agache
