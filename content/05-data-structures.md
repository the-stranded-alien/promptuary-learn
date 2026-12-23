%% Data structures | Computer science | coral | Ways to arrange data so that the question you ask most is quick to answer. Each one built from scratch.

=== big-o | Big O: how cost grows | 1 | collections, thinking-in-steps

Two programs give the same answer. With a hundred items both are instant. With a million, one takes a second and the other takes a week. Big O notation says which is which before you wait.

## Count steps, not seconds

Seconds depend on the machine. What stays is how the work **grows** with the size of the input, $n$. Ask: *if the input doubles, what happens to the work?*

| Written | Name | Doubling the input | Example |
|---|---|---|---|
| $O(1)$ | constant | no change | read `list[i]`, look in a dictionary |
| $O(\log n)$ | logarithmic | one step more | binary search |
| $O(n)$ | linear | doubles | go through a list |
| $O(n \log n)$ | | a little more than doubles | good sorting |
| $O(n^2)$ | quadratic | four times | compare every pair |
| $O(2^n)$ | exponential | squared | try all subsets |

@chart growth | Steps for a growing input

```py run Count the steps of two solutions
def pair_slow(nums, target):
    steps = 0
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            steps += 1
            if nums[i] + nums[j] == target: return steps
    return steps

def pair_fast(nums, target):
    seen, steps = set(), 0
    for n in nums:
        steps += 1
        if target - n in seen: return steps
        seen.add(n)
    return steps

for n in (100, 1000, 4000):
    nums = list(range(n))
    print(f"n = {n:5}: {pair_slow(nums, -1):>9,} steps against {pair_fast(nums, -1):,}")
```

## The rules

1. **Drop constants.** $3n + 20$ is $O(n)$. We care about the shape of the curve.
2. **Keep the largest term.** $n^2 + 1000n$ is $O(n^2)$.
3. **One after the other adds, nested multiplies.** Two loops in a row are $O(n)$, one inside the other $O(n^2)$.
4. **Different inputs keep different names.** For every user, for every product: $O(u \cdot p)$.

## Hidden loops

```py Looks like one loop
def unique(items):
    result = []
    for x in items:
        if x not in result:      # walks through result each time
            result.append(x)
    return result
```

`in` on a list is a loop. So is `list.insert(0, x)`, slicing, `max`, and a database query in a template. The function above is $O(n^2)$.

## Worst, average, amortised

