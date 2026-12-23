%% Low-level design: worked problems | Low-level design | violet | Ten classic problems, each from the question to running code. Try them yourself first.

=== lld-parking-lot | Design a parking lot | 2 | lld-method

The most frequent first task. It looks harmless and tests everything: things, rules, prices, and two cars that want the same space.

## The questions

- Which vehicles? *Motorcycle, car, van. A smaller one may use a larger space.*
- How is it charged? *By the hour begun. This will change.*
- How many entrances? *Several, at the same time.*
- Out of scope: reservations, licence plate recognition, real payment.

## The design

@diagram parking | Classes and what they know

- `Spot` knows its size and who is in it.
- `Ticket` records who, where and since when.
- `ParkingLot` finds spaces and gives out tickets.
- The **price** will change, so it's a strategy, handed in.

## The code

```py run A parking lot
import itertools, threading
from dataclasses import dataclass
from enum import IntEnum

class Size(IntEnum): MOTORCYCLE = 1; CAR = 2; VAN = 3
class LotFull(Exception): pass

@dataclass(frozen=True)
class Ticket: id: int; plate: str; spot: str; size: Size; since: float

def hourly(rates):
    def price(size, seconds): return rates[size] * max(1, -(-int(seconds) // 3600))
    return price

class ParkingLot:
    def __init__(self, spots: dict[str, Size], price):
        self.free = {s: [n for n, k in spots.items() if k == s] for s in Size}
        self.size_of, self.price, self.active = spots, price, {}
        self.ids, self.lock = itertools.count(1), threading.Lock()

    def enter(self, plate, size, now):
        with self.lock:                                       # find and take: one step
            if any(t.plate == plate for t in self.active.values()): raise ValueError("already inside")
            for s in Size:
                if s >= size and self.free[s]:                # smallest that fits
                    t = Ticket(next(self.ids), plate, self.free[s].pop(), size, now)
                    self.active[t.id] = t
                    return t
        raise LotFull(size.name)

    def leave(self, ticket_id, now):
        with self.lock:
            t = self.active.pop(ticket_id, None)
            if t is None: raise KeyError("unknown ticket, or already used")
            self.free[self.size_of[t.spot]].append(t.spot)
        return self.price(t.size, now - t.since)

lot = ParkingLot({"M1": Size.MOTORCYCLE, "C1": Size.CAR, "V1": Size.VAN}, hourly({Size.MOTORCYCLE: 100, Size.CAR: 250, Size.VAN: 400}))
a = lot.enter("ADA-1", Size.CAR, now=0); b = lot.enter("BO-2", Size.CAR, now=60)
print(a.spot, b.spot)
try: lot.enter("CY-3", Size.CAR, now=90)
except LotFull as e: print("full for", e)
print("90 minutes cost", lot.leave(a.id, now=5400), "cents")
print("free again:", lot.enter("CY-3", Size.CAR, now=5500).spot)
```

## Why like this?

- **Finding and taking are one step** under the lock. Otherwise two entrances give out the same space.
- The free spaces are kept in lists by size. Finding one takes the same time in a lot with 10 or 10,000 spaces.
- `now` comes from outside, so 90 minutes take no time in the test.
- A ticket is valid once: `pop` makes sure of that.

## Going further

