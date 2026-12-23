%% Distributed systems | Distributed systems | teal | Many computers that should behave like one, over a network that loses, delays and repeats.

=== why-distributed | Why it's so hard | 2 | tcp, concurrency-models

A distributed system is one in which the failure of a computer you didn't even know existed can make your own unusable. So Leslie Lamport put it. And yet we need them.

## Why at all?

- **Too much** for one machine: data, requests.
- **Failure:** one machine isn't enough for safety.
- **Distance:** users in Tokyo and Paris.
- **Teams:** they want to work independently.

If none of these applies, stay with one machine. It's simpler by an order of magnitude.

## The one great difference

On one computer, something works or it doesn't. Over a network, there's a third answer: **nothing**.

@diagram no-answer | Four stories, one silence

You send a request and hear nothing. Did it get lost? Is the other one dead? Only slow? Did it do the work, and the *answer* was lost? From outside, you can't tell them apart. Everything else in this module follows from this.

## Eight false assumptions

Peter Deutsch and others wrote them down at Sun:

1. The network is reliable.
2. Latency is zero.
3. Bandwidth is infinite.
4. The network is secure.
5. The topology doesn't change.
6. There is one administrator.
7. Transport costs nothing.
8. The network is homogeneous.

## How large is it?

@chart latency-map | What takes how long

| | About |
|---|---|
| Main memory | 100 ns |
| SSD | 0.1 ms |
| Round trip in a data centre | 0.5 ms |
| To another zone | 1 to 2 ms |
| Europe to America and back | 80 to 100 ms |

A function call takes a nanosecond, a network call half a million. **An interface that hides the difference is dangerous.** Whoever makes 100 calls in a loop that "look like functions" waits for 50 ms at best.

## With many parts, something is always broken

```py run Small chances add up
p = 0.001                                         # one machine fails on a given day
for n in (1, 10, 100, 1000, 5000): print(f"{n:>5} machines: something fails today with {1 - (1 - p) ** n:6.1%}")
```

With 5,000 machines, failure is not the exception but Tuesday. The system must carry on with it.

**Partial failure** is the real theme: one part is gone, and the rest must decide what to do without knowing exactly what happened.

## Tools you'll get to know

Timeouts and repeats, unique ids, logical clocks, majorities, consensus, logs. All answer the same question: *how do several computers agree, although messages get lost?*

!!! Over a network, there's yes, no and silence. Silence tells you nothing. Everything here is about living with that.

?? You call a payment service and get a timeout. What do you know?
- The payment failed
- The payment went through
+ Neither: it may have happened or not
>> Hence idempotency keys: you may ask again without paying twice.

@src MIT 6.5840: Distributed systems | https://pdos.csail.mit.edu/6.824/
@src Martin Kleppmann: Distributed systems lectures | https://www.youtube.com/playlist?list=PLeKd45zvjcDFUEv_ohr_HdUFe97RItdiB
@src A Note on Distributed Computing, Waldo and others | https://scholar.harvard.edu/files/waldo/files/waldo-94.pdf

=== time-and-clocks | Time and order | 3 | why-distributed

"Which happened first?" On one computer, a silly question. On two, there may be no answer.

## Clocks lie

Every computer has its own clock, and they drift apart, by seconds per day without correction. **NTP** brings them to within a few milliseconds of each other, and sometimes sets them *back*.

```py run Last write wins, and the later one loses
writes = [("ada's laptop (clock 80 ms fast)", 1000 + 80, "price 10"), ("bo's laptop, really 50 ms later", 1050, "price 12")]
print("kept:", max(writes, key=lambda w: w[1])[2], "| truly last: price 12")
```

*Last write wins* by clock time silently loses data. For **durations**, always use the monotonic clock. The other can jump.

## Happened before

Lamport's insight (1978): for most purposes, you don't need the time, only the **order of cause and effect**. A happened before B (A → B) if

- both are on the same computer and A came first, or
- A is the sending and B the receiving of the same message, or
- there's a chain of such steps.

If neither A → B nor B → A holds, they are **concurrent**: neither can have known of the other.

@diagram happened-before | Three computers, no common clock

## Lamport clocks

A counter. Add one at each event. When a message arrives: *max(own, received) + 1*.

If A → B, then the number of A is smaller. But the reverse doesn't hold: from a smaller number, you can't tell whether it was the cause.

## Vector clocks

One counter *per computer*. With it, you recognise concurrency for certain.

```py run Cause or conflict?
def merge(a, b): return {k: max(a.get(k, 0), b.get(k, 0)) for k in a.keys() | b.keys()}
def tick(v, who): return {**v, who: v.get(who, 0) + 1}
def compare(a, b):
    le = all(a.get(k, 0) <= b.get(k, 0) for k in a.keys() | b.keys())
    ge = all(a.get(k, 0) >= b.get(k, 0) for k in a.keys() | b.keys())
    return "same" if le and ge else "a before b" if le else "b before a" if ge else "concurrent: a conflict"
v1 = tick({}, "phone")
v2 = tick(v1, "laptop")                       # the laptop has seen v1
v3 = tick(v1, "phone")                        # the phone goes on without the laptop
print(compare(v1, v2)); print(compare(v2, v3))
print("after merging:", dict(sorted(tick(merge(v2, v3), "laptop").items())))
```

Dynamo and other systems use this to notice that two versions must be merged.

## Hybrid clocks and TrueTime

- **Hybrid logical clocks** combine clock time with a counter: near real time, and still respecting cause. CockroachDB and MongoDB use them.
- **TrueTime** at Google gives an *interval* instead of a time: "between 12:00:00.001 and .005". With atomic clocks and GPS, it's a few milliseconds wide. Spanner **waits** until the interval is over before it confirms. Then everyone agrees on the order.

## In everyday life

- Let *one* place assign the order: a database, a partition of a log. That's the simplest solution of all.
- Store time with the server's clock, not the client's.
- Don't sort by time if cause matters. "Reply to message 7" is better than "came later".

!!! Clocks differ, so don't rely on them for order. Cause can be followed with counters. If neither knew of the other, it's a conflict, not an order.

?? Two events have Lamport times 5 and 9. Did the first cause the second?
- Yes
+ You can't tell; they might be concurrent
- No
>> Cause gives smaller numbers, but smaller numbers don't prove a cause. For that, you need vector clocks.

@src Lamport: Time, clocks, and the ordering of events | https://lamport.azurewebsites.net/pubs/time-clocks.pdf
@src Spanner: Google's globally-distributed database | https://research.google/pubs/spanner-googles-globally-distributed-database-2/
@src Kulkarni and others: Logical physical clocks | https://cse.buffalo.edu/tech-reports/2014-04.pdf

=== failures-and-detection | Failures and how to notice them | 3 | why-distributed

"Is the other one still alive?" Nobody can say for certain. But you have to decide, and both mistakes cost something.

## Kinds of failure

