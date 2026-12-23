%% System design: the building blocks | System design | magenta | A method for high-level design, the arithmetic behind it, and the parts that appear in every large system.

=== design-method | How to approach a system design | 2 | what-is-a-backend, choosing-a-database

"Design Twitter." There is no right answer, only well-founded ones. This method keeps you from drawing boxes before you know what they are for. It works in interviews and at work.

## The path

@diagram design-steps | From question to design

**1. Requirements (5 min).** *What* should it do? Three core functions, the rest out of scope. *How* should it be? How many users, how fresh, how strict, how available? Read more or write more?

**2. Arithmetic (3 min),** only as much as decides something. Does it fit on one machine? Is it a storage problem or a traffic problem? See [Estimating](#estimation).

**3. Interface (3 min).** Four or five calls. They show whether you've understood the task.

**4. Data (5 min).** Which things, what relations, *which questions are asked of them*? From this follows the database, not the other way round.

**5. The simple design (10 min).** The smallest thing that fulfils the functions. Go through every function with a finger on the drawing.

**6. Where does it break? (15 min).** At ten times, at a hundred times the load: *what's the first bottleneck?* Solve that one, then look for the next. Go deep in two or three places.

**7. What if…? (5 min).** A part fails, a region fails, a message comes twice, someone abuses it.

## Always start small

```text
Client → Load balancer → Application → PostgreSQL
                              ↓
                       Object storage
```

This carries more than most people think. Add a box only for a *reason you can say aloud*: "reads are 100 times the writes and may be a minute old, so a cache".

## What good looks like

| Weak | Strong |
|---|---|
| "We take Kafka." | "The ten receivers shouldn't slow down the order, and two need the history. So a log." |
| A list of technologies | Requirements, then trade, then choice |
| Everything strictly consistent | "Stock strict at checkout, may be stale on the list" |
| Silence while thinking | thinks aloud, asks, checks |
| Never says "I don't know" | "I'd measure that. My guess is…" |

## In an interview

It's a conversation. The interviewer gives hints; take them up. Manage the time yourself. If you're stuck, go back to the requirements. And at higher levels, you're expected to *steer*: which hard part is worth a look, and why.

## At work

The same method, but with real numbers, a [design document](#writing-docs), and the question of what already exists. And add: who runs it, what does it cost, how do we get from today to there?

!!! Requirements, numbers, interface, data, simple design, bottlenecks, failures. Every box needs a reason.

?? What comes before choosing the database?
- Choosing the programming language
+ Knowing which questions will be asked of the data, how much, and how strict they must be
- Drawing the load balancer
>> The access pattern decides. Whoever starts with the product adapts the problem to the tool.

@src Hello Interview: System design in a hurry | https://www.hellointerview.com/learn/system-design/in-a-hurry/introduction
@src The System Design Primer | https://github.com/donnemartin/system-design-primer
@src Designing Data-Intensive Applications, 2nd edition | https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/

=== estimation | Estimating | 1 | design-method

Five minutes of arithmetic tells you whether you need one server or a thousand. It isn't about accuracy, only about the number of zeros.

## Numbers to remember

- A day has about **100,000 seconds** (86,400).
- 1 million per day ≈ **12 per second**. The peak is two to ten times as high.
- 1 KB × 1 million = 1 GB. 1 KB × 1 billion = 1 TB.

| One server can, roughly | |
|---|---|
| Web application | 1,000 to 10,000 requests/s |
| PostgreSQL, simple queries | 10,000 to 50,000 reads/s, several thousand writes/s |
| Redis | 100,000 operations/s |
| Kafka broker | hundreds of MB/s |
| Open WebSocket connections | 100,000 and more |

Today's machines are large: 100 cores, terabytes of memory, SSDs with millions of operations per second. Many "big data" problems fit on one of them.

@chart latency-map | How long things take

## An example

*A photo service: 10 million daily users, each uploads one photo every five days and looks at 50.*

```py run Do the sums
users, day = 10_000_000, 86_400
uploads, views = users / 5, users * 50
print(f"uploads: {uploads / day:>8,.0f} per second, peak ×3 = {3 * uploads / day:,.0f}")
print(f"views:   {views / day:>8,.0f} per second, peak ×3 = {3 * views / day:,.0f}   → {views / uploads:.0f} views per upload")
size = 0.5e6
print(f"storage: {uploads * size * 365 / 1e12:>8,.0f} TB per year, with small versions and copies about double")
print(f"traffic: {views * size / day * 8 / 1e9:>8,.0f} Gbit/s on average if every view loads the full picture")
print(f"metadata at 500 bytes: {uploads * 500 * 365 / 1e9:,.0f} GB per year")
```

What follows from it?

- 70 uploads per second: harmless for a database.
- **Reading is the theme:** 250 times as much. So CDN and small versions.
- Photos belong in object storage; metadata fits easily in one PostgreSQL.
- 23 Gbit/s must not go through your servers.

The numbers have *decided* something. That's what they are for. Otherwise, leave them out.

## Little's law

*Requests at the same time = requests per second × duration.*

2,000 per second at 100 ms each: 200 at the same time. If each needs a database connection for 10 ms, you need about 20 connections. If the duration rises to 1 s because a partner is slow, it's suddenly 2,000 at once. That is why things tip over.

## Techniques

1. Round boldly: 86,400 → 10⁵.
2. Work with powers of ten: 10⁷ users × 50 = 5 × 10⁸; divided by 10⁵ = 5 × 10³ per second.
3. State assumptions aloud.
4. Check for sense: more photos per second than people on earth? A zero too many.

!!! 100,000 seconds per day, a peak of several times the average, and then ask: what does the number decide?

?? 50 million requests per day, peak five times as high. How many per second at the peak?
- About 600
+ About 3,000
- About 50,000
>> 50 million ÷ 100,000 = 500 (exactly 580) on average, times five gives about 3,000. One or a few servers.

@src Jeff Dean: Numbers everyone should know, interactive | https://colin-scott.github.io/personal_website/research/interactive_latency.html
@src Simon Eskildsen: Napkin math | https://github.com/sirupsen/napkin-math

=== scaling | From one server to millions of users | 2 | estimation, caching

How does a system grow? Not by copying a large one, but step by step. At each step, *one* thing is the bottleneck, and you solve exactly that.

## The stairs

@diagram scaling-steps | What comes next

**1. One server** with application and database. Up to thousands of users. Plus backups and monitoring.

**2. Separate the database.** Each can grow by itself.

**3. Larger machines** (**vertical**). The most underrated step: no change in the code.

**4. Several application servers** behind a [load balancer](#load-balancing) (**horizontal**). Requires that they are stateless.

**5. CDN and cache.** Most requests no longer reach your servers.

**6. Slow things into a queue.** Mails, pictures, reports.

**7. Read replicas.** If reading is the bottleneck.

**8. Divide by domain.** The largest table into its own database.

**9. Shard.** If *writing* or the amount of data is the bottleneck.

**10. Several regions.** If distance or the failure of a region matters.

Between two steps, there are often years. Many successful products never get past step 7.

## Find the bottleneck, don't guess

At each moment, one resource is full: processor, memory, disk, network, connections or *locks*. Making something else faster changes nothing.

**Amdahl's law** applies to systems too: if 10% can't be divided, you'll never be more than ten times as fast. And it can get worse: the more parts coordinate, the more time goes into coordination.

```py run More servers, less throughput
def throughput(n, wait=0.03, talk=0.0005): return n / (1 + wait * (n - 1) + talk * n * (n - 1))
for n in (1, 8, 32, 44, 64, 128): print(f"{n:>4} servers: {throughput(n):5.1f}× {'█' * round(throughput(n) * 2)}")
```

This is the **universal scalability law**: `wait` is what goes one after another, `talk` is what everybody has to agree on with everybody. Beyond a certain point, more machines make it *slower*. So reduce the talking: divide the data, and let parts work independently.

@chart amdahl | More machines, limited gain

## Read or write?

| Much reading | Much writing |
|---|---|
| CDN, cache | queue in front, write in batches |
| replicas | shard |
| prepared results | LSM database, append only |

Nearly every system reads much more than it writes. Hence caches are everywhere.

## Work out in advance, or when asked?

The basic question behind many designs: calculate when *writing* (reading becomes quick) or when *reading* (writing becomes quick)? The [news feed](#design-news-feed) shows it most clearly.

!!! One step at a time, always at the measured bottleneck. First larger, then more. The less machines have to talk to each other, the better it scales.

?? Your application servers are at 20% load, the database at 95%. What helps?
- More application servers
+ Something at the database: indexes, a cache, a larger machine, replicas
- A faster language
>> More application servers would send it even more. Always work on the fullest part.

@src AWS: Scaling up to your first 10 million users | https://www.youtube.com/watch?v=kKjm4ehYiMs
@src Neil Gunther: Universal scalability law | http://www.perfdynamics.com/Manifesto/USLscalability.html
@src Stack Overflow: The architecture, 2016 edition | https://nickcraver.com/blog/2016/02/17/stack-overflow-the-architecture-2016-edition/

=== load-balancing | Load balancing | 2 | scaling, cdn-and-proxies

One address outside, many servers inside. The load balancer decides who gets the next request, and above all, who doesn't.

## Methods

@diagram load-balancer | One in, many behind

| Method | Idea | Good when |
|---|---|---|
| **Round robin** | in turn | all requests are alike |
| **Weighted** | the strong get more | different machines |
| **Least requests** | the freest | requests of different length |
| **Two at random** | the freer of two | many balancers without a common view |
| **Hash** | same key, same server | local caches, connections |

```py run Short and long requests
import heapq, random
def p99(choose, seed=1, servers=10, n=40_000):
    rng = random.Random(seed); free_at = [0.0] * servers; queues = [[] for _ in range(servers)]; t, waits = 0.0, []
    for i in range(n):
        t += rng.expovariate(1 / 1.5)
        work = 200 if rng.random() < 0.02 else 6                      # ms: a few long ones
        for q in queues:
            while q and q[0] <= t: heapq.heappop(q)
        s = choose(i, [len(q) for q in queues], rng)
        start = max(t, free_at[s]); free_at[s] = start + work; heapq.heappush(queues[s], free_at[s]); waits.append(start - t + work)
    return sorted(waits)[n * 99 // 100]
print(f"in turn:         p99 {p99(lambda i, q, r: i % len(q)):.0f} ms")
print(f"least requests:  p99 {p99(lambda i, q, r: q.index(min(q))):.0f} ms")
```

In turn, some requests queue behind a long one although a neighbour is free.

## Health checks

- **Active:** every few seconds, call `/ready`.
- **Passive:** whoever delivers many errors is taken out.

Take care of two things. First, **if all are sick, send to all**. Then the check is probably wrong, and nobody is better than somebody. Second, a new server is cold: give it traffic slowly (*slow start*).

## Sticky sessions

"This user always goes to server 3." It helps if state lies on the server, and takes away the freedom to replace it. Better: state into Redis.

## Who balances the load balancer?

- Two of them with a shared address: if one fails, the other takes over.
- **DNS** with several addresses.
- **Anycast:** the same address in many places in the world, and the network leads to the nearest.

Typically in layers: DNS or anycast → layer 4 → layer 7 → server.

## Across regions

DNS leads users to the nearest region (*geo DNS*). If a region fails, the entry changes, but some devices remember old answers longer than they should. Anycast switches faster.

!!! Least requests is a good default. Don't trust checks blindly, warm up new servers, and keep state off the servers.

?? Requests take between 5 ms and 2 s. Which method fits better?
- Round robin
+ Least requests
- Alphabetical
>> In turn, a server with several long requests gets just as many new ones. "Least" notices that it's busy.

@src AWS Builders' Library: Implementing health checks | https://aws.amazon.com/builders-library/implementing-health-checks/
@src Sam Rose: Load balancing, a visual explanation | https://samwho.dev/load-balancing/
@src Google: Maglev, a fast and reliable network load balancer | https://research.google/pubs/maglev-a-fast-and-reliable-software-network-load-balancer/

=== unique-ids | Unique ids | 2 | database-design, time-and-clocks

A growing number from *one* database is simple. With many servers or shards, you need ids that don't clash without asking anybody.

## The candidates

| | Bits | Sorted by time | Coordination |
|---|---|---|---|
| Counter in the database | 64 | yes | at every id |
| **UUIDv4** | 128 | no | none |
| **UUIDv7** | 128 | yes, about | none |
| **Snowflake** | 64 | yes, about | one number per machine |
| Range per server | 64 | roughly | rarely |

## How likely is a clash?

```py run Birthday problem
from math import expm1
def clash(n, bits): return -expm1(-n * (n - 1) / 2 / 2 ** bits)
for bits, name in ((32, "32 bits"), (64, "64 bits"), (122, "UUIDv4, 122 random bits")):
    print(f"{name:24} " + ", ".join(f"{n:.0e} ids: {clash(n, bits):.1e}" for n in (1e5, 1e9, 1e12)))
```

32 random bits clash at once. With UUIDv4, you needn't think about it.

## Snowflake

Twitter invented it in 2010 to number tweets.

@diagram snowflake | 64 bits, three parts

41 bits of milliseconds (69 years), 10 bits of machine, 12 bits of counter: 4,096 ids per millisecond and machine.

```py run Build one
import threading
class Snowflake:
    EPOCH = 1_767_225_600_000                                    # 1 January 2026
    def __init__(self, machine, clock): self.machine, self.clock, self.last, self.seq, self.lock = machine, clock, -1, 0, threading.Lock()
    def next(self):
        with self.lock:
            now = self.clock()
            if now < self.last: raise RuntimeError("the clock went backwards")
            self.seq = (self.seq + 1) & 4095 if now == self.last else 0
            if now == self.last and self.seq == 0:
                while now <= self.last: now = self.clock()       # used up: wait for the next millisecond
            self.last = now
            return (now - self.EPOCH) << 22 | self.machine << 12 | self.seq
t = Snowflake.EPOCH + 5000
g = Snowflake(machine=7, clock=lambda: t)
a, b = g.next(), g.next(); print(a, b, a < b)
print(f"read back: {a >> 22} ms after the start, machine {a >> 12 & 1023}, number {a & 4095}")
```

The clock must **not** run backwards. In JavaScript, numbers this large lose digits ([2⁵³](#numbers-in-memory)), so send them as text.

## What do you want to reveal?

- Growing numbers show how many orders you have. Competitors count along.
- Time-sorted ids reveal when something was created.
- For the outside, you can use a second, random id: `ord_8Fk2mQ…`. The prefix helps people and logs, as with Stripe.

An id that can't be guessed doesn't replace [checking permissions](#authorization).

## What to take

A single database: an ordinary counter, or UUIDv7. Several writers: **UUIDv7**. If 64 bits matter: Snowflake.

!!! UUIDv7 is the simple answer: created anywhere, sorted, no clashes. Snowflake if it must fit in 64 bits.

?? Why does UUIDv4 slow down inserts in a large table?
- It's too long
+ The values are random, so every insert lands on another page of the index
- It must be calculated
>> Sorted ids always go to the end, on a page that is already in memory. Random ones hit the whole tree.

@src RFC 9562: Universally unique identifiers | https://www.rfc-editor.org/rfc/rfc9562
@src Twitter: Announcing Snowflake | https://blog.x.com/engineering/en_us/a/2010/announcing-snowflake
@src Instagram: Sharding and IDs at Instagram | https://instagram-engineering.tumblr.com/post/10853187575/sharding-ids-at-instagram

=== read-and-write-paths | Reading and writing separately | 2 | scaling, message-queues

Draw a system in two pictures: the way of a write, and the way of a read. Most good designs come from making the two different on purpose.

## The write path: accept, then process

@diagram write-read-paths | Two ways through the same system

1. Check, and store the *one truth* safely.
2. Answer.
3. Everything else afterwards, through events: search index, counters, notifications, feeds.

The question is always: *what must have happened before I say "done"?* As little as possible, but that much for certain.

## The read path: find it ready-made

Reads should *look something up* and not work something out. So whatever is expensive is prepared beforehand:

- **Materialised views:** the answer as a table.
- **Counters** instead of `COUNT(*)`.
- **Prepared pages** in the cache or CDN.

## Hot rows

A video with a million likes per minute: everyone wants to change *the same row*, one after another.

```py run Divide a hot counter
import random
from collections import Counter
rng = random.Random(1)
one, sharded = Counter(), Counter()
for _ in range(100_000): one["likes"] += 1; sharded[f"likes#{rng.randrange(16)}"] += 1
print("changes to the busiest row:", max(one.values()), "→", max(sharded.values()))
print("reading adds up 16 rows:", sum(sharded.values()))
```

Three ways: divide the counter, collect in memory and write once per second, or count events from a [stream](#stream-processing). In each case, the number shown may be a few seconds old. Nobody minds.

## Write in batches

A thousand inserts one at a time are a thousand `fsync`. In a batch, it's one. Collect for up to 10 ms or 500 entries: a little more delay, a multiple of the throughput. Databases, Kafka and network cards all do it.

## Long polling, SSE, WebSocket

How does the result reach the user? Asking again every five seconds is often good enough. If not, see [Real-time protocols](#realtime-protocols).

## Hotspots everywhere

The celebrity, the viral post, midnight, the first of the month. Averages hide them. Ask of each design: *what if everybody wants the same thing at the same moment?*

!!! Write down little and safely, do the rest later. When reading, look up instead of calculating. Divide what is hot.

?? What must have happened before the shop says "order received"?
- The confirmation mail is sent and the statistics are updated
+ The order is stored safely, including the note of what's still to be done
- Everything
>> Mail and statistics may come a second later. But if the order gets lost, you've lied to the customer.

@src Martin Kleppmann: Turning the database inside out | https://martin.kleppmann.com/2015/03/04/turning-the-database-inside-out.html
@src AWS: Best practices for designing partition keys, write sharding | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html

=== geo-systems | Places on a map | 3 | indexes, range-structures

"Which cafés are nearby?" An ordinary index can sort by *one* number. A place has two. The trick is to turn two into one, so that neighbours stay neighbours.

## Why not two indexes?

`WHERE lat BETWEEN … AND lon BETWEEN …`: an index on `lat` finds a strip around the whole world, thousands of kilometres long, of which you need one per mille.

## Geohash

Halve the world again and again: left or right, below or above. Each answer is a bit. Five bits become a letter.

@diagram geohash | Halve, and halve again

```py run Turn a place into a word
def geohash(lat, lon, length=8):
    box, bits, out = [[-180.0, 180.0], [-90.0, 90.0]], [], ""
    while len(out) < length:
        i = len(bits) % 2; v = (lon, lat)[i]; mid = sum(box[i]) / 2
        bits.append(v >= mid); box[i][0 if v >= mid else 1] = mid
        if len(bits) % 10 in (0, 5): out += "0123456789bcdefghjkmnpqrstuvwxyz"[int("".join("01"[b] for b in bits[-5:]), 2)]
    return out
for name, p in {"Eiffel Tower": (48.8584, 2.2945), "Trocadéro": (48.8616, 2.2886), "Louvre": (48.8606, 2.3376), "Tokyo Tower": (35.6586, 139.7454)}.items(): print(f"{name:13} {geohash(*p)}")
print("just left and right of Greenwich:", geohash(51.5, -0.0001), geohash(51.5, 0.0001))
```

The **longer the common beginning, the closer** the places. A prefix search in an ordinary index finds a whole cell.

The last line shows the trap: at borders, neighbours have quite different codes. So always look in the **cell and its eight neighbours**, then calculate the real distance and sort.

## More methods

- **Quadtree:** divides only where there's much. Small cells in the city, huge ones over the sea.
- **S2** (Google): the globe on a cube, ordered along a curve that fills the plane.
- **H3** (Uber): hexagons. All six neighbours are equally far away, which is pleasant for movement and prices.
- **R-tree:** rectangles within rectangles. PostGIS uses it, for roads and areas as well.

In practice: **PostGIS** with `ST_DWithin`, or Redis with `GEOSEARCH`. Both are good.

## Moving things

A million drivers report their place every four seconds: 250,000 writes per second. Those don't belong in the main database. In memory, divided by city or cell, with an expiry time: whoever hasn't reported for 30 seconds disappears. The history goes to a log on the side.

## Distance isn't distance

A straight line says little if a river lies between. For arrival times, you need the road network: [shortest paths](#graph-algorithms), prepared (*contraction hierarchies*), plus current traffic. First choose 20 candidates by straight line, then calculate the real route only for them.

!!! Turn two coordinates into a sortable value, search the cell and its neighbours, then calculate exactly. Moving things belong in memory.

?? You search all cafés whose geohash begins with the same six letters as yours. What can go wrong?
- Nothing
+ A café 50 metres away, across the border of the cell, is missing
- The café has moved
>> At borders, the codes jump. Hence the eight neighbouring cells as well.

@src Uber: H3, hexagonal hierarchical spatial index | https://www.uber.com/blog/h3/
@src PostGIS: Introduction | https://postgis.net/workshops/postgis-intro/
@src S2 Geometry | https://s2geometry.io/