- *Another price at night?* Another strategy.
- *Several floors, nearest space first?* A [heap](#heaps) by distance instead of a list.
- *Several servers?* Then the lock no longer helps. The database must decide: `UPDATE spot SET ticket = … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1)`.
- *Show free spaces on a board?* An observer.

!!! Price as a strategy, free spaces by size, finding and taking in one step.

?? Why is the lock around both finding *and* taking a space?
- It's shorter
+ Between the two, another entrance could take the same space
- Python requires it
>> Check, then act is the classic race. Both must be one step.

@src Awesome Low Level Design: Parking lot | https://github.com/ashishps1/awesome-low-level-design/blob/main/problems/parking-lot.md
@src Hello Interview: Parking lot | https://www.hellointerview.com/learn/low-level-design/problem-breakdowns/parking-lot

=== lld-lru-cache | Design an LRU cache | 2 | linked-lists, hash-tables

"A cache for *n* entries. When it's full, throw out what hasn't been used for the longest time. `get` and `put` in constant time." Small, famous, and a lesson in combining two structures.

## The idea

- A **hash table** finds an entry at once, but knows no order.
- A **doubly linked list** keeps the order and can move an entry in one step, but can't search.

Together, they can do both.

@diagram lru | A table that points into a list

## By hand

```py run Both structures
class Node:
    __slots__ = ("key", "value", "prev", "next")
    def __init__(self, key=None, value=None): self.key, self.value = key, value

class LRU:
    def __init__(self, capacity):
        if capacity < 1: raise ValueError("at least one entry")
        self.capacity, self.map = capacity, {}
        self.head, self.tail = Node(), Node()                # guards: no special cases at the ends
        self.head.next, self.tail.prev = self.tail, self.head

    def _remove(self, n): n.prev.next, n.next.prev = n.next, n.prev
    def _to_front(self, n):
        n.prev, n.next = self.head, self.head.next
        self.head.next.prev = n; self.head.next = n

    def get(self, key, default=None):
        n = self.map.get(key)
        if n is None: return default
        self._remove(n); self._to_front(n)
        return n.value

    def put(self, key, value):
        n = self.map.get(key)
        if n: n.value = value; self._remove(n)
        else:
            if len(self.map) == self.capacity:
                old = self.tail.prev; self._remove(old); del self.map[old.key]
            n = self.map[key] = Node(key, value)
        self._to_front(n)

c = LRU(2); c.put("a", 1); c.put("b", 2); c.get("a"); c.put("c", 3)
print(c.get("a"), c.get("b"), c.get("c"))
```

"b" had to go, because "a" had been read in between.

The node also stores the **key**. Otherwise you couldn't delete the last one from the table. The two guards save all the `if` for an empty list.

## With the standard library

```py run Ten lines in real life
from collections import OrderedDict
class LRU(OrderedDict):
    def __init__(self, n): super().__init__(); self.n = n
    def read(self, k, default=None):
        if k not in self: return default
        self.move_to_end(k); return self[k]
    def write(self, k, v):
        self[k] = v; self.move_to_end(k)
        if len(self) > self.n: self.popitem(last=False)
c = LRU(2); c.write("a", 1); c.write("b", 2); c.read("a"); c.write("c", 3); print(list(c))
```

## LFU: the rarest goes

LRU has a weakness: someone goes through a million entries once, and everything useful is gone. **LFU** counts uses and throws out the rarest. In constant time: a list per count, and a note of the smallest count.

```py run Least frequently used
from collections import OrderedDict, defaultdict
class LFU:
    def __init__(self, n): self.n, self.value, self.count, self.by, self.low = n, {}, {}, defaultdict(OrderedDict), 0
    def _touch(self, k):
        c = self.count[k]; del self.by[c][k]
        if c == self.low and not self.by[c]: self.low += 1
        self.count[k] = c + 1; self.by[c + 1][k] = None
    def get(self, k):
        if k not in self.value: return None
        self._touch(k); return self.value[k]
    def put(self, k, v):
        if k in self.value: self.value[k] = v; self._touch(k); return
        if len(self.value) == self.n:
            old, _ = self.by[self.low].popitem(last=False); del self.value[old], self.count[old]
        self.value[k], self.count[k], self.low = v, 1, 1; self.by[1][k] = None
c = LFU(2); c.put("a", 1); c.put("b", 2); c.get("a"); c.get("a"); c.get("b"); c.put("c", 3)
print(c.get("a"), c.get("b"), c.get("c"))
```

## Going further

- **Time limit:** store an expiry time and check it when reading. Clean up now and then.
- **Threads:** a lock around everything. For high load, divide into 16 parts with a lock each (*striping*).
- **Really good:** W-TinyLFU, as in the Java library Caffeine, combines recent and frequent.
- **Over several servers:** that is [Redis](#caching) with `maxmemory-policy allkeys-lru`.

!!! A hash table finds, a linked list orders. Guards at both ends make the code simple.

?? Why doubly linked?
- To read backwards
+ To remove a node from the middle at once, you need its predecessor
- It saves memory
>> With a single link, you'd have to search from the start for the one before, and that takes time that grows with the list.

@src LeetCode 146: LRU cache | https://leetcode.com/problems/lru-cache/
@src Caffeine: Efficiency | https://github.com/ben-manes/caffeine/wiki/Efficiency

=== lld-vending-machine | Design a vending machine | 2 | lld-method, uml

Put in coins, choose, receive the goods and change. The appeal lies in the *phases*: in each, other things are allowed. This is a task for a state machine.

## The questions

- Coins only? *Yes. Cards later.*
- Change? *Yes, from the coins inside. If it can't give change, it refuses.*
- Cancel? *At any time before the goods are given out.*

## States

@diagram vending | What is allowed when

## The code

```py run States as objects
from collections import Counter

class Refused(Exception): pass

class Idle:
    def insert(self, m, coin): m.paid.append(coin); m.state = HasMoney()
    def choose(self, m, code): raise Refused("insert money first")
    def cancel(self, m): return []
class HasMoney:
    def insert(self, m, coin): m.paid.append(coin)
    def cancel(self, m):
        back, m.paid, m.state = m.paid, [], Idle()
        return back
    def choose(self, m, code):
        name, price, left = m.shelf.get(code) or (None, 0, 0)
        if not left: raise Refused(f"{code} is sold out")
        if sum(m.paid) < price: raise Refused(f"{price - sum(m.paid)} cents missing")
        coins = m.coins + Counter(m.paid)
        change = make_change(sum(m.paid) - price, coins)
        if change is None: raise Refused("can't give change")
        m.coins = coins - Counter(change)                     # only now does anything change
        m.shelf[code] = (name, price, left - 1)
        m.paid, m.state = [], Idle()
        return name, change

def make_change(amount, coins):
    best = {0: []}                                            # amount → fewest coins, with a limited supply
    for value in sorted(coins, reverse=True):
        for _ in range(coins[value]):
            for a in sorted(best, reverse=True):
                b = a + value
                if b <= amount and (b not in best or len(best[a]) + 1 < len(best[b])): best[b] = best[a] + [value]
    return best.get(amount)

class Machine:
    def __init__(self, shelf, coins): self.shelf, self.coins, self.paid, self.state = shelf, Counter(coins), [], Idle()
    def insert(self, coin):
        if coin not in (5, 10, 20, 50, 100, 200): raise Refused("unknown coin")
        self.state.insert(self, coin)
    def choose(self, code): return self.state.choose(self, code)
    def cancel(self): return self.state.cancel(self)

m = Machine({"A1": ("Tea", 130, 1), "A2": ("Water", 90, 5)}, {20: 3, 50: 1})
def attempt(f, *a):
    try: print(f(*a))
    except Refused as e: print("refused:", e)
attempt(m.choose, "A1")
m.insert(100); attempt(m.choose, "A1")
m.insert(100); attempt(m.choose, "A1")
m.insert(100); attempt(m.choose, "A1"); attempt(m.cancel)
```

The third attempt had 200 cents, and 70 were given back as 50 + 20.

## Why like this?

- **Check everything, then change everything.** If change isn't possible, nothing has happened yet. It's a small transaction.
- Change with **limited** coins is a real little algorithm. The greedy way, "always the largest", fails: for 60 with coins 50, 20, 20, 20, it takes 50 and gets stuck. Three twenties would have worked.
- Each state contains only what is possible in it. A new state such as "maintenance" is a new class.

## Is it too much?

With two states, `if self.paid:` would do as well. The state pattern pays off from three or four states with different behaviour. In an interview, say that you know both, and why you choose one.

!!! Give each phase its own object. Check first, change afterwards. Change with limited coins needs more than greedy.

?? The machine can't give change. When must it notice?
- After giving out the goods
+ Before anything is changed
- It doesn't matter
>> Otherwise the drink is gone and the customer's money too, and it would have to undo everything.

@src Refactoring.Guru: State | https://refactoring.guru/design-patterns/state
@src Awesome Low Level Design: Vending machine | https://github.com/ashishps1/awesome-low-level-design/blob/main/problems/vending-machine.md

=== lld-elevator | Design a lift | 3 | lld-method, heaps

A lift is a small [scheduler](#scheduling). Whom do you collect first, so that nobody waits forever and it doesn't drive back and forth?

## The questions

- How many lifts, how many floors? *One first, then several.*
- What is known outside? *Only "up" or "down". Inside, the destination floor.*
- Goal? *Short waiting time, and nobody is forgotten.*

## Which order?

- **First come, first served:** fair, and drives senselessly back and forth.
- **Nearest first:** efficient, but someone on the 40th floor may wait forever.
- **SCAN:** keep going in one direction and collect everybody who wants the same way. Then turn round. Hard disks did the same.

@diagram elevator | Up first, then down

## The code

```py run One lift with SCAN
import bisect

class Lift:
    def __init__(self, floor=0): self.floor, self.dir, self.up, self.down, self.log = floor, 0, [], [], []

    def request(self, floor, direction=None):
        """direction: 1 or -1 from outside, None from inside"""
        if direction is None: direction = 1 if floor > self.floor else -1
        stops = self.up if direction == 1 else self.down
        if floor not in stops: bisect.insort(stops, floor)

    def _next(self):
        ahead_up = [f for f in self.up if f >= self.floor]; ahead_down = [f for f in self.down if f <= self.floor]
        if self.dir >= 0:
            if ahead_up: return ahead_up[0], self.up
            if self.down: return self.down[-1], self.down          # turn at the highest that wants down
            if self.up: return self.up[0], self.up
        else:
            if ahead_down: return ahead_down[-1], self.down
            if self.up: return self.up[0], self.up
            if self.down: return self.down[-1], self.down
        return None, None

    def step(self):
        """one floor, or one stop"""
        target, stops = self._next()
        if target is None: self.dir = 0; return False
        if target == self.floor:
            stops.remove(target); self.dir = 1 if stops is self.up else -1; self.log.append(self.floor)
        else: self.floor += 1 if target > self.floor else -1
        return True

lift = Lift(floor=3)
for f, d in [(5, 1), (1, 1), (8, -1), (6, -1)]: lift.request(f, d)
lift.request(9)                                                    # someone inside
moves = 0
while lift.step(): moves += 1
print("stops:", lift.log, "in", moves - len(lift.log), "floors")
```

It goes up to 5 and 9, takes 8 and 6 on the way down, and fetches the one on 1 at the end.

## Several lifts

A **dispatcher** chooses who goes. The rule is a strategy, for example *estimated time to arrive*:

```py run Who's coming?
def cost(lift_floor, lift_dir, floor, direction, top=20):
    if lift_dir == 0: return abs(lift_floor - floor)
    on_the_way = (floor - lift_floor) * lift_dir >= 0 and direction == lift_dir
    return abs(lift_floor - floor) if on_the_way else 2 * top - abs(lift_floor - floor)
lifts = {"A": (4, 1), "B": (10, -1), "C": (9, 0)}
want = (7, 1)
print({n: cost(f, d, *want) for n, (f, d) in lifts.items()}, "→", min(lifts, key=lambda n: cost(*lifts[n], *want)))
```

In tall buildings, you choose your floor *before* entering, so that people with the same destination travel together (**destination dispatch**).

## Good to mention

- Doors, weight and emergency stop are states of their own, with priority over everything.
- The control of a real lift is [safety-critical](#testing). The clever choice sits on top and may never switch off the safety below.
- In the morning, everybody goes up from the ground floor. Empty lifts should wait there.
- `step()` instead of real time makes the simulation testable.

!!! Continue in one direction, then turn. The choice between several lifts is a strategy with a cost function.

?? Why not always go to the nearest floor?
- It's harder to program
+ Someone far away might never be fetched while new requests keep coming nearby
- Lifts can't turn round
>> That is starvation. SCAN reaches everybody at the latest after one round trip.

@src Hello Interview: Elevator | https://www.hellointerview.com/learn/low-level-design/problem-breakdowns/elevator
@src OSTEP: Hard disk drives, disk scheduling | https://pages.cs.wisc.edu/~remzi/OSTEP/file-disks.pdf

=== lld-splitwise | Design a bill-splitting app | 2 | lld-method, graphs

Friends travel together. One pays the hotel, one the meal, one the train. In the end: who gives how much to whom, with as few payments as possible?

## The questions

- How is it split? *Equally, by exact amounts, by per cent.*
- What about 10 euros for three people? *Nothing may be lost.*
- Several currencies? *Not now.*

## The heart: balances

You needn't store who owes whom. One number per person is enough: *paid minus used*. The sum over all is always zero. That's the invariant.

## The code

```py run Split, add up, settle
import heapq
from collections import Counter

def equally(cents, people):
    base, rest = divmod(cents, len(people))
    return {p: base + (i < rest) for i, p in enumerate(people)}          # the odd cents go to the first
def by_percent(cents, percent):
    assert sum(percent.values()) == 100
    out = {p: cents * x // 100 for p, x in percent.items()}
    for p in list(out)[:cents - sum(out.values())]: out[p] += 1
    return out

class Group:
    def __init__(self): self.balance, self.history = Counter(), []
    def expense(self, payer, cents, shares, what):
        if sum(shares.values()) != cents: raise ValueError("the shares don't add up")
        self.balance[payer] += cents
        for p, s in shares.items(): self.balance[p] -= s
        self.history.append((what, payer, cents, shares))
        assert sum(self.balance.values()) == 0
    def settle(self):
        """largest debtor pays largest creditor"""
        owed = [(-b, p) for p, b in self.balance.items() if b > 0]
        owes = [(b, p) for p, b in self.balance.items() if b < 0]
        heapq.heapify(owed); heapq.heapify(owes); out = []
        while owed and owes:
            (c, creditor), (d, debtor) = heapq.heappop(owed), heapq.heappop(owes)
            x = min(-c, -d); out.append(f"{debtor} → {creditor}: {x / 100:.2f}")
            if -c > x: heapq.heappush(owed, (c + x, creditor))
            if -d > x: heapq.heappush(owes, (d + x, debtor))
        return out

print(equally(1000, ["ada", "bo", "cy"]))
g = Group()
g.expense("ada", 30000, equally(30000, ["ada", "bo", "cy", "di"]), "hotel")
g.expense("bo", 8000, equally(8000, ["ada", "bo", "cy", "di"]), "dinner")
g.expense("cy", 5000, by_percent(5000, {"cy": 50, "di": 50}), "train")
print(dict(g.balance)); print(*g.settle(), sep="\n")
```

## Why like this?

- **Whole cents**, and the rest of a division is distributed. 1,000 cents for three gives 334, 333, 333.
- The kind of splitting is a **function**. A new kind doesn't change the group.
- At most *n* − 1 payments: each payment brings at least one person to zero.
- Is it always the *smallest* number? No. The real minimum is [NP-hard](#hard-problems): you'd have to find groups that cancel out among themselves. For ten friends, the greedy way is excellent. Saying this is worth a lot.

## Going further

- **History:** never change an expense; add a correction. That's how bookkeeping has worked for 500 years. You can work the balances out again from the history at any time ([event sourcing](#events-and-cqrs)).
- **At the same time:** two add an expense together. In the database: insert the expense and change the balances in one transaction.
- **Currencies:** one balance per currency, and convert only when settling.

!!! One number per person, a sum that is always zero, whole cents with a distributed rest.

?? Why is one balance per person enough, instead of a table of who owes whom?
+ To settle, only the total difference matters, not which expense it came from
- To save memory
- Because friends don't argue
>> If Bo owes Ada 5 and Cy owes Bo 5, Cy can pay Ada directly. The balances show it at once.

@src Awesome Low Level Design: Splitwise | https://github.com/ashishps1/awesome-low-level-design/blob/main/problems/splitwise.md
@src Splitwise: Simplify debts | https://blog.splitwise.com/2012/09/14/debts-made-simple/

=== lld-chess | Design a chess game | 3 | lld-method, oop-basics

Six kinds of pieces, special moves, check. The test is where you put the rules, so that they don't end in one enormous `if`.

## The questions

- Two people at one computer, or online? *First only the rules.*
- All rules? *Moves, capture, check, checkmate. Castling and en passant as an extension.*

## Who knows what?

- A **piece** knows how it moves, but not whether its king is then in check.
- The **board** knows who is where.
- The **game** knows whose turn it is, history and end.

@diagram chess | Three layers of rules

## The code

Many pieces differ only in directions and reach. So data instead of classes:

```py run Moves, check and checkmate
STRAIGHT, DIAGONAL = [(0, 1), (0, -1), (1, 0), (-1, 0)], [(1, 1), (1, -1), (-1, 1), (-1, -1)]
KNIGHT = [(a, b) for a in (-2, -1, 1, 2) for b in (-2, -1, 1, 2) if abs(a) != abs(b)]
MOVES = {"r": (STRAIGHT, 8), "b": (DIAGONAL, 8), "q": (STRAIGHT + DIAGONAL, 8), "k": (STRAIGHT + DIAGONAL, 1), "n": (KNIGHT, 1)}
white = str.isupper

class Board:
    def __init__(self, fen):
        self.at = {}
        for r, row in enumerate(fen.split("/")):
            c = 0
            for ch in row:
                if ch.isdigit(): c += int(ch)
                else: self.at[c, 7 - r] = ch; c += 1

    def reach(self, sq):
        """where could this piece go, without regard to check?"""
        p, (x, y) = self.at[sq], sq
        if p.lower() == "p":
            d = 1 if white(p) else -1
            if (x, y + d) not in self.at and 0 <= y + d < 8:
                yield x, y + d
                if y == (1 if white(p) else 6) and (x, y + 2 * d) not in self.at: yield x, y + 2 * d
            yield from ((x + s, y + d) for s in (-1, 1) if (x + s, y + d) in self.at and white(self.at[x + s, y + d]) != white(p))
            return
        directions, far = MOVES[p.lower()]
        for dx, dy in directions:
            for n in range(1, far + 1):
                to = x + dx * n, y + dy * n
                if not (0 <= to[0] < 8 and 0 <= to[1] < 8): break
                if to in self.at:
                    if white(self.at[to]) != white(p): yield to
                    break
                yield to

    def in_check(self, is_white):
        king = next(s for s, p in self.at.items() if p == ("K" if is_white else "k"))
        return any(king in self.reach(s) for s, p in list(self.at.items()) if white(p) != is_white)

    def legal(self, is_white):
        for a in [s for s, p in self.at.items() if white(p) == is_white]:
            for b in list(self.reach(a)):
                before = dict(self.at); self.at[b] = self.at.pop(a)       # try it
                ok = not self.in_check(is_white); self.at = before        # take it back
                if ok: yield a, b

    def status(self, is_white):
        if any(self.legal(is_white)): return "check" if self.in_check(is_white) else "playing"
        return "checkmate" if self.in_check(is_white) else "stalemate"

start = Board("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR")
print("first moves:", len(list(start.legal(True))))
print(Board("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR").status(True), "(fool's mate)")
print(Board("7k/5Q2/6K1/8/8/8/8/8").status(False))
```

Twenty first moves: that is the known, correct number. Such **reference numbers** ("perft") are the best test for a chess program.

## Why like this?

- "May this move be made?" is answered by **trying it**: make the move, look for check, take it back. That's simpler than any special rule.
- Rook, bishop, queen, king and knight are one line of data each. Five classes with nearly the same code would be worse.
- `reach` and `legal` are separate, because the check test itself needs `reach`. If it asked for legal moves, it would call itself forever.

## Going further

- **Undo, replay:** moves as [commands](#behavioural-patterns) in a list.
- **Castling, en passant** depend on the *history*, not only on the position. So they belong to the game, which knows the last moves.
- **Online:** the server checks every move. The client only shows. For the clock, the server's time counts.
- **Computer opponent:** minimax with alpha-beta over exactly this interface.

!!! Put rules where their knowledge is: the piece, the board, the game. Describe similar things with data, and test against known numbers.

?? Why does the check test use `reach` and not `legal`?
- It is shorter
+ `legal` itself asks about check, so it would never end
- Because of the pawns
>> A pinned piece may not move, but it still gives check. That's why `reach` is right in content as well.

@src Chess Programming Wiki: Perft results | https://www.chessprogramming.org/Perft_Results
@src Hello Interview: Low level design problem breakdowns | https://www.hellointerview.com/learn/low-level-design/in-a-hurry/introduction

=== lld-booking | Design seat booking | 3 | lld-method, transactions

A cinema with 200 seats and a thousand people clicking at the same time. The classes are simple. What counts is that no seat is sold twice, and none stays blocked forever.

## The questions

- When is a seat taken? *When chosen, for five minutes. Bought after payment.*
- What if somebody doesn't pay? *Free again after five minutes.*
- Several seats? *All or none.*

## The life of a seat

@diagram seat | Free, held, sold

A hold has an **expiry time**. Nobody has to clear it away: an expired hold counts as free.

## The code

```py run Hold, pay, expire
import itertools, threading
class Unavailable(Exception): pass

class Show:
    HOLD = 300
    def __init__(self, seats): self.seats, self.holds, self.ids, self.lock = {s: None for s in seats}, {}, itertools.count(1), threading.Lock()

    def _free(self, seat, now):
        h = self.seats[seat]
        return h is None or (h != "sold" and self.holds[h][1] <= now)

    def hold(self, user, wanted, now):
        with self.lock:
            taken = [s for s in wanted if not self._free(s, now)]
            if taken: raise Unavailable(f"{taken} taken")                 # all or none
            h = next(self.ids); self.holds[h] = (user, now + self.HOLD, tuple(wanted))
            for s in wanted: self.seats[s] = h
            return h

    def pay(self, h, user, now, charge):
        with self.lock:
            owner, until, wanted = self.holds.get(h, (None, 0, ()))
            if owner != user: raise Unavailable("not your hold")
            if all(self.seats[s] == "sold" for s in wanted): return "already paid"      # repeated request
            if until <= now or any(self.seats[s] != h for s in wanted): raise Unavailable("the hold has expired")
            if not charge(key=f"hold-{h}"): raise Unavailable("payment declined")
            for s in wanted: self.seats[s] = "sold"
            return "enjoy the film"

show = Show(["A1", "A2", "A3"])
def attempt(f, *a, **k):
    try: return f(*a, **k)
    except Unavailable as e: return f"no: {e}"
ok = lambda key: True
h = show.hold("ada", ["A1", "A2"], now=0)
print(attempt(show.hold, "bo", ["A2", "A3"], now=10))
print(attempt(show.pay, h, "ada", 400, ok))
h2 = show.hold("bo", ["A2", "A3"], now=400)
print(attempt(show.pay, h2, "bo", 420, ok), "|", attempt(show.pay, h2, "bo", 421, ok))

race, wins = Show(["A1"]), []
def click(n):
    if isinstance(attempt(race.hold, n, ["A1"], 0), int): wins.append(n)
ts = [threading.Thread(target=click, args=(i,)) for i in range(100)]; [t.start() for t in ts]; [t.join() for t in ts]
print("100 clicks on one seat,", len(wins), "winner")
```

## In the database

Real systems have several servers, so the decision is made in the database:

```sql
UPDATE seat SET hold_id = $1, held_until = now() + interval '5 minutes'
WHERE show_id = $2 AND label = ANY($3)
  AND sold = false AND (held_until IS NULL OR held_until < now());
-- as many rows as wanted? COMMIT. Fewer? ROLLBACK.
```

Two people who take A1+A2 and A2+A1 can block each other. Lock in a fixed order (`SELECT … ORDER BY label FOR UPDATE`).

## The hard part: payment

In the example, the payment runs under the lock. In a real system, **never**: it takes seconds. So:

1. State `paying`, a little longer than the hold.
2. Call the payment provider outside the transaction, with an [idempotency key](#idempotency).
3. Success: `sold`. Failure: free.
4. No answer? Ask the provider before you free the seat. If the payment arrives after all and the seat is gone, refund automatically.

## Going further

- A thousand people for one concert: a waiting room in front. See [ticket sales](#design-ticketing).
- Don't leave a single seat in the middle: a rule as a strategy when choosing.
- Show the plan live: seats taken by others through SSE, though only the hold decides.

!!! Hold with an expiry time, all or none, decide in one step in the database, never pay inside a transaction.

?? Why do holds expire by time, instead of a job freeing them?
- Jobs are expensive
+ It works even if the job is late or fails, because everyone compares the time
- It looks nicer
>> The truth lies in the data. A job may tidy up, but nothing depends on it.

@src Awesome Low Level Design: Movie ticket booking | https://github.com/ashishps1/awesome-low-level-design/blob/main/problems/movie-ticket-booking-system.md
@src Hello Interview: Ticketmaster | https://www.hellointerview.com/learn/system-design/problem-breakdowns/ticketmaster

=== lld-logger | Design a logging library | 2 | lld-method, structural-patterns

Everybody uses one, few have thought about how it's made. A good exercise in small interfaces that fit together.

## The questions

- Levels? *debug, info, warning, error.*
- Where to? *Console, file, network, several at once, each with its own level.*
- May it slow the program down? *No. And it may never bring it down.*

## The design

@diagram logger | A message on its way

- `Logger`: what the program sees. Creates a record.
- `Filter`: let it through?
- `Formatter`: record to text.
- `Sink`: text to somewhere.

Each has **one** method. That's why they can be combined freely.

## The code

```py run Levels, formats, targets, in the background
import json, queue, threading
LEVELS = {"debug": 10, "info": 20, "warning": 30, "error": 40}

as_text = lambda r: f"{r['level'].upper():7} {r['msg']} " + " ".join(f"{k}={v}" for k, v in r.items() if k not in ("level", "msg"))
as_json = json.dumps

class Sink:
    def __init__(self, write, fmt, level="debug"): self.write, self.fmt, self.level = write, fmt, LEVELS[level]
    def handle(self, r):
        if LEVELS[r["level"]] >= self.level: self.write(self.fmt(r))

class Logger:
    SECRET = {"password", "token", "card"}
    def __init__(self, sinks, size=1000, context=None, _shared=None):
        self.context = context or {}
        if _shared: self.q, self.stats = _shared; return
        self.q, self.stats = queue.Queue(size), {"dropped": 0}
        def work():
            while (r := self.q.get()) is not None:
                for s in sinks:
                    try: s.handle(r)
                    except Exception: self.stats["dropped"] += 1       # a broken target never stops the program
                self.q.task_done()
        threading.Thread(target=work, daemon=True).start()
    def bind(self, **more): return Logger(None, context={**self.context, **more}, _shared=(self.q, self.stats))
    def log(self, level, msg, **fields):
        r = {"level": level, "msg": msg, **self.context, **fields}
        for k in self.SECRET & r.keys(): r[k] = "***"
        try: self.q.put_nowait(r)                                      # never wait
        except queue.Full: self.stats["dropped"] += 1
    def info(self, msg, **f): self.log("info", msg, **f)
    def error(self, msg, **f): self.log("error", msg, **f)

console, file = [], []
log = Logger([Sink(console.append, as_text), Sink(file.append, as_json, level="error")])
request = log.bind(request_id="r7")
request.info("login", user="ada", password="tea123")
request.error("payment failed", order=42)
log.q.join()
print(*console, sep="\n"); print("file:", *file)
```

## Why like this?

- **`bind`** creates a logger that writes the request id every time by itself. Nobody can forget it.
- **Background thread:** the program only puts something in the queue. What happens when it's full? *Drop and count.* The alternative, *wait*, would make a slow disk stop the shop. For audit logs, you'd choose waiting.
- **Secrets** are removed in one central place.
- Fields rather than sentences, so machines can [search](#observability).

## Going further

- Before the program ends: empty the queue, or the last lines are missing. Those are the ones you'd need after a crash. Many send errors directly.
- Files: start a new one by size or day, delete old ones.
- Very many messages: write only a **sample** of `info`, but all errors.
- `log.debug("state", x=expensive())` calculates even if debug is off. Allow a function: `lambda: expensive()`.

!!! Small parts with one method, a queue that never blocks, secrets removed centrally, context bound to the logger.

?? The queue is full. What should an ordinary logger do?
- Wait until there's room
+ Drop the message and count how many were dropped
- End the program
>> Logs serve the program, not the other way round. The counter shows that something is missing.

@src Python docs: Logging cookbook | https://docs.python.org/3/howto/logging-cookbook.html
@src structlog: Why | https://www.structlog.org/en/stable/why.html

=== lld-file-system | Design an in-memory file system | 2 | structural-patterns, search-trees

`mkdir`, `write`, `ls`, `find`, `mv`. A tree with rules, and the best practice for the composite pattern.

## The questions

- Paths? *Absolute, `/a/b`.*
- Searching? *By name and by size, combined.*
- Permissions, links? *Out of scope.*

## The design

A `Folder` contains nodes, and a node is a `File` or a `Folder`. Whoever asks for the size needn't know which one it is.

```py run A small file system
from fnmatch import fnmatch

class Node:
    def __init__(self, name): self.name, self.parent = name, None
    def path(self): return "" if self.parent is None else f"{self.parent.path()}/{self.name}"
class File(Node):
    def __init__(self, name, data=""): super().__init__(name); self.data = data
    def size(self): return len(self.data)
    def walk(self): yield self
class Folder(Node):
    def __init__(self, name): super().__init__(name); self.children = {}
    def add(self, node):
        if node.name in self.children: raise FileExistsError(node.name)
        self.children[node.name] = node; node.parent = self
    def size(self): return sum(c.size() for c in self.children.values())
    def walk(self):
        yield self
        for name in sorted(self.children): yield from self.children[name].walk()

class FileSystem:
    def __init__(self): self.root = Folder("")
    def _find(self, path):
        node = self.root
        for part in filter(None, path.split("/")):
            if not isinstance(node, Folder): raise NotADirectoryError(node.path())
            if part not in node.children: raise FileNotFoundError(path)
            node = node.children[part]
        return node
    def _split(self, path): folder, _, name = path.rstrip("/").rpartition("/"); return self._find(folder), name
    def mkdir(self, path):
        node = self.root
        for part in filter(None, path.split("/")):
            if part not in node.children: node.add(Folder(part))
            node = node.children[part]
    def write(self, path, data):
        folder, name = self._split(path)
        if name in folder.children: folder.children[name].data = data
        else: folder.add(File(name, data))
    def move(self, src, dst):
        node, target = self._find(src), self._find(dst)
        n = target
        while n:                                                  # not into itself
            if n is node: raise ValueError("can't move a folder into itself")
            n = n.parent
        if node.name in target.children: raise FileExistsError(node.name)      # check before changing anything
        del node.parent.children[node.name]; target.add(node)
    def search(self, path, *rules): return [n.path() for n in self._find(path).walk() if all(r(n) for r in rules)]

name = lambda pattern: lambda n: fnmatch(n.name, pattern)
larger = lambda size: lambda n: isinstance(n, File) and n.size() > size

fs = FileSystem(); fs.mkdir("/home/ada"); fs.mkdir("/tmp")
fs.write("/home/ada/notes.txt", "buy tea"); fs.write("/home/ada/book.txt", "x" * 5000); fs.write("/tmp/a.log", "z" * 300)
print(fs.root.size(), fs.search("/", name("*.txt"), larger(100)))
fs.move("/tmp", "/home/ada"); print(fs.search("/", name("*.log")))
try: fs.move("/home", "/home/ada")
except ValueError as e: print(e)
```

## Why like this?

- **Composite:** `size` and `walk` work for both. There's no `if isinstance` in the search.
- **Rules as functions** that can be combined freely. A new filter is one line. With "or" and "not", this becomes the *specification* pattern.
- `path()` is worked out from the parent, not stored. After `move`, all paths are right by themselves.
- The case that breaks most solutions: moving a folder **into itself**. The whole branch would be cut off from the tree.

## Going further

- `size` of a large tree goes through everything. Remember it in each folder, and when something changes, correct it upwards along the parents.
- **Links:** then it's no longer a tree but a graph, and `walk` must notice circles.
- **Snapshots:** never change nodes; copy the path to the root (*copy on write*). ZFS and Git work this way.

!!! Files and folders share an interface. Rules are functions, paths are worked out, and check before you change.

?? What goes wrong if you allow moving `/home` to `/home/ada`?
- The name is used twice
+ The branch hangs on itself and can't be reached from the root any more
- Nothing
>> The tree would get a circle, and `walk` from there would never end. So look at all parents of the target.

@src Refactoring.Guru: Composite | https://refactoring.guru/design-patterns/composite
@src LeetCode 588: Design in-memory file system | https://leetcode.com/problems/design-in-memory-file-system/

=== lld-task-scheduler | Design a job scheduler | 3 | heaps, concurrency-patterns

"Run this in ten seconds, that every minute, and that after those two." Every larger program needs it, and it combines a heap, threads and time.

## The questions

- Once, repeated, with dependencies? *Once and repeated. Dependencies as an extension.*
- What if a job fails? *Try again with pauses.*
- What if a job takes longer than its interval? *Don't start it twice at the same time.*

## The idea

Don't check all jobs every second. A **heap** keeps the next one on top. A thread sleeps until exactly then, or until an earlier one comes in.

@diagram scheduler | Sleep until the next one

## The code

To be able to test it, the core has no thread and no clock. Someone tells it what time it is.

```py run The core, testable
import heapq, itertools

class Scheduler:
    def __init__(self): self.heap, self.ids, self.cancelled = [], itertools.count(), set()

    def add(self, fn, at, every=None, retries=3):
        id_ = next(self.ids)
        heapq.heappush(self.heap, (at, id_, fn, every, retries, 0))
        return id_
    def cancel(self, id_): self.cancelled.add(id_)                       # removed when its turn comes
    def next_time(self): return self.heap[0][0] if self.heap else None

    def run_due(self, now):
        while self.heap and self.heap[0][0] <= now:
            at, id_, fn, every, retries, tried = heapq.heappop(self.heap)
            if id_ in self.cancelled: self.cancelled.discard(id_); continue
            try: fn()
            except Exception as e:
                if tried < retries:
                    heapq.heappush(self.heap, (now + 2 ** tried, id_, fn, every, retries, tried + 1)); continue
                print(f"  {now:>3}s gave up: {e}")
            if every:
                missed = max(0, (now - at) // every)
                heapq.heappush(self.heap, (at + (missed + 1) * every, id_, fn, every, retries, 0))    # on the beat, don't catch up

s, log, now = Scheduler(), [], 0
note = lambda text: lambda: log.append(f"{now}s {text}")
s.add(note("once"), at=5); tick = s.add(note("tick"), at=0, every=10)
attempts = iter([1, 1, 0])
def shaky():
    if next(attempts): raise RuntimeError("no network")
    log.append(f"{now}s shaky worked")
s.add(shaky, at=3)
while (t := s.next_time()) is not None and t <= 30: now = t; s.run_due(now)
s.cancel(tick); now = 40; s.run_due(now)
print(log)
```

The shaky job failed at 3 s, tried again after 1 s, then after 2 s, and succeeded at 6 s.

## Around it: threads

```py run Wake up at the right moment
import heapq, threading, time
class Timer:
    def __init__(self): self.heap, self.cv, self.n = [], threading.Condition(), 0; threading.Thread(target=self._loop, daemon=True).start()
    def after(self, seconds, fn):
        with self.cv: self.n += 1; heapq.heappush(self.heap, (time.monotonic() + seconds, self.n, fn)); self.cv.notify()
    def _loop(self):
        while True:
            with self.cv:
                while not self.heap or self.heap[0][0] > time.monotonic():
                    self.cv.wait(self.heap[0][0] - time.monotonic() if self.heap else None)
                _, _, fn = heapq.heappop(self.heap)
            fn()                                                   # outside the lock; in real life: to a pool
out, done = [], threading.Event()
t = Timer(); t.after(0.06, lambda: (out.append("late"), done.set())); t.after(0.02, lambda: out.append("early"))
done.wait(2); print(out)
```

`notify` wakes the thread if a new, earlier job comes in. `time.monotonic()` never jumps back. The normal clock can.

## Dependencies

"After A and B" is a [topological order](#graph-algorithms): count the open predecessors, and start what reaches zero. That's how build tools and Airflow work.

## On several servers

Now each job should run on *one* of them. A table with `run_at` and `FOR UPDATE SKIP LOCKED`, as in [background jobs](#background-jobs), goes a long way. The large version is in [Design a job scheduler](#design-job-scheduler).

!!! A heap with the next one on top, sleep until then, time from outside, and don't catch up on missed beats without thinking.

?? The computer slept for an hour. A job "every minute" is due. What should usually happen?
- Run it 60 times
+ Run it once, then continue on the beat
- Never again
>> Catching up 60 times seldom helps and often hurts. But ask: for a billing job, the answer can be different.

@src Python docs: sched, event scheduler | https://docs.python.org/3/library/sched.html
@src LeetCode 621: Task scheduler | https://leetcode.com/problems/task-scheduler/