- **Worst case:** the promise you can rely on.
- **Average case:** over typical inputs. Hash tables are $O(1)$ on average and $O(n)$ at worst.
- **Amortised:** an expensive step now and then, spread over many cheap ones. Appending to a list is an example, as the [next lesson](#arrays) shows.

Memory counts too: "$O(n)$ space" means that the extra memory grows with the input. Often you can buy time with memory, as `pair_fast` does.

## When not to care

For twenty items, choose what is easiest to read. Constants matter in practice as well: an $O(n)$ walk through an array can beat a clever $O(\log n)$ structure for a few hundred items, because it is kind to the [cache](#memory-hierarchy).

!!! Ask what happens when the input doubles. Look for loops inside loops, including the hidden ones.

?? A function sorts a list, then goes through it once. What is its cost?
- `O(n²)`
+ `O(n log n)`
- `O(n)`
>> Sorting is $n \log n$, the walk is $n$. They come one after the other, so you add and keep the larger.

?? For 1,000 items a quadratic program takes 1 second. How long for 100,000?
- 100 seconds
+ Nearly 3 hours
- 1,000 seconds
>> The input is 100 times larger, so the work is 100² = 10,000 times larger: 10,000 seconds.

@src MIT 6.006: Introduction to Algorithms | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
@src Big-O Cheat Sheet | https://www.bigocheatsheet.com/
@src Python wiki: Time complexity of the built-in types | https://wiki.python.org/moin/TimeComplexity

=== arrays | Arrays and growing lists | 1 | big-o

An array is a row of equal boxes in memory. It is the simplest structure, the fastest in practice, and the base of most others.

## Why reading is instant

All items have the same size and sit side by side. So the address of item $i$ is `start + i × size`: one multiplication, one addition, no searching. That is $O(1)$, whether $i$ is 3 or 3 million.

The price: to insert at the front, everything must move one place. That is $O(n)$.

| Operation | Cost |
|---|---|
| Read or write at position i | $O(1)$ |
| Add at the end | $O(1)$, amortised |
| Insert or remove at the front or middle | $O(n)$ |
| Find a value, unsorted | $O(n)$ |
| Find a value, sorted | $O(\log n)$ |

## A list that grows

An array has a fixed size. Python's `list`, Java's `ArrayList` and Go's slices hide this. When full, they make a **larger** array and copy everything.

```py run Build a dynamic array
class DynamicArray:
    def __init__(self):
        self.boxes, self.size, self.copies = [None], 0, 0

    def append(self, value):
        if self.size == len(self.boxes):
            bigger = [None] * (2 * len(self.boxes))
            for i in range(self.size):
                bigger[i] = self.boxes[i]
                self.copies += 1
            self.boxes = bigger
        self.boxes[self.size] = value
        self.size += 1

a = DynamicArray()
for n in (10, 1000, 100_000):
    while a.size < n: a.append(a.size)
    print(f"{n:>7} items, room for {len(a.boxes):>7}, {a.copies / n:.2f} copies per item")
```

Doubling is the trick. The copies add up to $1 + 2 + 4 + \dots + n$, which is less than $2n$. So each append costs a constant amount *on average*: that is **amortised** $O(1)$. If the array grew by ten boxes each time instead, the total would be quadratic.

## Two dimensions

A picture of 1920 × 1080 points is one long array. The point at row `r`, column `c` is at `r * 1920 + c`. Walk along the rows, not down the columns: neighbours in a row share a cache line.

## Practical notes

- If you know the final size, reserve it at the start: `make([]int, 0, n)` in Go, `new ArrayList<>(n)` in Java.
- To take items from the front often, use a queue (`collections.deque`), not `list.pop(0)`.
- To remove many items, build a new list with the ones you keep.
- A Python list holds *references* to objects spread over the heap. `array` and NumPy hold the numbers themselves, and are many times smaller and faster.

!!! Equal boxes side by side give instant access by position. Doubling makes growing cheap. Inserting in the middle moves everything behind it.

?? Why does a dynamic array double its size and not add 100 boxes?
- Doubling uses less memory
+ With a fixed step, copying again and again makes n appends quadratic
- Computers can only allocate powers of two
>> With doubling, all copies together stay below 2n. With a fixed step, each growth copies everything, and there are n/100 of them.

@src MIT 6.006 Lecture 2: Data structures and dynamic arrays | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-2-data-structures-and-dynamic-arrays/
@src CPython source: listobject.c, how lists grow | https://github.com/python/cpython/blob/main/Objects/listobject.c

=== linked-lists | Linked lists, stacks and queues | 1 | arrays, stack-and-heap

A linked list gives up instant access to make inserting cheap. Stacks and queues are not about storage but about a promise: who comes out first.

## Linked lists

Each **node** holds a value and the address of the next node. They can be anywhere in memory.

```py run Reverse a linked list
class Node:
    def __init__(self, value, next=None): self.value, self.next = value, next

def show(node):
    out = []
    while node: out.append(str(node.value)); node = node.next
    return " → ".join(out)

def reverse(node):
    before = None
    while node:
        node.next, before, node = before, node, node.next
    return before

head = Node(1, Node(2, Node(3)))
print(show(head))
print(show(reverse(head)))
```

| | Array | Linked list |
|---|---|---|
| Read item i | $O(1)$ | $O(n)$ |
| Insert, if you are already there | $O(n)$ | $O(1)$ |
| Memory | only the values | a pointer or two for each |
| Cache | friendly | unfriendly |

In everyday code, arrays win nearly always. Linked lists shine inside other structures: a hash table with a **doubly linked list** makes an [LRU cache](#lld-lru-cache), and operating systems use them for things that move between queues.

The classic check for a loop in a list uses two pointers, one twice as fast as the other. If there is a loop, they meet. That is Floyd's tortoise and hare, with no extra memory.

## Stack: last in, first out

A pile of plates. `push` puts one on top, `pop` takes the top one. Uses: function calls, undo, going back, and anything nested.

```py run Do the brackets match?
def balanced(text):
    pairs, stack = {")": "(", "]": "[", "}": "{"}, []
    for ch in text:
        if ch in "([{": stack.append(ch)
        elif ch in pairs and (not stack or stack.pop() != pairs[ch]): return False
    return not stack

for t in ("f(a[1], {b})", "(]", "(("): print(f"{t:14}", balanced(t))
```

## Queue: first in, first out

People waiting in line. Uses: jobs, messages, visiting a graph level by level.

A queue on an array uses a **ring buffer**: when it reaches the end, it goes on at the start, with `position % size`. Python's `deque` adds and removes at both ends in $O(1)$.

```py run A fixed-size queue that wraps around
class Ring:
    def __init__(self, size): self.box, self.start, self.count = [None] * size, 0, 0
    def put(self, x):
        if self.count == len(self.box): raise OverflowError("full")
        self.box[(self.start + self.count) % len(self.box)] = x
        self.count += 1
    def get(self):
        x = self.box[self.start]
        self.start, self.count = (self.start + 1) % len(self.box), self.count - 1
        return x

q = Ring(3)
for x in "abc": q.put(x)
print(q.get(), q.get()); q.put("d"); q.put("e")
print(q.box, "next out:", q.get())
```

A queue with a limit is a healthy queue. It says "full" and makes the sender slow down. A queue without a limit hides the problem until the memory is gone. This idea, **backpressure**, returns in [streams and messaging](#message-queues).

!!! Linked lists insert cheaply and find slowly. A stack returns the newest, a queue the oldest. Give queues a limit.

?? The undo function of an editor needs which structure?
+ A stack
- A queue
- A sorted array
>> Undo reverses the most recent action first. Redo is a second stack.

@src MIT 6.006 lecture notes | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/lecture-notes/
@src Python docs: collections.deque | https://docs.python.org/3/library/collections.html#collections.deque
@src VisuAlgo: Linked list, stack and queue | https://visualgo.net/en/list

=== hash-tables | Hash tables | 1 | arrays, sets-and-functions

A hash table finds any key among millions in about one step. Dictionaries, sets, database joins, caches and compilers are built on it. If you learn one data structure well, learn this one.

## The idea

An array is instant if you know the position. So: *calculate the position from the key*.

1. A **hash function** turns the key into a large number.
2. `number % size` gives a position in an array.
3. Look there.

@diagram hash-table | Finding a key by calculating

```py run Build one
class HashTable:
    def __init__(self, size=4): self.rows, self.count = [[] for _ in range(size)], 0

    def _row(self, key): return self.rows[hash(key) % len(self.rows)]

    def set(self, key, value):
        row = self._row(key)
        for i, (k, _) in enumerate(row):
            if k == key: row[i] = (key, value); return
        row.append((key, value)); self.count += 1
        if self.count > 0.75 * len(self.rows): self._grow()

    def get(self, key):
        for k, v in self._row(key):
            if k == key: return v
        raise KeyError(key)

    def _grow(self):
        pairs = [p for row in self.rows for p in row]
        self.rows, self.count = [[] for _ in range(2 * len(self.rows))], 0
        for k, v in pairs: self.set(k, v)

t = HashTable()
for n in range(1000): t.set(n * 7, n)
print(t.get(700), len(t.rows), "rows, longest:", max(map(len, t.rows)))
```

## Collisions

Different keys can land in the same place. There are more keys than places, so it can't be avoided. Two answers:

- **Chaining:** each place holds a short list, as above. Java does it, and turns long lists into trees.
- **Open addressing:** if the place is taken, try the next one by a rule. It is kinder to the cache. Python, Go and Rust use versions of it.

## The load factor

The fuller the table, the more collisions. At about 70% full, it doubles and every key moves. So a single insert can be slow, while the average stays constant.

## What makes a good hash function

- The same key always gives the same number.
- Similar keys give very different numbers.
- It is fast.

A hash for tables is *not* a hash for security. If attackers can predict it, they send thousands of keys that all collide and turn $O(1)$ into $O(n)$. So Python and others mix in a random secret at every start. For fingerprints use SHA-256, for [passwords](#passwords) something slow on purpose.

## Rules for keys

A key must not change while it is in the table, or it will be looked for in the wrong place. That is why Python refuses lists as keys. In Java, if you define `equals`, you must define `hashCode` too: equal objects must have equal hashes.

```py run Equal must mean the same hash
class Point:
    def __init__(self, x, y): self.x, self.y = x, y
    def __eq__(self, o): return (self.x, self.y) == (o.x, o.y)
    def __hash__(self): return hash((self.x, self.y))

print(Point(1, 2) in {Point(1, 2)})
```

## What it can't do

A hash table has no order. "All keys between 100 and 200", "the next larger one" and "the smallest" need a [tree](#search-trees) or a sorted array.

!!! Calculate the position from the key. Keep the table roomy, deal with collisions, and never change a key inside it.

?? A user table is a hash table by email. Which question is it bad at?
- Is ada@example.com a user?
+ Which emails start with "ad"?
- What is the name for this email?
>> Hashing scatters similar keys on purpose. Finding a prefix or a range means looking at every entry.

@src MIT 6.006 Lecture 4: Hashing | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-4-hashing/
@src CPython: notes on the design of dictionaries | https://github.com/python/cpython/blob/main/Objects/dictnotes.txt
@src Abseil: SwissTables design notes | https://abseil.io/about/design/swisstables

=== search-trees | Trees and binary search trees | 1 | recursion, linked-lists

A tree is data with one parent and several children: folders, web pages, companies, code. A *search* tree adds an order and keeps everything sorted while you insert and delete.

## Words

The top is the **root**. Nodes without children are **leaves**. The **height** is the longest way down. A **binary** tree has at most two children for each node.

## The rule of a search tree

Everything on the left is smaller, everything on the right is larger. For *every* node. So one comparison tells you which side to forget.

```py run Insert, search, walk in order
class Node:
    def __init__(self, key): self.key, self.left, self.right = key, None, None

def insert(node, key):
    if node is None: return Node(key)
    if key < node.key: node.left = insert(node.left, key)
    elif key > node.key: node.right = insert(node.right, key)
    return node

def in_order(node):
    return in_order(node.left) + [node.key] + in_order(node.right) if node else []

def between(node, low, high):
    if not node: return []
    left = between(node.left, low, high) if node.key > low else []
    right = between(node.right, low, high) if node.key < high else []
    return left + ([node.key] if low <= node.key <= high else []) + right

def height(node): return 1 + max(height(node.left), height(node.right)) if node else 0

root = None
for k in [50, 30, 70, 20, 40, 60, 80]: root = insert(root, k)
print(in_order(root), "height", height(root))
print("35 to 65:", between(root, 35, 65))

line = None
for k in range(1, 8): line = insert(line, k)
print("inserted in sorted order: height", height(line))
```

If the tree is bushy, the height is about $\log_2 n$. But insert sorted data and it becomes a linked list with height $n$. That happens with real data, such as growing ids. So we need trees that [balance themselves](#balanced-trees).

## Four ways to visit every node

| Order | Visit | Used for |
|---|---|---|
| **Pre-order** | node, left, right | copying a tree, printing folders |
| **In-order** | left, node, right | sorted output |
| **Post-order** | left, right, node | deleting, sizes of folders, evaluating formulas |
| **Level order** | row by row, with a queue | the shortest way down |

The first three are **depth-first**, the last is **breadth-first**.

## Check a tree the right way

A common interview trap: comparing each node only with its children is not enough. A 65 in the left part of 50 may look fine next to its parent. Every node has a lowest and highest allowed value from *all* its ancestors, so pass both limits down.

!!! Smaller left, larger right, at every node. In-order gives sorted output. Without balancing, sorted input ruins it.

?? Which order prints a binary search tree sorted?
- Pre-order
+ In-order
- Level order
>> Everything smaller comes first (left), then the node, then everything larger (right).

@src MIT 6.006 Lecture 6: Binary trees | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-6-binary-trees-part-1/
@src VisuAlgo: Binary search tree | https://visualgo.net/en/bst

=== balanced-trees | Balanced trees and B-trees | 2 | search-trees, memory-hierarchy

A balanced tree promises that its height stays logarithmic, whatever you insert. The version for disks, the B-tree, is behind nearly every database index in the world.

## Rotation

Balancing uses one small move. It changes the shape and keeps the order.

```text Rotate right around y
      y              x
     / \            / \
    x   C    →     A   y
   / \                / \
  A   B              B   C
```

Before and after, the order from left to right is A x B y C.

- **AVL trees** allow the two sides of a node to differ in height by at most one. Very flat, quick to read.
- **Red-black trees** allow a little more, so they rotate less when writing. Java's `TreeMap`, C++'s `std::map` and parts of the Linux kernel use them.
- **Treaps** and **skip lists** use chance instead of rules. A skip list is a sorted linked list with express lanes: each item is also in the lane above with a chance of one half. Redis uses skip lists for its sorted sets.

You need to know what these promise ($O(\log n)$ for find, insert, delete, next, range). You will hardly ever write one.

## B-trees: made for blocks

A disk or SSD reads blocks of 4 to 16 KB, never a single number. A binary tree with a billion keys has a height of 30, so up to 30 reads. Why use a whole block for one key?

A **B-tree** node fills a block with hundreds of keys and as many children. With 300 children per node, three levels reach 27 million rows, four levels 8 billion.

```py run How many levels?
from math import ceil, log
for rows in (10**6, 10**9):
    print(f"{rows:>13,} rows: binary tree {ceil(log(rows, 2))} levels, B-tree with 300 children {ceil(log(rows, 300))}")
```

The upper levels stay in memory. So finding one row among a billion usually costs a single read from disk.

@diagram b-tree | Looking for key 57

Nodes are kept at least half full. When one overflows, it splits in the middle and passes one key up. The tree grows at the *root*, so all leaves always have the same depth.

## B+ trees

Databases use a variant: only the **leaves** hold rows (or pointers to them), and each leaf points to the next. A range such as "orders from March" goes down once and then walks along the leaves. More in [how indexes work](#indexes) and [B+ trees in a database](#btree-and-lsm).

!!! Balanced trees keep the height logarithmic. B-trees do it with wide nodes the size of a disk block, so a few reads reach billions of rows.

?? Why do databases use B-trees and not binary trees?
- Binary trees can't store text
+ A wide node uses the whole block that must be read anyway, so far fewer reads are needed
- B-trees use no memory
>> The expensive thing is a trip to the disk, not a comparison. 300 children per trip beat 2.

@src Comer: The ubiquitous B-tree | https://dl.acm.org/doi/10.1145/356770.356776
@src B-tree visualization, University of San Francisco | https://www.cs.usfca.edu/~galles/visualization/BTree.html
@src CMU 15-445 Database Systems | https://15445.courses.cs.cmu.edu/

=== heaps | Heaps and priority queues | 2 | search-trees

"What is the most important thing right now?" A heap answers that immediately and stays cheap while things come and go.

## The rule

A **min-heap** is a binary tree where every parent is smaller than or equal to its children. So the smallest is at the top. The rest is only loosely ordered, and that is why it is cheap.

The tree is always full from left to right, so it needs no pointers. It fits in an array: the children of position `i` are at `2i + 1` and `2i + 2`, and the parent is at `(i - 1) // 2`.

```py run Build a heap
class Heap:
    def __init__(self): self.a = []

    def push(self, x):
        self.a.append(x); i = len(self.a) - 1
        while i and self.a[i] < self.a[(i - 1) // 2]:            # rise
            p = (i - 1) // 2
            self.a[i], self.a[p] = self.a[p], self.a[i]; i = p

    def pop(self):
        top, last = self.a[0], self.a.pop()
        if self.a:
            self.a[0], i = last, 0
            while (c := 2 * i + 1) < len(self.a):                 # sink
                if c + 1 < len(self.a) and self.a[c + 1] < self.a[c]: c += 1
                if self.a[i] <= self.a[c]: break
                self.a[i], self.a[c] = self.a[c], self.a[i]; i = c
        return top

h = Heap()
for x in [5, 3, 8, 1, 9, 2]: h.push(x)
print(h.a)
print([h.pop() for _ in range(6)])
```

| Operation | Cost |
|---|---|
| Look at the smallest | $O(1)$ |
| Push, pop | $O(\log n)$ |
| Turn a list into a heap | $O(n)$ |
| Find any other item | $O(n)$ |

## The k largest of a very long stream

Keep a heap of size $k$. If a new item is larger than the smallest in the heap, replace it. That takes $O(n \log k)$ time and only $O(k)$ memory. The stream never has to fit.

```py run Top 3 without sorting everything
import heapq

def top_k(stream, k):
    heap = []
    for x in stream:
        if len(heap) < k: heapq.heappush(heap, x)
        elif x > heap[0]: heapq.heapreplace(heap, x)
    return sorted(heap, reverse=True)

print(top_k((i * 7919 % 100_003 for i in range(100_000)), 3))
```

It sounds backwards that a *min*-heap finds the *largest*. The top is the weakest of the chosen, the one to beat.

## Where heaps work

- The next job of a **scheduler**, the next timer to go off.
- **Dijkstra's** shortest path.
- **Merging** many sorted files: a heap holds the head of each. Databases do this constantly.
- The running **median**: a max-heap for the lower half, a min-heap for the upper.

In Python use `heapq`, with tuples `(priority, number, item)`. The number breaks ties, so that items never need to be compared.

!!! A heap keeps only the best at hand. Push and pop cost a logarithm. For the k best of a stream, keep a heap of size k.

?? You need the 100 slowest requests out of 2 billion log lines. What is best?
- Sort everything and take 100
+ Go through once with a min-heap of 100
- Put everything in a hash table
>> One pass, memory for 100 entries. Sorting two billion lines needs far more time and space.

@src Python docs: heapq | https://docs.python.org/3/library/heapq.html
@src MIT 6.006 Lecture 8: Binary heaps | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-8-binary-heaps/

=== tries-and-union-find | Tries and union-find | 2 | search-trees, hash-tables

Two specialists. A trie answers questions about beginnings of words. Union-find answers "are these two connected?", nearly for free.

## Trie: a tree of letters

Each step down is one letter. Words with the same beginning share the path. Finding a word takes as many steps as it has letters, no matter how many words there are.

```py run Autocomplete
class Trie:
    def __init__(self): self.root = {}

    def add(self, word):
        node = self.root
        for ch in word: node = node.setdefault(ch, {})
        node["$"] = True                        # a word ends here

    def starting_with(self, prefix):
        node = self.root
        for ch in prefix:
            if ch not in node: return []
            node = node[ch]
        found, stack = [], [(prefix, node)]
        while stack:
            text, n = stack.pop()
            for ch, child in n.items():
                if ch == "$": found.append(text)
                else: stack.append((text + ch, child))
        return sorted(found)

t = Trie()
for w in "car card care cart cat dog".split(): t.add(w)
print(t.starting_with("car"), t.starting_with("x"))
```

Used for search suggestions, spell checking, and routers, which look for the **longest matching beginning** of an address. A trie with single paths squeezed together is a **radix tree**. The Linux kernel uses one for routes, and many web frameworks match URLs with one.

## Union-find

You learn facts one by one: a is connected to b, c to d, b to c. In between somebody asks: is a connected to d? Union-find keeps groups. Each group is a tree, and its root is the group's name.

```py run Merging accounts that share an email
class UnionFind:
    def __init__(self): self.parent, self.size = {}, {}

    def find(self, x):
        self.parent.setdefault(x, x); self.size.setdefault(x, 1)
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]   # shorten the path on the way
            x = self.parent[x]
        return x

    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b: return False
        if self.size[a] < self.size[b]: a, b = b, a        # small under large
        self.parent[b] = a; self.size[a] += self.size[b]
        return True

u = UnionFind()
for a, b in [("ann1", "ann@x.com"), ("ann2", "ann@x.com"), ("bob", "bob@y.com"), ("ann2", "+44 1"), ("ann3", "+44 1")]:
    u.union(a, b)
print(u.find("ann1") == u.find("ann3"), u.find("ann1") == u.find("bob"))
```

With both tricks, hanging small under large and shortening paths, each operation costs practically constant time. The exact bound is the inverse Ackermann function, which stays below 5 for any number that fits in the universe.

It finds connected parts of a network, areas of the same colour in a picture, and loops in a graph while [Kruskal's algorithm](#graph-algorithms) builds a tree. It can't *separate* groups again.

!!! A trie shares common beginnings. Union-find merges groups and compares them in nearly constant time.

?? Which structure finds all words that start with "pre" quickest?
- A hash set
+ A trie
- A heap
>> Walk three letters down and collect everything below. A hash set would have to look at every word.

@src Algorithms, 4th edition: Tries | https://algs4.cs.princeton.edu/52trie/
@src Algorithms, 4th edition: Union-find | https://algs4.cs.princeton.edu/15uf/

=== graphs | Graphs | 1 | collections, linked-lists

A graph is things and the connections between them. Streets, friends, web links, package dependencies, tasks: once you see graphs, you see them everywhere.

## Words

Things are **nodes** (or vertices), connections are **edges**.

| Kind | Meaning | Example |
|---|---|---|
| Undirected | works both ways | friendship |
| Directed | has a direction | following, links |
| Weighted | each edge has a cost | kilometres, latency |
| Cyclic, acyclic | has a loop, or not | **DAG**: directed, no loops, such as build steps |

A tree is a connected graph without loops.

## Two ways to store one

```py run The same graph, twice
edges = [("a", "b"), ("a", "c"), ("b", "d"), ("c", "d")]

neighbours = {}
for x, y in edges:
    neighbours.setdefault(x, []).append(y)
    neighbours.setdefault(y, []).append(x)
print(neighbours)

names = sorted(neighbours)
matrix = [[int((x, y) in edges or (y, x) in edges) for y in names] for x in names]
for name, row in zip(names, matrix): print(name, row)
```

| | List of neighbours | Matrix |
|---|---|---|
| Memory | $O(n + e)$ | $O(n^2)$ |
| Is a connected to b? | look through a's neighbours | instant |
| All neighbours of a | instant | look at a whole row |
| Good for | nearly everything | small or dense graphs |

Real graphs are sparse. A social network with 3 billion people has maybe 200 friends each. A matrix would need 10¹⁹ cells.

## Two ways to explore

**Breadth-first search** (BFS) goes ring by ring with a queue. The first time it reaches a node, it has used the fewest steps. **Depth-first search** (DFS) follows one path to the end, then goes back.

```py run Fewest steps
from collections import deque

def shortest(graph, start, goal):
    came_from, queue = {start: None}, deque([start])
    while queue:
        node = queue.popleft()
        if node == goal:
            path = []
            while node: path.append(node); node = came_from[node]
            return path[::-1]
        for n in graph.get(node, []):
            if n not in came_from:
                came_from[n] = node; queue.append(n)

metro = {"Home": ["Park", "Zoo"], "Park": ["Home", "Mall"], "Zoo": ["Home", "Mall", "Lake"], "Mall": ["Work"], "Lake": ["Work"], "Work": []}
print(shortest(metro, "Home", "Work"))
```

@diagram bfs | Ring by ring

Remember which nodes you have seen. Without that, a loop in the graph means a loop in your program.

## Hidden graphs

Many problems don't mention a graph. A maze: cells and their neighbours. A word puzzle, one letter changed at a time: words that differ in one letter. A sliding puzzle: every position of the board is a node. If you can name the *states* and the *moves*, BFS finds the shortest solution.

!!! Nodes, edges and a set of what you have seen. BFS gives the fewest steps, DFS explores to the end.

?? Which finds the smallest number of clicks between two web pages?
+ Breadth-first search
- Depth-first search
- Sorting the pages
>> BFS visits everything one click away, then two, then three. The first arrival is the shortest.

@src MIT 6.006 Lecture 9: Breadth-first search | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-9-breadth-first-search/
@src Algorithms, 4th edition: Graphs | https://algs4.cs.princeton.edu/40graphs/

=== probabilistic-structures | Bloom filters, HyperLogLog and sketches | 3 | hash-tables, counting-and-chance

When data is too large for exact answers, allow a small, known error. The memory shrinks by a factor of a hundred or a thousand.

## Bloom filter: have I seen this?

A row of bits, all 0, and $k$ hash functions. To add an item, set $k$ bits. To ask, look at those bits. If one is 0, the item was **certainly never added**. If all are 1, it **probably** was: others may have set them.

```py run A Bloom filter
from hashlib import sha256

class Bloom:
    def __init__(self, bits, k): self.bits, self.k, self.field = bits, k, 0
    def _spots(self, item):
        d = sha256(item.encode()).digest()
        a, b = int.from_bytes(d[:8]), int.from_bytes(d[8:16])
        return [(a + i * b) % self.bits for i in range(self.k)]
    def add(self, item):
        for s in self._spots(item): self.field |= 1 << s
    def might_have(self, item): return all(self.field >> s & 1 for s in self._spots(item))

b = Bloom(bits=10_000, k=7)
for i in range(1000): b.add(f"user{i}")
print("misses among members:", sum(not b.might_have(f"user{i}") for i in range(1000)))
wrong = sum(b.might_have(f"other{i}") for i in range(10_000))
print(f"false alarms: {wrong / 10_000:.1%} with {b.bits // 1000} bits per item")
```

Ten bits for each item give about 1% false alarms, however long the items are. Databases ask a Bloom filter first, "could this file contain the key?", and save most useless reads from disk. You can't remove items from the simple version.

@chart bloom | False alarms and memory

## HyperLogLog: how many different ones?

Count the different visitors of a page. An exact set needs memory for each. HyperLogLog looks at hashes: the more different items, the longer the longest run of leading zeros you will see, just as rare coin runs show that someone has thrown many times. Averaging over thousands of small registers makes it steady.

```py run Count a million with 4 KB
from hashlib import sha256
def estimate(items, p=12):
    m = 1 << p
    reg = bytearray(m)
    for x in items:
        h = int.from_bytes(sha256(str(x).encode()).digest()[:8])
        i, rest = h >> (64 - p), h & ((1 << (64 - p)) - 1)
        reg[i] = max(reg[i], (64 - p) - rest.bit_length() + 1)
    return 0.7213 / (1 + 1.079 / m) * m * m / sum(2.0 ** -r for r in reg)

guess = estimate(range(1_000_000))
print(f"error: {abs(guess - 1_000_000) / 1_000_000:.1%} with 4096 registers")
```

Two HyperLogLogs can be **merged** by taking the larger of each register: Monday and Tuesday together give the visitors of both days. You can't do that with two plain counts, because you don't know who came twice.

## Count-min sketch: how often?

Several rows of counters, one hash function each. Adding increases one counter in every row. The answer is the *smallest* of them: collisions can only make it too large. It finds heavy users and trending topics in a stream.

## Choosing

| Question | Structure | Error |
|---|---|---|
| Is it in the set? | Bloom filter, cuckoo filter | sometimes "yes" when it's no |
| How many different? | HyperLogLog | about 1 to 2% either way |
| How often? | Count-min sketch | sometimes too high |
| Which percentile? | t-digest, HDR histogram | small, smallest at the ends |

!!! Trade a little certainty for a lot of memory. Know which way the error goes.

?? A Bloom filter says "no, this key isn't here". What do you do?
+ Trust it and skip the disk
- Check the disk to be sure
- Add the key
>> "No" is always right. Only "yes" may be wrong, and then the disk decides.

@src Bloom: Space/time trade-offs in hash coding with allowable errors | https://dl.acm.org/doi/10.1145/362686.362692
@src Flajolet and others: HyperLogLog | https://algo.inria.fr/flajolet/Publications/FlFuGaMe07.pdf
@src Redis docs: Probabilistic data types | https://redis.io/docs/latest/develop/data-types/probabilistic/

=== range-structures | Prefix sums, Fenwick and segment trees | 3 | arrays, search-trees

"What is the sum from position 40 to 9,000?" Asked once, walk through. Asked a million times, prepare first.

## Prefix sums: data that doesn't change

Store the running total. The sum of any range is one subtraction.

```py run Prepare once, answer instantly
from itertools import accumulate
sales = [3, 1, 4, 1, 5, 9, 2, 6]
prefix = [0, *accumulate(sales)]
def total(a, b): return prefix[b] - prefix[a]     # positions a up to b, without b
print(prefix, total(2, 6), sum(sales[2:6]))
```

In two dimensions it adds up any rectangle of a picture in four lookups. The same thought, turned around, adds 5 to a whole range by marking only its two ends (a **difference array**).

But change one value, and every total behind it is wrong: $O(n)$ for one update.

## Fenwick tree: updates and sums

A **Fenwick tree** (binary indexed tree) stores partial sums of blocks whose sizes are powers of two. Both updating and asking take $O(\log n)$. The code is famously short.

```py run Ten lines
class Fenwick:
    def __init__(self, n): self.t = [0] * (n + 1)
    def add(self, i, x):
        i += 1
        while i < len(self.t): self.t[i] += x; i += i & -i     # next block that covers i
    def before(self, i):
        s = 0
        while i: s += self.t[i]; i -= i & -i                   # drop the lowest bit
        return s

f = Fenwick(8)
for i, x in enumerate([3, 1, 4, 1, 5, 9, 2, 6]): f.add(i, x)
print(f.before(6) - f.before(2)); f.add(3, 10); print(f.before(6) - f.before(2))
```

`i & -i` is the lowest bit of i that is set.

## Segment tree: any question that combines

Each leaf is one item, each inner node the answer for its part. A range splits into at most $2\log n$ nodes. It works for sums, smallest, largest, greatest common divisor: anything where the answer for two halves gives the answer for the whole.

```py run The smallest in a range, with changes
class MinTree:
    def __init__(self, a):
        self.n = len(a); self.t = [0] * self.n + a
        for i in range(self.n - 1, 0, -1): self.t[i] = min(self.t[2*i], self.t[2*i+1])
    def set(self, i, x):
        i += self.n; self.t[i] = x
        while i > 1: i //= 2; self.t[i] = min(self.t[2*i], self.t[2*i+1])
    def query(self, a, b):                     # a up to b, without b
        best = float("inf"); a += self.n; b += self.n
        while a < b:
            if a & 1: best = min(best, self.t[a]); a += 1
            if b & 1: b -= 1; best = min(best, self.t[b])
            a //= 2; b //= 2
        return best

t = MinTree([5, 2, 8, 6, 3, 7])
print(t.query(2, 6), t.query(0, 3)); t.set(4, 9); print(t.query(2, 6))
```

With **lazy propagation**, it can also change a whole range at once.

| | Ask a range | Change one | Use when |
|---|---|---|---|
| Prefix sums | $O(1)$ | $O(n)$ | data is fixed |
| Fenwick | $O(\log n)$ | $O(\log n)$ | sums |
| Segment tree | $O(\log n)$ | $O(\log n)$ | any combining question |
| Sparse table | $O(1)$ | can't | smallest or largest of fixed data |

You meet the idea in databases, too: a time-series store keeps totals per minute, hour and day, and combines the few that cover your range.

!!! Precompute answers for blocks and combine them. Prefix sums for fixed data, trees when it changes.

?? A dashboard shows sales for any range of dates. Past days never change. What is simplest?
- A segment tree
+ Prefix sums by day
- Adding up all orders each time
>> With fixed data, one subtraction is enough. Only today's number needs care.

@src CP-Algorithms: Fenwick tree | https://cp-algorithms.com/data_structures/fenwick.html
@src CP-Algorithms: Segment tree | https://cp-algorithms.com/data_structures/segment_tree.html