| | What happens | How bad |
|---|---|---|
| **Crash** | stops and stays gone | easiest |
| **Crash and recovery** | comes back, remembers what is on disk | the usual assumption |
| **Omission** | loses messages | network |
| **Timing** | answers too late | *slow is the worst* |
| **Byzantine** | says wrong things, by mistake or on purpose | [very hard](#byzantine) |

And **partitions:** two groups run, but can't hear each other. Each believes that the other is dead.

**Grey failures** are the nastiest: healthy by its own check, but useless for others. A network card that loses 1% of packets, a disk that sometimes takes two seconds.

## Heartbeats

"I'm alive", every second. No sign for *n* seconds: suspect.

```py run Too impatient or too slow
import random
rng = random.Random(3)
gaps = [1 + max(0, rng.gauss(0, 0.1)) + (rng.uniform(1, 6) if rng.random() < 0.002 else 0) for _ in range(100_000)]
for timeout in (1.5, 3, 5, 10):
    print(f"timeout {timeout:>4} s: {sum(g > timeout for g in gaps):>4} false alarms in a day, a real failure noticed after {timeout} s")
```

Short: many false alarms, each with an expensive failover. Long: long outages. There's no right value, only a trade. **Phi accrual** detectors (Cassandra, Akka) learn the usual gaps and give a *degree* of suspicion instead of yes or no.

## The zombie

A node pauses for 20 seconds: garbage collection, a virtual machine being moved. The others choose a new leader. Then it wakes up, notices nothing and *goes on writing as leader*.

@diagram fencing | The old leader is stopped at the door

The solution isn't a better detector but a **fencing token**: every new leader gets a higher number. Whoever stores data refuses anything with a lower number than the highest seen so far.

```py run Fencing
class Store:
    def __init__(self): self.highest, self.data = 0, []
    def write(self, token, value):
        if token < self.highest: return f"refused: token {token} is old, {self.highest} is current"
        self.highest = token; self.data.append(value); return "ok"
s = Store()
print(s.write(33, "from the old leader")); print(s.write(34, "from the new leader")); print(s.write(33, "from the zombie"))
```

## Impossible, and still possible

**FLP** (1985): in a network without any bounds on delay, no algorithm can *guarantee* agreement if even one node may fail. In practice, we help ourselves with timeouts: algorithms such as [Raft](#raft) are *always correct*, and make progress as soon as the network is calm again.

That's a useful distinction for every design:

- **Safety:** nothing bad ever happens. Must *always* hold.
- **Liveness:** something good happens eventually. May wait.

!!! You can't tell slow from dead. Choose timeouts as a trade, and protect data against sleepers with increasing numbers.

?? A node was silent for 20 seconds and is replaced. Then it wakes up. What protects your data?
- A shorter timeout
+ Fencing tokens that the storage checks
- Asking the node to stop
>> The node doesn't know it has been replaced. The storage must refuse, since that's the only place where it's certain.

@src Fischer, Lynch, Paterson: Impossibility of distributed consensus | https://groups.csail.mit.edu/tds/papers/Lynch/jacm85.pdf
@src Martin Kleppmann: How to do distributed locking | https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
@src Huang and others: Gray failure, the Achilles' heel of cloud-scale systems | https://www.microsoft.com/en-us/research/publication/gray-failure-achilles-heel-cloud-scale-systems/

=== consistency-models | Consistency | 3 | replication, time-and-clocks

With several copies, the question arises: *what may a reader see?* A consistency model is the contract about it. The stricter, the simpler for you and the slower for the system.

## From strict to loose

| Model | Promise | Cost |
|---|---|---|
| **Linearizable** | as if there were one copy; after a write, everyone sees it | talk to others at every operation |
| **Sequential** | everyone sees the same order, perhaps late | |
| **Causal** | an answer never before its question | small; works without a connection |
| **Read your writes** | you see your own changes | small |
| **Eventual** | *some day* all are equal, if nobody writes | almost nothing |

@diagram linearizable | One order on the timeline

## Linearizable, concretely

Every operation seems to happen at *one moment* between its start and its end. Once somebody has seen the new value, nobody may see the old one.

```py run Is this history linearizable?
from itertools import permutations
def linearizable(ops):                                   # (start, end, kind, value), one register, starts at 0
    for order in permutations(ops):
        if any(b[1] < a[0] for i, a in enumerate(order) for b in order[i + 1:]): continue     # respects real time
        value = 0
        for _, _, kind, v in order:
            if kind == "w": value = v
            elif v != value: break
        else: return True
    return False
print(linearizable([(0, 10, "w", 1), (2, 4, "r", 1), (5, 7, "r", 1)]))
print(linearizable([(0, 10, "w", 1), (2, 4, "r", 1), (5, 7, "r", 0)]), "- new, then old again")
```

While the writing is still going on, both answers are allowed. But not first the new and then the old.

## Which do you need?

- **Linearizable:** locks, unique user names, leader election, the last seat.
- **Causal:** comments, chats, documents edited together.
- **Read your writes:** nearly every user interface.
- **Eventual:** likes, view counts, search index, DNS.

The answer differs *per piece of data*, not per system. A shop: stock at checkout strict, on the product page loose.

## Don't mix them up

- The **C in ACID** means: the rules of the schema hold.
- **Isolation** (serializable) is about *transactions over several things*.
- **Consistency** here is about *copies of one thing*.

Serializable *and* linearizable together are called **strict serializable**. Spanner and FoundationDB offer that.

## Trust and check

"Strongly consistent" in advertising says little. Kyle Kingsbury's **Jepsen** tests have found violations in many well-known databases. Read them before you rely on one for your most important data.

!!! Consistency is a promise about what readers see. Decide for each piece of data how strict it must be, and pay only there.

?? You see a comment that answers a question, but not the question itself. Which promise is missing?
- Linearizability is always needed for that
+ Causal consistency
- Durability
>> Cause before effect. For that, you don't need the most expensive model.

@src Jepsen: Consistency models | https://jepsen.io/consistency
@src Herlihy and Wing: Linearizability | https://cs.brown.edu/~mph/HerlihyW90/p463-herlihy.pdf
@src Werner Vogels: Eventually consistent | https://www.allthingsdistributed.com/2008/12/eventually_consistent.html

=== cap | CAP and PACELC | 2 | consistency-models

The most quoted theorem of the field, and the one most often misunderstood. It says less than people think, and that little is important.

## What it says

Two copies, and the line between them is cut. Someone writes on the left, and someone reads on the right. Now you must choose:

- **Consistent (CP):** the right-hand side says "I can't answer right now".
- **Available (AP):** it answers, perhaps with an old value.

A third way doesn't exist as long as the line is cut.

@diagram cap | The line is cut: refuse or guess?

```py run The same partition, two policies
class Copy:
    def __init__(self): self.value = "10 left"
left, right, connected = Copy(), Copy(), False
left.value = "sold out"
def read_cp(): return right.value if connected else "error: can't reach the other side"
def read_ap(): return right.value + ("" if connected else " (may be old)")
print("CP:", read_cp()); print("AP:", read_ap())
```

## Common mistakes

- **"Choose two of three."** You can't choose the *P*. Networks do break. The choice is C or A, *during* a break.
- **"The system is AP."** It can be different for each operation. Checkout: C. Product page: A.
- Without a break, you can have both.
- CAP means *linearizable* and "**every** living node answers". That's stricter than everyday language.

## PACELC: the more useful question

Breaks are rare. What costs every day is the speed of light. Hence Daniel Abadi's extension: *if Partition, A or C; Else, Latency or Consistency.*

| | In a partition | Otherwise |
|---|---|---|
| Cassandra, DynamoDB (default) | available | quick |
| Spanner, CockroachDB, etcd | consistent | consistent |
| MongoDB (default) | rather consistent | rather consistent |

A strict write across the Atlantic takes 80 ms, *always*, not only when there's an accident.

## Deciding for the business

Ask: *what costs more, a wrong answer or none?*

- **Cash machine:** without a connection, it gives out small amounts. An occasional overdraft costs less than angry customers. A bank that chooses A!
- **Unique user name:** C. A duplicate can hardly be repaired.
- **Shopping basket:** A. Amazon's Dynamo merges two versions. A product that turns up again is better than a lost sale.

And how do you repair it afterwards? "Sorry, sold out after all, here is a voucher" is also an answer. Pat Helland calls it *memories, guesses, and apologies*.

!!! When the connection breaks, choose between refusing and possibly wrong. Every day, choose between quick and strict. Per piece of data, not per system.

?? A colleague says: "We take CA, we don't need partition tolerance." What do you say?
- Good choice
+ Networks break whether we want it or not; the only question is what we do then
- Only with a good provider
>> With a single machine you can say so. As soon as there are two, there's a line between them.

@src Gilbert and Lynch: Perspectives on the CAP theorem | https://groups.csail.mit.edu/tds/papers/Gilbert/Brewer2.pdf
@src Martin Kleppmann: Please stop calling databases CP or AP | https://martin.kleppmann.com/2015/05/11/please-stop-calling-databases-cp-or-ap.html
@src Daniel Abadi: Consistency tradeoffs in modern distributed database system design | https://www.cs.umd.edu/~abadi/papers/abadi-pacelc.pdf

=== quorums | Quorums | 3 | consistency-models

Do you have to ask all copies? No. If enough of them answer that two groups must always overlap, a part will do.

## R + W > N

*N* copies. A write waits for *W* confirmations, a read asks *R*. If **R + W > N**, at least one of those asked has the newest value.

@diagram quorum | Two groups that must overlap

```py run Overlap, tested by trying everything
from itertools import combinations
def always_overlaps(n, w, r):
    return all(set(a) & set(b) for a in combinations(range(n), w) for b in combinations(range(n), r))
for n, w, r in [(3, 2, 2), (3, 3, 1), (3, 1, 1), (5, 3, 3), (5, 2, 3)]:
    print(f"N={n} W={w} R={r}: {'overlap' if always_overlaps(n, w, r) else 'may miss it'}, survives {n - max(w, r)} failures")
```

| N = 3 | Good for |
|---|---|
| W=2, R=2 | balance; one may fail |
| W=3, R=1 | quick reading, but writing stops at any failure |
| W=1, R=1 | fastest, but old values are possible |

@chart quorum | Copies, answers, safety

## Majorities

With *W = R = majority*, 3 nodes survive one failure, 5 survive two. **4 are no better than 3:** the majority of 4 is 3, so also only one failure. Hence always odd numbers.

A majority also prevents **split brain**. After a break, at most *one* side can have more than half.

## Which value is right?

Answers differ, so each value carries a version. The reader takes the newest, and usually sends it back to those that lag (**read repair**). In addition, copies compare themselves in the background, with [Merkle trees](#modular-and-information), so that only differences are transferred.

## R + W > N is not linearizable

A write reaches one of three and then fails. A reader who happens to ask that one sees the new value. The next one, asking the other two, sees the old. First new, then old again. For real strictness, you need more, for example that the reader writes the value back to a majority first, or [consensus](#raft).

## Hinted handoff and sloppy quorums

If a responsible node is down, a neighbour takes the write and hands it on later. More available, but then the overlap is no longer certain. Dynamo chose this for the shopping basket.

## The slowest of the fast

With W=2 of 3, you wait only for the *second* fastest. A single slow machine no longer disturbs. Quorums don't only make things safer, they also smooth out the slow tail.

!!! R + W > N makes readers and writers meet. Odd numbers, majorities against split brain, and versions to know what's newest.

?? You have three nodes and add a fourth. How many failures does a majority system survive now?
- Two
+ One, as before
- Three
>> The majority of four is three. So only one may be missing. Only five give you two.

@src Dynamo: Amazon's highly available key-value store | https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
@src Cassandra documentation: Dynamo | https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html

=== raft | Consensus: Raft | 3 | quorums, failures-and-detection

Five computers should keep the same list in the same order, even if two of them die at any moment. That's **consensus**. With it you can build everything else: locks, leader election, strictly consistent databases.

## The idea

Choose a leader. It decides on the order and sends it to the others. If it dies, choose a new one, and make sure that nothing already confirmed gets lost.

**Paxos** (1989) solved it first and is notoriously hard to understand. **Raft** (2014) was designed to be understandable. etcd, Consul, CockroachDB and Kafka's own version KRaft use it.

## 1. Choosing a leader

@diagram raft-election | A term, a vote, a majority

- Time is divided into **terms**, numbered 1, 2, 3…
- Whoever hears nothing from a leader for a *random* 150 to 300 ms becomes a **candidate**: term + 1, votes for itself, asks the others.
- Everybody has **one vote per term**. Majority: leader. Hence at most one per term.
- The random time prevents all from standing at once and nobody winning.

```py run Elections with random waiting times
import random
def election(n, rng, low=150, high=300, message=15):
    rounds = 0
    while True:
        rounds += 1
        t = sorted(rng.uniform(low, high) for _ in range(n))
        if sum(x < t[0] + message for x in t) <= n // 2: return rounds      # the rest hears the first in time
rng = random.Random(1)
for low, high in ((150, 151), (150, 300)):
    r = [election(5, rng, low, high) if high - low > 5 else None for _ in range(5000)]
    print(f"{low} to {high} ms:", "all stand at the same moment, again and again" if None in r else f"{sum(x == 1 for x in r) / len(r):.1%} decided in the first round")
```

## 2. Copying the log

1. A client sends "x = 5" to the leader.
2. The leader appends it to its log and sends it to all.
3. When a **majority** has it, it is **committed**. The leader carries it out and answers.
4. The others learn it with the next message and carry it out too.

@diagram raft-log | Appended, copied, committed

With each entry, the leader also sends *what comes before*. If it doesn't match at the follower, they go back until it does, and the follower overwrites the rest. So the logs become equal.

## 3. Why nothing is lost

A vote is given only to a candidate whose log is **at least as up to date** as one's own. A committed entry is on a majority. An election needs a majority. Both overlap, so every new leader has the entry.

```py run The new leader has everything that was confirmed
from itertools import combinations
logs = {"A": [1, 1, 2], "B": [1, 1, 2], "C": [1, 1, 2], "D": [1, 1], "E": [1]}      # the term of each entry; the third is on 3 of 5
newer = lambda a, b: (logs[a][-1], len(logs[a])) >= (logs[b][-1], len(logs[b]))
can_win = {c for c in logs if any(all(newer(c, v) for v in voters) for voters in combinations(logs, 3) if c in voters)}
print("can become leader:", sorted(can_win))
```

D and E lack the confirmed entry, and can never win.

## What it costs

- Every write: a round trip to a majority and an `fsync`. Within a zone about a millisecond, across continents 100.
- The leader does all the work. So large systems divide data into many **groups**, each with its own Raft (*multi-raft*).
- More nodes make it *slower*, not faster. Three or five.
- Even for strict **reading**, the leader must make sure it's still the leader: ask a majority or hold a [lease](#leases-and-locks).

Don't write it yourself, except to learn. Use etcd, ZooKeeper or a database that has it inside.

!!! One leader per term, one vote each, a majority confirms. Majorities overlap, therefore nothing confirmed is ever lost.

?? Five nodes, two fail. Can the system still write?
+ Yes, three are a majority
- No, all must confirm
- Only read
>> With a third failure, writing stops. The system prefers standing still to being wrong: it chooses C.

@src Raft: website with visualisation | https://raft.github.io/
@src Ongaro and Ousterhout: In search of an understandable consensus algorithm | https://raft.github.io/raft.pdf
@src Lamport: Paxos made simple | https://lamport.azurewebsites.net/pubs/paxos-simple.pdf

=== leases-and-locks | Locks, leases and leaders | 3 | raft, coordination

"Only one of our twenty servers should send the monthly bills." It sounds like a simple lock. Across machines, locks are treacherous.

## Why it's harder

On one computer, the system frees the lock when a program dies. In a network, nobody knows whether the owner is dead or slow. So a lock needs an **expiry**: a **lease**, "yours for 30 seconds, extend it if you need more".

And then this:

@diagram lease | It ran out while you were asleep

1. A gets the lease for 30 s.
2. A stands still for 40 s (garbage collection, slow disk).
3. The lease runs out, and B gets it.
4. A wakes up and *believes it still has the lock*. Both write.

No checking by A helps, because the pause can come between the check and the write.

## Fencing

The lock service hands out an increasing number. The **target** refuses lower ones, as in [Failures](#failures-and-detection). Only this makes it safe. A lock without fencing is an *optimisation*: "usually only one".

So ask first: *what happens if two do it?*

- **Wasted work** (two warm up the same cache): a simple Redis lock is fine.
- **Wrong data** (two charge money): fencing, or better, no lock but [idempotency](#idempotency) or a unique index.

## With tools

```sql PostgreSQL: a table is enough
INSERT INTO leases (name, owner, until, token) VALUES ('billing', $1, now() + interval '30 s', 1)
ON CONFLICT (name) DO UPDATE
  SET owner = $1, until = now() + interval '30 s', token = leases.token + 1
  WHERE leases.until < now()
RETURNING token;                      -- no row: someone else has it
```

It uses the *database's* clock, not that of the callers.

- **Redis:** `SET lock:x <random> NX PX 30000`. Delete only if the value is still your own, in a Lua script.
- **etcd, ZooKeeper, Consul:** based on consensus, with an increasing number built in and a message when it becomes free.

## Leader election

The same with a longer view: whoever has the lease is the leader and extends it regularly. When it can't extend, it must **stop at once**, *before* the time is up for the others. Allow a margin for drifting clocks.

```py run Stop earlier than the others start
lease, renew_every, margin = 30, 10, 5
def leader_may_work(last_renewal, now): return now - last_renewal < lease - margin
def others_may_start(last_renewal, now): return now - last_renewal >= lease
print([(t, leader_may_work(0, t), others_may_start(0, t)) for t in (10, 24, 26, 30)])
```

Between 25 and 30 seconds, nobody works. This gap is the price of safety.

## Can you do without?

Often you don't need a lock:

- **Divide the work:** each worker takes different jobs (`SKIP LOCKED`), or partitions with one reader each.
- **Compare and set:** write only if the version is still the same.
- **Unique index:** "one bill per customer and month". Two try, one wins, and nothing can go wrong.

!!! A lock across machines is a loan with an expiry date. If mistakes hurt, the target must check a number. Better still, no lock.

?? Twenty servers should create at most one bill per customer and month. What's the most robust?
- A Redis lock
+ `UNIQUE (customer, month)` in the database
- Only one server creates bills
>> The rule sits where the data lies. Pauses, repeats and restarts can't break it.

@src Martin Kleppmann: How to do distributed locking | https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
@src Google: The Chubby lock service | https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/
@src AWS Builders' Library: Leader election in distributed systems | https://aws.amazon.com/builders-library/leader-election-in-distributed-systems/

=== consistent-hashing | Consistent hashing | 2 | hash-tables, sharding

Ten cache servers, each with its own keys. One fails. With `hash(key) % 10`, nearly *all* keys now belong somewhere else, every cache is worthless, and the database gets everything at once. Consistent hashing moves only a tenth.

## The ring

@diagram hash-ring | Clockwise to the next server

Put servers and keys on a circle by their hash. A key belongs to the **next server clockwise**. If a server disappears, only its section goes to the next one. All others stay.

```py run The ring, with virtual nodes
import bisect, hashlib
from collections import Counter
h = lambda s: int.from_bytes(hashlib.md5(s.encode()).digest()[:8])

class Ring:
    def __init__(self, servers, copies): self.copies = copies; self.build(servers)
    def build(self, servers):
        self.points = sorted((h(f"{s}#{i}"), s) for s in servers for i in range(self.copies))
        self.hashes = [p for p, _ in self.points]
    def owner(self, key): return self.points[bisect.bisect(self.hashes, h(key)) % len(self.points)][1]

keys, servers = [f"key{i}" for i in range(50_000)], [f"s{i}" for i in range(10)]
for copies in (1, 200):
    r = Ring(servers, copies); before = {k: r.owner(k) for k in keys}; load = Counter(before.values())
    gone = max(load, key=load.get); r.build([s for s in servers if s != gone])      # the fullest one fails
    moved = sum(before[k] != r.owner(k) for k in keys) / len(keys)
    print(f"{copies:>3} points per server: fullest {max(load.values()) / 5000:.1f}×, emptiest {min(load[s] for s in servers) / 5000:.1f}× the average; {moved:.0%} moved after a failure")
moved = sum(h(k) % 10 != h(k) % 9 for k in keys) / len(keys)
print(f"modulo: {moved:.0%} moved")
```

## Virtual nodes

With one point each, the sections vary greatly. So each server gets a hundred or more points. Then the load is even, a failed server's keys go to *all* the others and not only to the neighbour, and a stronger server simply gets more points.

## Copies

With three copies, the key goes to the next three *different* servers, ideally in different zones. This list is the **preference list**.

## Alternatives

- **Rendezvous hashing:** for each server, calculate `hash(key, server)`; the highest wins. No ring, three lines of code, excellent for a small number of servers.
- **Jump hash:** without memory, very even, but servers can only be added or removed at the end.
- **Fixed slots:** as in [sharding](#sharding). Easier to understand and control, and preferred by many databases.

```py run Rendezvous hashing
import hashlib
def owner(key, servers): return max(servers, key=lambda s: hashlib.md5(f"{key}|{s}".encode()).digest())
keys = range(10_000); a = {k: owner(k, "ABCDE") for k in keys}; b = {k: owner(k, "ABCD") for k in keys}
print(f"{sum(a[k] != b[k] for k in keys) / 100:.0f}% moved, all of them from E:", {a[k] for k in keys if a[k] != b[k]})
```

## It doesn't help against hot keys

One key that everybody wants lands on *one* server, however well you hash. Help: copy it to several, or keep it briefly in each application server's memory.

!!! On a ring, only the failed server's keys move. Many virtual points make it even. Hot keys need another remedy.

?? What are virtual nodes good for?
- They save memory
+ They spread load evenly, and that of a failed server over all the others
- They make the hash safer
>> With one point per server, sections are of very different sizes, and the neighbour would have to take over everything.

@src Karger and others: Consistent hashing and random trees | https://www.cs.princeton.edu/courses/archive/fall09/cos518/papers/chash.pdf
@src Damian Gryski: Consistent hashing, algorithmic tradeoffs | https://dgryski.medium.com/consistent-hashing-algorithmic-tradeoffs-ef6b8e2fcae8

=== outbox-and-sagas | Transactions across services | 3 | transactions, idempotency

Save the order in the database *and* send a message. Two systems, no common transaction. If the program dies in between, one is missing. This is the most frequent consistency bug in distributed applications.

## The dual-write problem

```text
save order ✓ → crash → message never sent       the warehouse knows nothing
send message ✓ → save order ✗                    the warehouse packs an order that doesn't exist
```

No order of the two lines is right.

## The outbox

Write the message **into the same database, in the same transaction**. A second process sends it.

@diagram outbox | One transaction, then deliver

```py run Nothing is lost, some things come twice
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE orders(id INTEGER PRIMARY KEY, item TEXT); CREATE TABLE outbox(id INTEGER PRIMARY KEY, body TEXT, sent INT DEFAULT 0);")
def place(item):
    with db:                                                              # one transaction
        id_ = db.execute("INSERT INTO orders(item) VALUES(?)", (item,)).lastrowid
        db.execute("INSERT INTO outbox(body) VALUES(?)", (f"order {id_} placed",))
delivered = []
def relay(crash_after_sending=False):
    for id_, body in db.execute("SELECT id, body FROM outbox WHERE sent = 0 ORDER BY id").fetchall():
        delivered.append((id_, body))
        if crash_after_sending: return                                    # sent, but not noted
        with db: db.execute("UPDATE outbox SET sent = 1 WHERE id = ?", (id_,))
place("teapot"); relay(crash_after_sending=True); relay()
print("delivered:", delivered)
seen = set(); print("handled: ", [b for i, b in delivered if not (i in seen or seen.add(i))])
```

*At least once.* So the receiver remembers ids (**inbox**). Instead of polling, you can read the database's log ([CDC](#wal-and-recovery), for example with Debezium).

## Two-phase commit

A coordinator asks all: "can you?" If all say yes: "do it". Correct, but if the coordinator dies in between, everybody waits **with locks held**. It works inside one database system (Spanner makes its coordinators safe with consensus), and hardly between services of different kinds.

## Sagas

A long process as a chain of *local* transactions. If one fails, **compensating** steps run backwards.

@diagram saga | Forward, and back again

```py run Book a trip, or undo it
def saga(steps):
    done = []
    for name, act, undo in steps:
        try: act(); done.append((name, undo)); print("✓", name)
        except Exception as e:
            print("✗", name, "-", e)
            for n, u in reversed(done): u(); print("↩", n)
            return "undone"
    return "complete"
def full(): raise RuntimeError("no rooms")
nothing = lambda: None
print(saga([("flight", nothing, nothing), ("payment", nothing, nothing), ("hotel", full, nothing)]))
```

- Undoing isn't `ROLLBACK`: the payment happened and is *refunded*. A mail can't be called back; you send a second.
- In between, others see the half-finished state. So use states such as `pending`.
- Put what *can't be undone* last.
- Undoing can fail too. So repeat until it works, idempotently.

**Orchestration:** one place knows the whole process. **Choreography:** each reacts to the events of others. With more than three or four steps, take orchestration, or nobody will be able to say where an order is.

Workflow engines such as Temporal store every step and continue after a crash.

## Best of all: avoid it

If two things *always* have to change together, they probably belong in the same service and the same database. Frequent sagas are a sign of borders in the wrong place.

!!! Write the message into your own database along with the change. Longer processes as sagas with compensation. What belongs together shouldn't be separated.

?? Why isn't "save first, then send the message" enough?
- It's too slow
+ A crash in between loses the message without anyone noticing
- Messages must come first
>> The outbox makes two steps into one transaction. After that, only "perhaps twice" remains, and it can be handled.

@src microservices.io: Transactional outbox | https://microservices.io/patterns/data/transactional-outbox.html
@src Garcia-Molina and Salem: Sagas | https://www.cs.cornell.edu/andru/cs711/2002fa/reading/sagas.pdf
@src Debezium documentation | https://debezium.io/documentation/reference/stable/index.html

=== message-queues | Message queues | 2 | background-jobs

A queue separates those who want something from those who do it: in time, in number and in failure. It's the simplest remedy for "everything depends on everything".

## What it gives you

@diagram queue-buffer | A flood in, a steady flow out

- **Decoupling:** the sender needn't know who works, or whether anybody is awake.
- **Buffer:** a flood is worked off calmly.
- **Safety:** if a worker dies, the message returns.
- **Growth:** more messages, more workers.

@chart queue | Load and waiting time

Mind the curve: at 50% load, waiting is negligible, at 90% it's nine times the working time, at 99% it's endless. A queue helps against *peaks*. If more comes in than goes out all the time, it only makes the problem longer.

## How a message lives

1. A worker fetches it. It becomes **invisible** to others for, say, 30 seconds.
2. Done? Confirm (**ack**). It is deleted.
3. No confirmation in time? It becomes visible again.
4. After *n* failures: **dead letter queue**.

```py run Visibility timeout
class Queue:
    def __init__(self, visible_after=30, max_tries=3): self.m, self.dead, self.t, self.max = [], [], visible_after, max_tries
    def send(self, body): self.m.append({"body": body, "at": 0, "tries": 0})
    def receive(self, now):
        for x in list(self.m):
            if x["at"] <= now:
                if x["tries"] == self.max: self.m.remove(x); self.dead.append(x["body"]); continue
                x["at"], x["tries"] = now + self.t, x["tries"] + 1
                return x
    def ack(self, x): self.m.remove(x)
q = Queue(); q.send("resize cat.jpg"); q.send("broken")
a = q.receive(0); print("worker 1:", a["body"]); q.ack(a)
for now in (1, 10, 31, 62, 93): r = q.receive(now); print(f"{now:>3}s:", r["body"] if r else "nothing visible")
print("dead letters:", q.dead)
```

If the work takes longer than the timeout, a second worker begins the same. Extend it as you work, and make the work [idempotent](#idempotency).

## Order

Strict order and many workers exclude each other. If message 1 fails and is repeated, 2 has long been done. The way out: order only *per key*. All messages for order 42 go one after the other, different orders in parallel. SQS FIFO calls that a *message group*.

Or: don't need order. Put a version in the message, and ignore older ones.

## Which system?

| | Kind | Strong at |
|---|---|---|
| **SQS, Pub/Sub, Service Bus** | managed | no care needed |
| **RabbitMQ** | flexible routing, priorities | many patterns |
| **PostgreSQL** with `SKIP LOCKED` | table | one system less, transactions |
| **Redis** | list, streams | fast, less safe |
| **Kafka** | [log](#event-streams) | something else: many readers, history |

## Backpressure

What if the queue grows and grows? Memory is finite. Decide *beforehand*:

- refuse new ones (429),
- throw away the least important or the oldest,
- slow the sender down.

The worst answer is an unlimited queue in memory. It hides the problem until everything collapses.

!!! A queue absorbs peaks and failures. Everything can come twice, order only per key, and it must have a limit.

?? The queue gets longer every day, even at night. What helps?
- A larger queue
+ More workers or faster work, since more comes in than goes out
- A shorter timeout
>> A queue balances out fluctuations, not a permanent lack of capacity.

@src AWS: SQS visibility timeout | https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
@src RabbitMQ tutorials | https://www.rabbitmq.com/tutorials
@src AWS Builders' Library: Avoiding insurmountable queue backlogs | https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/

=== event-streams | Event logs: Kafka | 3 | message-queues, wal-and-recovery

A queue forgets what is done. A **log** keeps everything, in order, and each reader remembers for itself how far it has got. This small difference makes it the backbone of many large companies.

## The log

@diagram kafka | Partitions, offsets, reader groups

- A **topic** is divided into **partitions**. Each is a file to which only the end is added.
- Every message has an **offset**: 0, 1, 2…
- A **consumer group** shares the partitions among its members. Another group reads the same, independently.

```py run Two groups, one log
import zlib
P = 3; log = [[] for _ in range(P)]
def send(key, value): log[zlib.crc32(key.encode()) % P].append((key, value))
for i, k in enumerate(["ada", "bo", "ada", "cy", "bo", "ada"]): send(k, f"{k}-{i}")
for p, msgs in enumerate(log): print("partition", p, [v for _, v in msgs])
offsets = {}
def poll(group):
    out = []
    for p in range(P):
        at = offsets.get((group, p), 0); out += [v for _, v in log[p][at:]]; offsets[group, p] = len(log[p])
    return out
print("mail reads", len(poll("mail"))); send("cy", "cy-6")
print("mail reads", poll("mail"), "| statistics starts and reads", len(poll("statistics")))
```

Everything of one key lies in **one partition, in order**. Between partitions, there's no order.

## Consequences

- A new service can read **everything from the beginning**. Whoever had a bug sets the offset back and calculates again.
- At most as many members work in a group as there are partitions. Choose somewhat more partitions than you need today, since changing the number later puts keys elsewhere.
- One message that fails **blocks** its partition. Put it aside in a dead letter topic, or wait.
- **Lag**, the distance between the end and the reader, is *the* number to watch.

## Why so fast?

Appending to the end of a file is the quickest thing a disk can do. The operating system's page cache holds the newest data. Messages travel in batches and compressed, and go from file to network without being copied into the program ([zero copy](#io-models)).

## Safety

Each partition has copies on several brokers. With `acks=all` and `min.insync.replicas=2`, a message counts only when at least two have it. The *default* settings may differ. Check them.

**Exactly once:** Kafka can write results and offsets in one transaction. That works *within* Kafka. As soon as you call an API or another database, it's at least once again, plus [idempotency](#idempotency).

## How long to keep?

By time (seven days), by size, or with **compaction**: only the *last* value per key stays. Then the topic is a table: read it completely, and you have the current state.

## Schemas

Messages are an API with readers you don't know. So use Avro or Protobuf with a **schema registry** that refuses incompatible changes. Only add fields, with default values.

## Queue or log?

| | Queue | Log |
|---|---|---|
| Afterwards | deleted | stays |
| Several receivers | needs copies | natural |
| Read again | no | yes |
| Slow single message | others overtake | holds up its partition |
| Effort | small | considerable |

For "send these mails", take a queue. For "everything that happens in the shop, for eight teams", a log.

!!! A log keeps events in order per key, and each reader has its own position. Keys decide on order, partitions on parallelism.

?? A topic has 6 partitions, and a group has 10 consumers. How many work?
- 10
+ 6
- 1
>> Each partition belongs to exactly one member. Four sit idle, but step in at a failure.

@src Apache Kafka documentation: Design | https://kafka.apache.org/documentation/#design
@src Martin Kleppmann: Using logs to build a solid data infrastructure | https://martin.kleppmann.com/2015/05/27/logs-for-data-infrastructure.html
@src Confluent: Kafka 101 (free course) | https://developer.confluent.io/courses/apache-kafka/events/

=== stream-processing | Batch and streams | 3 | event-streams, olap-and-columns

"How many orders in the last five minutes?" sounds simple, until you realise that events arrive late, and that five minutes is never finished.

## MapReduce: the great simplification

Google, 2004: you write two functions, and the system takes care of thousands of machines, failures and distribution.

@diagram mapreduce | Map, shuffle, reduce

```py run Word count, the way a cluster does it
from collections import defaultdict
chunks = ["tea and milk", "milk and honey", "tea tea"]                    # on three machines
mapped = [[(w, 1) for w in c.split()] for c in chunks]                    # map: each on its own
groups = defaultdict(list)
for part in mapped:
    for w, n in part: groups[w].append(n)                                # shuffle: same word, same machine
print({w: sum(ns) for w, ns in sorted(groups.items())})                  # reduce
```

If a machine fails, only its part is calculated again. The **shuffle** is the expensive step, because all data travels over the network.

**Spark** keeps intermediate results in memory and offers SQL and tables. The idea remains.

## Streams

**Flink**, Kafka Streams, Spark Structured Streaming process events as they come, and keep state such as counters.

## Two times

- **Event time:** when it happened.
- **Processing time:** when it reached you.

A phone in a tunnel sends its events ten minutes later. If you count by arrival, your chart shows a dip and then a peak, neither of which ever existed. Count by **event time**.

## Windows and watermarks

- **Tumbling:** 12:00 to 12:05, 12:05 to 12:10.
- **Sliding:** the last five minutes, every minute.
- **Session:** until 30 minutes of quiet.

When is the window 12:00 to 12:05 complete? You never know. A **watermark** is a guess: "nothing older than 12:05 will come any more".

```py run Late events
from collections import Counter
SIZE, WAIT = 5, 3                                                   # minutes: window, patience
events = [(1, "a"), (3, "b"), (6, "c"), (4, "d, a bit late"), (9, "e"), (2, "f, far too late"), (13, "g")]
open_, closed, newest = Counter(), {}, 0
for t, name in events:
    newest = max(newest, t); mark = newest - WAIT; w = t // SIZE * SIZE
    if w + SIZE <= mark: print(f"  {name}: window {w} is already closed → correct it or drop it")
    else: open_[w] += 1
    for done in sorted(x for x in open_ if x + SIZE <= mark): closed[done] = open_.pop(done); print(f"window {done}-{done + SIZE}: {closed[done]}")
```

Patience is again a trade: a longer wait is more complete, a shorter one more current. What comes later still is dropped, or the result is *corrected* afterwards. For the latter, the receiver must allow replacing.

## Failure without counting twice

Flink regularly saves a consistent **snapshot** of all states together with the positions in the log. After a crash, everything goes back there and continues. Inside, each event then counts exactly once.

## Do you need it?

Many "real-time" wishes are satisfied with a query every minute. Streams are worth it when seconds count: fraud detection, monitoring, prices. Ask: *what do you do differently if you know it in one second instead of in five minutes?*

!!! Batch divides, sorts and gathers. Streams calculate by event time, with windows and a limit to patience for late arrivals.

?? You count clicks per minute by arrival time. A mobile network fails for ten minutes. What does the chart show?
- The true course
+ A gap and then a peak that never happened
- Nothing
>> The clicks happened evenly but arrived together. Counting by event time puts them where they belong.

@src Dean and Ghemawat: MapReduce | https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/
@src Tyler Akidau: Streaming 101 | https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/
@src Apache Flink: Stateful stream processing | https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/stateful-stream-processing/

=== crdts | CRDTs and working offline | 3 | consistency-models, time-and-clocks

Ada and Bo both change a list, each without a connection. Later the devices meet. Normally somebody loses. With **conflict-free replicated data types**, both always arrive at the same result, without asking anybody.

## The trick

The merge function must have three properties:

- **commutative:** a ⊔ b = b ⊔ a (order doesn't matter)
- **associative:** groups don't matter
- **idempotent:** a ⊔ a = a (repeats don't matter)

Then messages may get lost, come twice and in the wrong order. In the end, all are equal. The simplest function of this kind is the **maximum**.

## A counter

"Plus one" can't be merged: 5 and 6, was it one or two more? So everybody counts for themselves:

```py run A counter for several devices
class Counter:
    def __init__(self, me): self.me, self.n = me, {}
    def add(self): self.n[self.me] = self.n.get(self.me, 0) + 1
    def merge(self, other): self.n = {k: max(self.n.get(k, 0), other.n.get(k, 0)) for k in self.n.keys() | other.n.keys()}
    def value(self): return sum(self.n.values())
a, b = Counter("ada"), Counter("bo")
a.add(); a.add(); b.add()
a.merge(b); b.merge(a); a.merge(b)                                      # twice does no harm
print(a.value(), b.value())
```

For taking away, use a second one: value = plus − minus.

## A set

Ada removes "milk" while Bo adds it again. What holds? An **observed-remove set** gives every addition its own id. Removing deletes only the ids *you've seen*. Bo's new one survives: adding wins.

```py run Observed-remove set
import itertools
ids = itertools.count()
class ORSet:
    def __init__(self): self.added, self.removed = set(), set()
    def add(self, x): self.added.add((x, next(ids)))
    def remove(self, x): self.removed |= {t for t in self.added if t[0] == x}
    def merge(self, o): self.added |= o.added; self.removed |= o.removed
    def items(self): return sorted({x for x, _ in self.added - self.removed})
ada, bo = ORSet(), ORSet()
ada.add("milk"); ada.add("tea"); bo.merge(ada)
ada.remove("milk"); bo.add("milk")                                       # at the same time, offline
ada.merge(bo); bo.merge(ada); print(ada.items(), bo.items())
```

@diagram crdt | Apart, and together again

## Text

Every letter gets a fixed id and remembers its **left neighbour at the time of writing**. "Insert X after letter a7" stays right, however much was inserted elsewhere. "Insert at position 12" would not.

Libraries: **Yjs**, **Automerge**, Loro. Google Docs uses another method, *operational transformation*, with a server that sets the order.

## Limits

- **All get the same** doesn't mean **it makes sense**. Two bookings of the same room merge beautifully, and the room is taken twice. Rules over the whole ("at most 100") need [coordination](#raft).
- Deleted things leave traces. Clearing them away needs knowledge of who has seen what.
- They need more memory than plain data.

## Local first

Data on the device, immediate, works without a network, synchronises in the background. The server is a meeting place and no longer the owner. For notes, drawings, lists and documents, that's an excellent model.

!!! If merging doesn't depend on order, groups or repeats, all end up with the same. Good for working offline, not for rules over the whole.

?? Why isn't a simple number enough for a counter merged by "maximum"?
- Numbers are too small
+ Two devices that each add one to 5 both have 6, and the maximum is 6 instead of 7
- The maximum isn't commutative
>> With one entry per device, nothing gets lost, because each is only increased by its owner.

@src crdt.tech: Resources and papers | https://crdt.tech/
@src Ink & Switch: Local-first software | https://www.inkandswitch.com/essay/local-first/
@src Shapiro and others: Conflict-free replicated data types | https://inria.hal.science/inria-00609399v1/document

=== gossip | Gossip | 3 | failures-and-detection

A thousand servers should know who belongs to the group. A central list would be a weak point. The answer comes from the village: tell a few people at random, and soon everybody knows.

## How quickly?

Each round, everyone who knows it tells one random other. The number of those in the know roughly doubles.

```py run From one to all
import random
def rounds(n, fanout, loss, rng):
    know, r = {0}, 0
    while len(know) < n:
        r += 1
        for _ in range(len(know) * fanout):
            if rng.random() >= loss: know.add(rng.randrange(n))
    return r
rng = random.Random(1)
for n in (10, 100, 1_000, 5_000):
    mean = lambda *a: sum(rounds(n, *a, rng) for _ in range(5)) / 5
    print(f"{n:>6} nodes: {mean(1, 0):4.1f} rounds, with 3 calls each {mean(3, 0):4.1f}, and 30% lost messages {mean(3, 0.3):4.1f}")
```

Ten times as many nodes need only a few rounds more ([logarithmic](#big-o)). Even if a third of the messages gets lost, it hardly takes longer. Nobody is important, so nobody's failure matters.

@diagram gossip | A rumour spreads

## Push, pull, both

- **Push:** "I've got news." Quick at the start.
- **Pull:** "Have you any news?" Quick at the end, when nearly everybody knows.
- **Push-pull:** both in one conversation. The usual way.

Exchange only a *summary* first, such as versions per node, and then what differs.

## Who's alive? SWIM

If all watched all, *n²* messages would be needed. **SWIM** does it with a constant load per node:

1. Every second, ping *one* random node.
2. No answer? Ask three others to try. (Perhaps only *my* connection is bad.)
3. Still nothing: spread by gossip "X is **suspected**".
4. X can object: "I'm alive", with a higher number. Otherwise it counts as gone after some time.

The second step and the suspicion prevent most false alarms. Consul and Nomad use this (*memberlist*), and Cassandra has a similar method.

## Where it's used

- Membership and failure detection in large clusters.
- Spreading settings and load figures.
- Comparing copies in the background (**anti-entropy**).
- Bitcoin and Ethereum spread transactions and blocks like this.

## Limits

- It's *eventual*: at the same moment, nodes know different things. Not suited for locks or leaders. For that, [consensus](#raft).
- A false message spreads just as well. Amazon S3 stood still for hours in 2008 because single corrupted messages travelled round by gossip. So use checksums.

!!! Tell a few at random, and after a logarithmic number of rounds everybody knows. Robust, without a centre, but only eventually right.

?? Your cluster grows from 100 to 10,000 nodes. How does the time until everyone knows something change?
- A hundred times as long
+ About twice as long
- No change
>> It grows with the logarithm: log(10,000) is twice log(100).

@src Das and others: SWIM | https://www.cs.cornell.edu/projects/Quicksilver/public_pdfs/SWIM.pdf
@src Demers and others: Epidemic algorithms for replicated database maintenance | https://dl.acm.org/doi/10.1145/41840.41841

=== byzantine | When nodes lie | 3 | raft, cryptography

Until now, nodes could die or be slow, but they told the truth. What if some lie, because of a fault or because they've been taken over?

## The generals

Several armies surround a city. They must attack together or retreat together. Messengers run between them. *Some generals are traitors* and say different things to different people.

@diagram byzantine | The traitor tells two stories

Lamport, Shostak and Pease showed in 1982: to tolerate *f* traitors, you need at least **3f + 1** participants. With three, one traitor is enough to make agreement impossible.

```py run How many nodes for f failures?
print("f  crashes (2f+1)  liars (3f+1)")
for f in (1, 2, 3, 10): print(f"{f:<3}{2 * f + 1:<16}{3 * f + 1}")
n, f = 4, 1; q = 2 * f + 1
print(f"two groups of {q} among {n} share at least {2 * q - n} nodes, so at least {2 * q - n - f} honest one")
```

The idea is again an overlap: the groups must share *more nodes than there can be liars*.

## PBFT

**Practical Byzantine fault tolerance** (1999): the leader proposes, all tell all what they have received, and then again that they've heard enough of the same. Three phases, and *n²* messages. For some dozens of nodes that know each other.

## Bitcoin: without a list of participants

If everybody may take part, voting doesn't work, because one person can pretend to be a million (**Sybil attack**). Bitcoin ties votes to something expensive: **proof of work**.

```py run Proof of work in miniature
import hashlib, time
def mine(text, zeros):
    n = 0
    while not hashlib.sha256(f"{text}{n}".encode()).hexdigest().startswith("0" * zeros): n += 1
    return n
prev = "0" * 8
for block in ("ada pays bo 5", "bo pays cy 2"):
    n = mine(prev + block, 4); prev = hashlib.sha256(f"{prev}{block}{n}".encode()).hexdigest()
    print(f"{block}: found after {n + 1:,} tries, {prev[:12]}…")
```

Finding is laborious, checking takes one hash. Each block contains the hash of the one before. Whoever wants to change an old one must calculate all later ones again, faster than everybody else together. The *longest chain* counts (more exactly: the one with the most work).

There's no final point, only growing certainty: after six blocks, about an hour, it's considered safe.

**Proof of stake** (Ethereum since 2022) uses deposited money instead of electricity. Whoever provably lies loses it. The energy use fell by over 99%.

## Do you need this?

In your own data centre, hardly ever. There, you protect yourself against wrong *data* with checksums, and against intruders with authentication. You need Byzantine tolerance when parties who don't trust each other share a system and want no one in the middle. A blockchain is a very slow, very expensive database for precisely this case. If there's somebody whom all trust, an ordinary database with signatures and a log is enough.

!!! Against crashes 2f + 1, against liars 3f + 1. Open networks also need a price for each vote. In your own systems, checksums and authentication are usually enough.

?? How many nodes do you need to tolerate two liars?
- 5
+ 7
- 3
>> 3f + 1 = 7. For two *crashes*, 5 would do.

@src Lamport, Shostak, Pease: The Byzantine generals problem | https://lamport.azurewebsites.net/pubs/byz.pdf
@src Castro and Liskov: Practical Byzantine fault tolerance | https://www.usenix.org/conference/osdi-99/practical-byzantine-fault-tolerance
@src Nakamoto: Bitcoin | https://bitcoin.org/bitcoin.pdf

=== great-papers | Systems that shaped the field | 3 | raft, sharding, btree-and-lsm

A handful of papers underlie nearly everything you use today. They are more readable than you'd think. This is a map to them.

## The map

@diagram paper-map | Who builds on what

| System | Year | The idea | Lives on in |
|---|---|---|---|
| **GFS** | 2003 | large files in blocks on cheap machines; one master for metadata only | HDFS |
| **MapReduce** | 2004 | two functions, a thousand machines | Hadoop, Spark |
| **Bigtable** | 2006 | a sorted, sparse table over many servers | HBase, Cassandra |
| **Chubby** | 2006 | a lock service, so that others needn't build consensus | ZooKeeper, etcd |
| **Dynamo** | 2007 | always writable, quorum, ring, merging by the client | Cassandra, Riak |
| **Kafka** | 2011 | a log as the centre | everywhere |
| **Spanner** | 2012 | strict transactions worldwide, thanks to clocks with known error | CockroachDB, YugabyteDB |
| **Raft** | 2014 | understandable consensus | etcd, Consul, TiKV |
| **Borg** | 2015 | one cluster for everything | Kubernetes |
| **Aurora** | 2017 | the log is the database | Neon, AlloyDB |

## Two opposite answers

**Dynamo** and **Spanner** show the whole breadth.

- *Dynamo:* the basket must *always* accept something, even in the middle of a failure. So allow several versions and merge later. The application bears the burden.
- *Spanner:* application developers shouldn't have to think about it. So strict transactions, though they cost waiting time and atomic clocks. The system bears the burden.

The authors of Spanner write that it's better to let programmers deal with performance problems when they occur than always to program around the lack of transactions. A sentence worth thinking about.

## What they have in common

1. **Simple assumptions, openly stated.** GFS: files are large and mostly appended.
2. **Separate control and data.** The master says *where*. The data flows directly.
3. **Failure is normal,** and repair is part of ordinary operation.
4. **One hard thing solved once** and used by all (Chubby).
5. **Tail latency:** in *The Tail at Scale*, Jeff Dean describes how a second request to another copy, sent after a short wait, tames the slowest answers.

```py run Ask a second one if the first takes long
import random
rng = random.Random(5)
one = lambda: rng.uniform(5, 15) if rng.random() < 0.98 else rng.uniform(200, 1000)
def hedged(wait=16): a = one(); return a if a <= wait else min(a, wait + one())
p99 = lambda f: sorted(f() for _ in range(50_000))[49_500]
print(f"p99 alone: {p99(one):.0f} ms, with a second request after 16 ms: {p99(hedged):.0f} ms, for 2% more load")
```

## How to read a paper

1. Title, summary, introduction, pictures, end: ten minutes. Does it matter to me?
2. Read it with a pencil. *What problem? What assumptions? What was given up?*
3. Explain it to someone. Where you get stuck, read again.

Sceptical questions: what is measured, and what isn't mentioned? When would it *not* work?

!!! Every great system chose something and gave something up. Read for the assumptions and the trade, not for the details.

?? What is the main difference between Dynamo and Spanner?
- The programming language
+ Dynamo is always writable and leaves conflicts to the application; Spanner gives strict transactions and pays with waiting time
- Dynamo is newer
>> Both are excellent, for opposite requirements. That is precisely why reading both is worthwhile.

@src Ghemawat and others: The Google File System | https://research.google/pubs/the-google-file-system/
@src Bigtable: A distributed storage system for structured data | https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/
@src Dean and Barroso: The tail at scale | https://research.google/pubs/the-tail-at-scale/
@src Papers We Love | https://paperswelove.org/
