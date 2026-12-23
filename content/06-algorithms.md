%% Algorithms | Computer science | coral | The methods worth knowing by heart, each with the question it answers and the code that does it.

=== binary-search | Binary search | 1 | big-o

Guess a number between 1 and 100. You ask "is it larger than 50?" and throw half away. Binary search does the same, and it works on far more than sorted lists.

## On a sorted list

```py run Find the first position that is not smaller
def first_at_least(a, x):
    low, high = 0, len(a)              # the answer lies in low..high
    while low < high:
        mid = (low + high) // 2
        if a[mid] < x: low = mid + 1   # mid and everything before it is too small
        else: high = mid               # mid could be the answer
    return low

a = [2, 4, 4, 4, 7, 9]
for x in (4, 5, 1, 10): print(x, "→", first_at_least(a, x))
print("how many 4s:", first_at_least(a, 5) - first_at_least(a, 4))
```

This version returns a *position* even when the value is missing, which is what you usually need. It is Python's `bisect_left`. A million items take 20 steps.

Binary search is famous for small mistakes. Keep one invariant in mind, here "the answer lies in `low..high`", and check that every step makes the range smaller.

## Search for an answer

The real power: **any yes-or-no question that switches once** can be searched. *No, no, no, yes, yes, yes.* Find the first yes.

*Packages of given weights must be shipped in order within 3 days. What is the smallest lorry?* It is hard to calculate directly. But "is a lorry of size s enough?" is easy to check, and if s is enough, so is anything larger.

```py run The smallest lorry
def days_needed(weights, size):
    days, load = 1, 0
    for w in weights:
        if load + w > size: days, load = days + 1, 0
        load += w
    return days

def smallest_lorry(weights, days):
    low, high = max(weights), sum(weights)
    while low < high:
        mid = (low + high) // 2
        if days_needed(weights, mid) <= days: high = mid
        else: low = mid + 1
    return low

print(smallest_lorry([3, 2, 2, 4, 1, 4], 3))
```

The same shape finds the commit that broke the build (`git bisect`), the largest load a server can take, and the version in which a setting changed.

!!! If the answers go from no to yes exactly once, you can find the switch in a logarithmic number of checks.

?? When does binary search fail?
- When the list is very long
+ When the data isn't sorted by the thing you search for
- When values repeat
>> Throwing half away is only allowed if you know that the answer can't be there. Without order you don't know.

@src MIT 6.006: Binary search in sorted arrays | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-3-sets-and-sorting/
@src Python docs: bisect | https://docs.python.org/3/library/bisect.html
@src CP-Algorithms: Binary search | https://cp-algorithms.com/num_methods/binary_search.html

=== sorting | Sorting | 1 | big-o, recursion

Sorted data is easy to search, compare, group and show. You will call a library function. Knowing how it works tells you what it costs and when you can do better.

## The simple ones: quadratic

**Insertion sort** works like sorting cards in your hand: take the next one and slide it into place. It needs $O(n^2)$ steps in general, but almost none if the data is nearly sorted. For fewer than about 30 items it beats everything, so the fast algorithms use it for small pieces.

## Merge sort: split, sort, merge

Two sorted lists can be merged in one pass by comparing their first items. So: split in half, sort each half the same way, merge.

```py run Merge sort
def merge_sort(a, key=lambda x: x):
    if len(a) < 2: return a
    left, right = merge_sort(a[:len(a)//2], key), merge_sort(a[len(a)//2:], key)
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if key(right[j]) < key(left[i]): out.append(right[j]); j += 1
        else: out.append(left[i]); i += 1             # equal: left first
    return out + left[i:] + right[j:]

print(merge_sort([5, 2, 8, 1, 9, 3]))
print(merge_sort([("Bo", 2), ("Al", 1), ("Cy", 2)], key=lambda p: p[1]))
```

There are $\log n$ levels and each handles $n$ items: $O(n \log n)$, always. It needs extra memory. It is **stable**: equal items keep their order, as Bo and Cy did.

@diagram merge-sort | Split down, merge up

## Quicksort: choose a pivot

Pick an item, the **pivot**. Put smaller ones left, larger ones right. Sort both sides. It works in place and is very fast in practice. If the pivot is always the worst choice, it becomes quadratic, so good versions pick it at random, and switch to heapsort if things go badly.

The same idea finds the median or the k-th smallest in $O(n)$ on average: only go into the side that holds it (**quickselect**).

| | Time | Extra memory | Stable |
|---|---|---|---|
| Insertion sort | $O(n^2)$, $O(n)$ if nearly sorted | none | yes |
| Merge sort | $O(n \log n)$ | $O(n)$ | yes |
| Quicksort | $O(n \log n)$ on average | $O(\log n)$ | no |
| Heapsort | $O(n \log n)$ | none | no |
| Counting sort | $O(n + k)$ | $O(k)$ | yes |

Python and Java (for objects) use relatives of **Timsort**: merge sort that finds runs which are already sorted. Real data has many.

## Can it be faster?

Not by comparing. There are $n!$ possible orders, and each comparison halves them at best, so you need at least $\log_2(n!) \approx n \log_2 n$ comparisons. But if the values are small whole numbers, you don't have to compare. **Counting sort** counts how often each appears, and **radix sort** does this digit by digit.

## Sorting in practice

```py run By several keys
people = [("Ada", "UK", 36), ("Bo", "SE", 25), ("Cy", "UK", 25), ("Di", "SE", 41)]
print([p[0] for p in sorted(people, key=lambda p: (p[1], -p[2]))])   # country, then oldest first
```

If the data doesn't fit in memory: sort pieces that do, write them to disk, then merge all the files with a [heap](#heaps). This **external merge sort** is what databases do for a large `ORDER BY`.

!!! Good general sorting is $n \log n$ and can't be better by comparing. Stability matters when you sort by one thing after another.

?? You sort orders by date, then by customer with a stable sort. What do you get?
+ Orders by customer, and by date within each customer
- Orders by date only
- A random order within each customer
>> A stable sort keeps the earlier order of equal items. So sort by the least important key first.

@src VisuAlgo: Sorting | https://visualgo.net/en/sorting
@src Tim Peters: listsort.txt, how Python sorts | https://github.com/python/cpython/blob/main/Objects/listsort.txt
@src Algorithms, 4th edition: Sorting | https://algs4.cs.princeton.edu/20sorting/

=== two-pointers | Two pointers and sliding windows | 1 | arrays

Many problems on lists and text look as if they need two nested loops. Often one careful pass is enough.

## Two pointers from both ends

In a sorted list, find two numbers with a given sum. Start at both ends. Too small? Move the left one up. Too large? Move the right one down.

```py run One pass instead of all pairs
def pair_with_sum(a, target):
    i, j = 0, len(a) - 1
    while i < j:
        s = a[i] + a[j]
        if s == target: return a[i], a[j]
        if s < target: i += 1
        else: j -= 1

print(pair_with_sum([1, 3, 4, 6, 8, 11], 14))
```

Why may we skip so many pairs? If `a[i] + a[j]` is too small, then `a[i]` is too small with *every* remaining partner, because `a[j]` is the largest left. Each step rules out one number for good. That is the argument to look for.

## A reader and a writer

Two pointers in the same direction can filter a list in place: one reads everything, the other marks where the next good item goes.

```py run Remove duplicates from a sorted list, in place
def dedupe(a):
    write = 0
    for x in a:
        if write == 0 or a[write - 1] != x:
            a[write] = x; write += 1
    del a[write:]
    return a

print(dedupe([1, 1, 2, 3, 3, 3, 8]))
```

## The sliding window

For questions about a *continuous* piece: the longest, the shortest, the largest sum. Keep a window. Let the right edge take in one item at a time. When a rule is broken, move the left edge until it holds again.

```py run The longest piece without a repeated letter
def longest_unique(text):
    last_seen, start, best = {}, 0, ""
    for i, ch in enumerate(text):
        if last_seen.get(ch, -1) >= start: start = last_seen[ch] + 1
        last_seen[ch] = i
        if i + 1 - start > len(best): best = text[start:i + 1]
    return best

print(longest_unique("abcabcbb"), longest_unique("pwwkew"))
```

Both edges only move forward, so together they take at most $2n$ steps: $O(n)$, though it may look like a loop in a loop.

You find the same idea in engineering: a rate limiter counts requests in a sliding window, and TCP keeps a window of data that is on its way.

## Which one?

| The problem says | Try |
|---|---|
| sorted, a pair or three | two pointers from both ends |
| in place, remove or partition | reader and writer |
| longest or shortest continuous piece | sliding window |
| sum of many ranges | [prefix sums](#range-structures) |
| next larger item to the right | a stack |

!!! Ask what you can rule out for good after each step. If each pointer only moves one way, the cost is linear.

?? Why does the sliding window cost $O(n)$, even with a loop inside a loop?
- The inner loop always runs once
+ Each item enters the window once and leaves it at most once
- It doesn't, it is $O(n^2)$
>> Count the total movement, not the nesting. The left edge can't move more than n steps altogether.

@src MIT 6.006 problem sets | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/assignments/
@src NeetCode roadmap: practise by pattern | https://neetcode.io/roadmap

=== backtracking | Backtracking | 2 | recursion

Some problems have no clever shortcut: you must try possibilities. Backtracking tries them in an orderly way, and gives up on hopeless ones early.

## Choose, explore, undo

```text The pattern
def search(state):
    if finished(state): record it; return
    for choice in choices(state):
        if allowed(choice, state):
            make the choice
            search(state)
            undo the choice
```

```py run Eight queens that don't attack each other
def queens(n):
    solutions, cols, up, down, board, tried = [], set(), set(), set(), [], 0
    def place(row):
        nonlocal tried
        if row == n: solutions.append(board[:]); return
        for col in range(n):
            tried += 1
            if col in cols or row + col in up or row - col in down: continue
            cols.add(col); up.add(row + col); down.add(row - col); board.append(col)
            place(row + 1)
            cols.remove(col); up.remove(row + col); down.remove(row - col); board.pop()
    place(0)
    return solutions, tried

solutions, tried = queens(8)
print(len(solutions), "solutions after", f"{tried:,}", "tries instead of", f"{8**8:,}")
for col in solutions[0]: print("." * col + "Q" + "." * (7 - col))
```

Cells on the same diagonal share `row + col` or `row - col`. So a check costs one lookup.

## Cutting branches

The search is a tree of choices. Its size decides everything. Three ways to keep it small:

1. **Check early.** Refuse a queen the moment it is placed, not when the board is full.
2. **Choose the tightest spot first.** In Sudoku, fill the cell with the fewest options.
3. **Bound.** If the best possible result of this branch can't beat what you have, leave it. This is **branch and bound**, used for routes and timetables.

## Combinations, permutations, subsets

```py run Ways to pay an amount
def ways(amount, coins, start=0, chosen=()):
    if amount == 0: yield chosen; return
    for i in range(start, len(coins)):
        if coins[i] <= amount:
            yield from ways(amount - coins[i], coins, i, chosen + (coins[i],))

print(list(ways(10, [5, 2, 1])))
```

Passing `start` prevents the same set in another order. If you only need the *number* of ways, or the fewest coins, don't list them: many branches meet at the same amount left, and [dynamic programming](#dynamic-programming) solves each only once.

For very hard puzzles with many rules, such as rosters or dependency versions, use a ready-made **SAT** or constraint solver. They do backtracking with thirty years of tricks.

!!! Make a choice, go deeper, undo it. The skill is in refusing bad branches as early as possible.

?? A search is correct but takes hours. What usually helps most?
- Writing it in a faster language
+ Rejecting impossible partial solutions earlier
- Using more memory
>> A language gives a constant factor. Cutting a branch near the root removes everything below it.

@src CP-Algorithms: Search and backtracking | https://cp-algorithms.com/
@src OR-Tools: Constraint optimization | https://developers.google.com/optimization/cp

=== greedy | Greedy algorithms | 2 | sorting

A greedy algorithm takes the best-looking step now and never looks back. When that is right, it is short and fast. The difficulty is knowing when it is right.

## When it works

*Choose as many talks as possible that don't overlap.* Which first? The shortest? The earliest to start? No: the one that **ends** first. It leaves the most time for the rest.

```py run As many talks as possible
def schedule(talks):
    chosen, free_from = [], 0
    for start, end, name in sorted(talks, key=lambda t: t[1]):
        if start >= free_from:
            chosen.append(name); free_from = end
    return chosen

print(schedule([(9, 12, "A"), (9, 10, "B"), (10, 11, "C"), (11, 13, "D"), (10, 13, "E")]))
```

**Why is this right?** An exchange argument: take any best plan. Replace its first talk with the one that ends earliest. That one ends no later, so nothing breaks, and the plan has as many talks as before. Repeat. So the greedy plan is as good as the best.

## When it doesn't

```py run Greedy change
def greedy(amount, coins):
    used = []
    for c in sorted(coins, reverse=True):
        while amount >= c: used.append(c); amount -= c
    return used

print(greedy(63, [50, 20, 10, 5, 2, 1]))
print(greedy(6, [4, 3, 1]), "but [3, 3] is better")
```

It works for euro coins by luck of the values, and fails for 4, 3, 1. A greedy idea without a proof is a guess. Look for a small counterexample first.

## Famous greedy algorithms

- **Huffman coding:** merge the two rarest letters again and again. Frequent letters get short codes. It sits in ZIP, PNG and JPEG.
- **Dijkstra, Prim, Kruskal** on [graphs](#graph-algorithms).
- **Fractional knapsack:** take the best value per kilo first. If you can't cut the items, greedy fails and you need dynamic programming.

```py run Huffman codes
import heapq
from collections import Counter

def huffman(text):
    heap = [(n, i, ch) for i, (ch, n) in enumerate(sorted(Counter(text).items()))]
    heapq.heapify(heap); i = len(heap)
    while len(heap) > 1:
        (a, _, x), (b, _, y) = heapq.heappop(heap), heapq.heappop(heap)
        heapq.heappush(heap, (a + b, i, (x, y))); i += 1
    codes = {}
    def walk(node, code):
        if isinstance(node, str): codes[node] = code
        else: walk(node[0], code + "0"); walk(node[1], code + "1")
    walk(heap[0][2], "")
    return codes

codes = huffman("abracadabra")
print(codes, sum(len(codes[c]) for c in "abracadabra"), "bits instead of", 8 * 11)
```

## Good enough

For many hard problems, greedy gives a decent answer quickly, sometimes with a guarantee such as "never more than twice the best". Packing jobs onto machines, largest first, is an example. Schedulers in data centres work like this. It isn't perfect, but it is ready in milliseconds.

!!! Take the best next step, but prove it with an exchange argument, or look for a counterexample.

?? What makes a greedy algorithm risky?
- It is slow
+ It can give a wrong answer without any sign that something is wrong
- It needs a lot of memory
>> It always returns something plausible. Only a proof, or a comparison with a slow correct version, shows whether it is best.

@src Algorithms by Jeff Erickson (free): Greedy algorithms | https://jeffe.cs.illinois.edu/teaching/algorithms/book/04-greedy.pdf
@src Stanford CS161: Design and analysis of algorithms | https://stanford-cs161.github.io/winter2025/

=== dynamic-programming | Dynamic programming | 2 | recursion, backtracking

If a recursion solves the same small problems again and again, solve each once and write down the answer. That is all dynamic programming is. The name was chosen to sound impressive.

## From slow to fast in two steps

*The fewest coins for an amount.*

**1. Write the recursion.** The last coin is one of the coins. Whatever it was, the rest must be paid best as well:

$$f(a) = 1 + \min_{c \in \text{coins}} f(a - c), \qquad f(0) = 0$$

**2. Don't repeat work.** Either remember results (**top-down**), or fill a table from small to large (**bottom-up**).

```py run Both ways
from functools import cache
coins = (4, 3, 1)

@cache
def fewest(a):
    if a == 0: return 0
    return 1 + min(fewest(a - c) for c in coins if c <= a)

def table(amount):
    f = [0] + [float("inf")] * amount
    for a in range(1, amount + 1):
        f[a] = 1 + min(f[a - c] for c in coins if c <= a)
    return f

print(fewest(6), table(10))
```

Amount × coins steps, instead of an exponential number.

@diagram dp-calls | The same question, asked many times

## A recipe

1. **State:** what do I need to know to go on? Here, the amount left.
2. **Choice:** what can I do next? Take one of the coins.
3. **Recurrence:** the answer for a state from smaller states.
4. **Base case:** the smallest states.
5. **Order:** compute what you need before you need it.

Cost = number of states × work for each. If the state has too much in it, the table explodes. Finding a *small* state is the art.

## Two sequences: edit distance

How many letters must be inserted, deleted or replaced to turn one word into another? Spell checkers, `diff` and DNA comparison ask this.

```py run Edit distance
def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        before, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            before, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, before + (x != y))
    return row[-1]

for pair in [("kitten", "sitting"), ("cache", "cash"), ("same", "same")]: print(*pair, distance(*pair))
```

The state is "the first i letters of a and the first j of b". Only the previous row is needed, so the memory is one row.

## Choose or skip: the knapsack

```py run Best value within a budget
def knapsack(items, budget):
    best = [0] * (budget + 1)
    for cost, value in items:
        for b in range(budget, cost - 1, -1):      # backwards: each item at most once
            best[b] = max(best[b], best[b - cost] + value)
    return best[budget]

print(knapsack([(3, 4), (4, 5), (2, 3), (5, 8)], 9))
```

Going backwards uses each item once. Going forwards allows it many times. One line of difference between two problems.

## Families to know

| Family | State | Examples |
|---|---|---|
| One line | position | climbing stairs, best days to trade |
| Two sequences | (i, j) | edit distance, longest common subsequence |
| Knapsack | (item, budget) | equal partition, coin change |
| Intervals | (start, end) | order of matrix products, optimal search tree |
| Trees | node | largest set without neighbours |
| Subsets | bit mask | shortest tour through up to 20 cities |

!!! Define a small state, write the recurrence, solve each state once. Cost is states times choices.

?? How do you notice that dynamic programming could help?
- The input is sorted
+ The recursion reaches the same smaller problem by different ways
- The problem has numbers in it
>> Overlapping subproblems are the sign. If all subproblems differ, as in merge sort, there is nothing to remember.

@src MIT 6.006 Lecture 15: Dynamic programming | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-15-dynamic-programming-part-1-srtbot-fib-dags-bowling/
@src Algorithms by Jeff Erickson: Dynamic programming | https://jeffe.cs.illinois.edu/teaching/algorithms/book/03-dynprog.pdf

=== graph-algorithms | Graph algorithms | 2 | graphs, heaps

Five questions about graphs come up again and again: is there a way, what is the cheapest way, in what order, how to connect everything cheaply, and what belongs together.

## The cheapest way: Dijkstra

BFS counts steps. When edges have costs, always continue from the *closest* place not finished yet. A heap finds it.

```py run Dijkstra
import heapq

def dijkstra(graph, start):
    cost, heap = {}, [(0, start)]
    while heap:
        c, node = heapq.heappop(heap)
        if node in cost: continue            # already reached more cheaply
        cost[node] = c
        for other, w in graph[node]:
            if other not in cost: heapq.heappush(heap, (c + w, other))
    return cost

roads = {"A": [("B", 4), ("C", 1)], "B": [("D", 1)], "C": [("B", 2), ("D", 6)], "D": []}
print(dijkstra(roads, "A"))
```

When a node leaves the heap, its cost is final, because every other way would start with something at least as expensive. With **negative** costs this is no longer true. Then use **Bellman–Ford**, which also finds negative loops.

**A\*** adds a guess of the distance that remains, such as the straight line. If the guess is never too high, the result is still the best and far fewer places are visited. Games and maps use it. Real map services also precompute shortcuts, or a route across a continent would take seconds.

## In what order: topological sort

Tasks that need others first form a directed graph without loops. Do whatever needs nothing, cross it out, repeat.

```py run Build order, and finding a loop
from collections import deque

def order(needs):
    left = {t: len(n) for t, n in needs.items()}
    unlocks = {t: [x for x in needs if t in needs[x]] for t in needs}
    ready, done = deque(t for t in needs if not left[t]), []
    while ready:
        t = ready.popleft(); done.append(t)
        for x in unlocks[t]:
            left[x] -= 1
            if not left[x]: ready.append(x)
    return done if len(done) == len(needs) else f"loop among {sorted(t for t in left if left[t])}"

print(order({"deploy": ["test", "build"], "test": ["build"], "build": ["fetch"], "fetch": []}))
print(order({"a": ["b"], "b": ["a"], "c": []}))
```

Package managers, spreadsheets, build tools and data pipelines all do this. Python has it ready in `graphlib`.

## Connect everything cheaply: spanning trees

Connect all houses to the network with the least cable. **Kruskal:** sort the edges by cost, and take each one that joins two separate groups. [Union-find](#tries-and-union-find) tells you whether they are separate. **Prim** grows one tree from a start, much like Dijkstra.

## What belongs together

- **Connected components:** start a search from every node not seen yet. The number of starts is the number of parts.
- **Strongly connected components** (Tarjan, Kosaraju): groups in a directed graph where everyone can reach everyone. They reveal circular dependencies between modules.
- **PageRank:** a node is important if important nodes point to it.

## Flow

How much can go through a network whose pipes have limits? The **max-flow min-cut** theorem says: exactly as much as the narrowest cut through it. Matching people to jobs is a flow problem in disguise.

| Question | Algorithm | Cost |
|---|---|---|
| Fewest steps | BFS | $O(n + e)$ |
| Cheapest, no negative costs | Dijkstra | $O((n + e)\log n)$ |
| Cheapest, with negative costs | Bellman–Ford | $O(n \cdot e)$ |
| Cheapest between all pairs | Floyd–Warshall | $O(n^3)$ |
| Order of tasks | Topological sort | $O(n + e)$ |
| Cheapest network | Kruskal, Prim | $O(e \log n)$ |

!!! First name the question: reach, cheapest, order, connect or group. Then the algorithm is a standard one.

?? Why does Dijkstra fail with negative costs?
- It gets into an endless loop
+ It treats a node as finished, though a later negative edge could make it cheaper
- Heaps can't hold negative numbers
>> Its promise is "nothing cheaper can come later". A negative edge breaks that promise.

@src MIT 6.006 Lecture 13: Dijkstra's algorithm | https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
@src Red Blob Games: Introduction to A* | https://www.redblobgames.com/pathfinding/a-star/introduction.html
@src CP-Algorithms: Graphs | https://cp-algorithms.com/graph/breadth-first-search.html

=== string-algorithms | Searching in text | 3 | hash-tables, two-pointers

Finding a word in a text looks easy. Doing it over gigabytes, or for thousands of words at once, needs better ideas.

## The simple way and its weakness

Try every position. Usually quick, because most positions fail at the first letter. But searching `aaaab` in a long row of `a` compares nearly everything: $O(n \cdot m)$.

## Rolling hash: Rabin–Karp

Compare fingerprints instead of texts. When the window moves by one letter, the fingerprint can be *updated* rather than calculated again.

```py run Rabin–Karp
def find_all(text, word, base=257, mod=2**61 - 1):
    m, target, h = len(word), 0, 0
    top = pow(base, m - 1, mod)
    for a, b in zip(word, text): target, h = (target * base + ord(a)) % mod, (h * base + ord(b)) % mod
    found = []
    for i in range(len(text) - m + 1):
        if h == target and text[i:i + m] == word: found.append(i)   # check, in case of a collision
        if i + m < len(text):
            h = ((h - ord(text[i]) * top) * base + ord(text[i + m])) % mod
    return found

print(find_all("abracadabra", "abra"))
```

Rolling hashes do more than find words. `rsync` and backup tools use them to cut files into pieces at places decided by the *content*. If you insert one byte at the start, only the first piece changes, not all of them.

## Never go back: KMP

Knuth, Morris and Pratt noticed: after a partial match, you already know the letters you have just read. A small table says how far the word matches *itself*, so the text pointer never moves back. The cost is always $O(n + m)$.

```py run KMP
def kmp(text, word):
    fall, k = [0] * len(word), 0
    for i in range(1, len(word)):
        while k and word[i] != word[k]: k = fall[k - 1]
        k += word[i] == word[k]; fall[i] = k
    k, found = 0, []
    for i, ch in enumerate(text):
        while k and ch != word[k]: k = fall[k - 1]
        k += ch == word[k]
        if k == len(word): found.append(i - k + 1); k = fall[k - 1]
    return fall, found

print(kmp("ababcababab", "abab"))
```

In practice, `grep` is even faster: **Boyer–Moore** compares from the *end* of the word and often jumps by its whole length.

## Many words at once

**Aho–Corasick** is a [trie](#tries-and-union-find) of all words with fallback links as in KMP. One pass finds them all. Virus scanners and content filters work like this.

## Search the same text many times

Prepare the *text*: a **suffix array** lists all endings of the text in sorted order, so any piece is found by binary search. For documents, an **inverted index** maps each word to the documents that contain it. That is how [search engines](#search-engines) work.

## Regular expressions can explode

Many engines try possibilities by backtracking. Some patterns need exponential time on unlucky input: `(a+)+$` on a long row of `a` followed by `b`. Attackers use this to freeze servers. It is called **ReDoS**. Engines such as RE2 (used by Go) and Rust's `regex` guarantee linear time. Don't run patterns from users on the others.

!!! Compare fingerprints, never re-read letters, or prepare the text. And treat regular expressions on foreign input with care.

?? Why do backup tools cut files by a rolling hash and not every 4 MB?
- It makes the pieces smaller
+ Inserting something early in the file moves only one boundary, so the other pieces stay the same
- Hashes compress the data
>> With fixed sizes, one new byte moves every later boundary and every piece looks new.

@src Russ Cox: Regular expression matching can be simple and fast | https://swtch.com/~rsc/regexp/regexp1.html
@src OWASP: Regular expression denial of service | https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS
@src CP-Algorithms: Prefix function, KMP | https://cp-algorithms.com/string/prefix-function.html

=== bit-tricks | Working with bits | 2 | numbers-in-memory

Sometimes a whole set fits in one number. Bit operations are the cheapest thing a processor does.

## The operators

| Written | Meaning | Use |
|---|---|---|
| `a & b` | bits set in both | test, keep |
| `a \| b` | bits set in either | switch on |
| `a ^ b` | bits that differ | flip |
| `~a` | all bits turned around | |
| `a << n` | shift left | times 2ⁿ |
| `a >> n` | shift right | divide by 2ⁿ |

## Flags in one number

```py run File permissions
READ, WRITE, RUN = 4, 2, 1

mode = READ | WRITE
print(bool(mode & WRITE), bool(mode & RUN))
mode |= RUN            # switch on
mode &= ~WRITE         # switch off
print(bin(mode), "=", mode)
print([f"{'r' * bool(m & 4) or '-'}{'w' * bool(m & 2) or '-'}{'x' * bool(m & 1) or '-'}" for m in (7, 5, 4)])
```

`chmod 754` is three such numbers: for the owner, the group and everybody else.

## Four tricks worth knowing

```py run Small and useful
n = 0b101100
print(bin(n & -n), "the lowest set bit")
print(bin(n & (n - 1)), "without it")
print(n & (n - 1) == 0, 64 & 63 == 0, "is it a power of two?")
print(n.bit_count(), "bits are set")

nums, lonely = [4, 7, 2, 7, 4], 0
for x in nums: lonely ^= x
print(lonely, "appears only once")
```

Xor with itself is 0, so all pairs cancel out and the lonely number stays. RAID 5 disks use the same trick: the parity disk stores the xor of the others, and any single lost disk is the xor of what remains.

## Subsets as numbers

The numbers from 0 to 2ⁿ − 1 are all subsets of n things. Bit i says whether thing i is in.

```py run All subsets
things = ["tea", "milk", "jam"]
print([[t for i, t in enumerate(things) if mask >> i & 1] for mask in range(8)])
```

## Where it matters

- **IP networks:** `192.168.1.77 & 255.255.255.0` gives the network. See [IP addresses](#ip-and-routing).
- **Bitmaps** in databases: one bit for each row and value. "Red and large" is a single `&` over millions of rows.
- **Chess programs:** a board is 64 squares, one 64-bit number for each kind of piece.
- **Compression, hashing, cryptography.**

In everyday code, prefer clear names over clever bits. `n % 2 == 0` is as fast as `n & 1 == 0`, because the compiler knows the trick too.

!!! One number can hold a set. `&` tests, `|` adds, `& ~` removes, `^` flips, and xor of equal things is nothing.

?? What does `x & (x - 1)` do?
- Divides x by 2
+ Switches off the lowest set bit
- Counts the bits
>> Subtracting 1 turns the lowest 1 into 0 and the zeros below it into ones. The `&` clears them all.

@src Bit Twiddling Hacks | https://graphics.stanford.edu/~seander/bithacks.html
@src Python docs: Bitwise operations | https://docs.python.org/3/library/stdtypes.html#bitwise-operations-on-integer-types

=== hard-problems | What computers can't do | 3 | graph-algorithms, dynamic-programming

Some problems have no fast algorithm that anyone knows, and some have none at all. Recognising them saves you months.

## Easy to check, hard to find

**P** is the set of problems that can be *solved* in polynomial time, such as sorting and shortest paths. **NP** is the set whose solutions can be *checked* in polynomial time. A filled Sudoku is quickly checked. Filling one in general is hard.

Is P = NP? If checking is easy, is finding always easy too? Nearly everybody believes not. Nobody has proved it. There is a prize of one million dollars.

**NP-complete** problems are the hardest in NP. If you could solve *one* of them quickly, you could solve them all. Thousands are known:

- **Travelling salesman** (as a yes-or-no question): a tour through all cities shorter than L?
- **Knapsack, bin packing:** fit things into limited space.
- **SAT:** can these logical conditions all be true?
- **Graph colouring:** colour a map, make a timetable, assign registers in a compiler.

## You meet one at work. What now?

"Assign the drivers to tours in the best way." "Place services on as few machines as possible." These are NP-hard. Don't look for the perfect fast algorithm. Ask:

1. **Is the input small?** For 20 items, trying all subsets is fine.
2. **Is there something special?** Trees, intervals or small numbers often make it easy. Knapsack with a small budget is quick with [dynamic programming](#dynamic-programming).
3. **Is good enough good enough?** Greedy, or improve step by step. Many approximations come with a guarantee.
4. **Can a solver do it?** SAT, constraint and integer programming solvers handle surprisingly large practical cases.

```py run Improve step by step: 2-opt for a round trip
from math import dist
import random
random.seed(7)
cities = [(random.random(), random.random()) for _ in range(40)]
def length(t): return sum(dist(cities[t[i - 1]], cities[t[i]]) for i in range(len(t)))

tour = list(range(40)); print(f"at random: {length(tour):.2f}")
better = True
while better:
    better = False
    for i in range(1, 39):
        for j in range(i + 1, 40):
            new = tour[:i] + tour[i:j + 1][::-1] + tour[j + 1:]     # turn one piece around
            if length(new) < length(tour) - 1e-9: tour, better = new, True
print(f"improved:  {length(tour):.2f}")
```

There are about 10⁴⁶ possible tours. This finds a good one in moments, without a promise that it is the best.

## No algorithm at all

In 1936, Alan Turing showed that no program can decide for *every* program whether it will stop. Suppose `halts(p)` existed. Write a program that asks `halts` about itself and then does the opposite. Whatever `halts` says is wrong. So it can't exist.

This **halting problem** has practical children: no tool can find *all* bugs without false alarms, and no compiler can remove *all* dead code. Useful tools therefore choose: they miss some things, or they warn too often.

## Hard is useful

Modern cryptography depends on problems that are easy in one direction and hard in the other. A large quantum computer would break the ones used in RSA and elliptic curves, though none exists today that is big enough. New methods, standardised in 2024, rest on other problems, and browsers have already begun to use them.

!!! If your problem is NP-hard, change the question: small, special, good enough, or a solver. And no tool can decide everything about programs.

?? Your manager wants the *guaranteed best* delivery routes for 500 stops, calculated in a second. What do you answer?
- We need a faster server
+ A very good route is possible in that time, a proof that it is the best usually isn't
- It is impossible to calculate any route
>> Finding tours close to the best is routine. The guarantee is the expensive part, and seldom worth it.

@src Clay Mathematics Institute: P vs NP | https://www.claymath.org/millennium/p-vs-np/
@src MIT 18.404J: Theory of Computation | https://ocw.mit.edu/courses/18-404j-theory-of-computation-fall-2020/
@src NIST: First finalized post-quantum encryption standards | https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards

=== coding-interviews | Solving problems under pressure | 2 | two-pointers, graphs, dynamic-programming

Coding interviews test a narrow skill: solve a small problem in 40 minutes while talking. It can be practised, and the method is useful outside interviews as well.

## A schedule for 40 minutes

| Minutes | Do |
|---|---|
| 0 to 5 | **Understand.** Repeat the problem. Ask about sizes, empty input, duplicates, negative numbers. Make two examples |
| 5 to 12 | **Plan.** Say the simple solution and its cost. Then look for the wasted work |
| 12 to 30 | **Write.** Clear names, small functions |
| 30 to 38 | **Test.** Walk through an example with your finger. Then the edges |
| 38 to 40 | **Sum up.** Time, memory, what you would do with more time |

Say what you think. A person who is silent for 15 minutes can't get help and can't get credit.

## Let the size tell you

| Input size | Cost that fits in a second | Think of |
|---|---|---|
| up to 12 | $O(n!)$ | all orders |
| up to 20 | $O(2^n)$ | subsets, bit masks |
| up to 500 | $O(n^3)$ | dynamic programming on ranges |
| up to 5,000 | $O(n^2)$ | pairs, two-sequence tables |
| up to a million | $O(n \log n)$ | sort, heap, binary search |
| more | $O(n)$ or $O(\log n)$ | one pass, hash table, formula |

## Let the words tell you

| You read | Try |
|---|---|
| "sorted" | binary search, two pointers |
| "all combinations" | backtracking |
| "how many ways", "best value" | dynamic programming |
| "k largest", "next event" | heap |
| "continuous piece" | sliding window, prefix sums |
| "shortest number of steps" | BFS |
| "depends on", "before" | topological sort |
| "groups", "connected" | union-find, DFS |
| "starts with" | trie |
| "nested", "matching" | stack |

## An example, thought through

*Group words that are anagrams of each other.*

Simple: compare every pair, sort both words each time. For $n$ words that is quadratic. **Where is the waste?** The same word is sorted again and again. **What do anagrams share?** The same letters. So make something equal for all of them, and use it as a key.

```py run Group by what they share
def group(words):
    groups = {}
    for w in words: groups.setdefault("".join(sorted(w)), []).append(w)
    return list(groups.values())

print(group(["eat", "tea", "tan", "ate", "nat", "bat"]))
print(group([]), group([""]))
```

"Find a key that is equal for things that belong together" is a pattern that solves dozens of problems.

## How to practise

- By pattern, not at random: ten problems with sliding windows, then ten with heaps.
- Stop after 30 minutes without progress. Read the solution, understand it, and write it again the next day *from memory*.
- 100 problems understood beat 500 copied.
- Do some aloud, with a friend and a timer.

Senior interviews also test [low-level design](#lld-method), [system design](#design-method) and stories about your work.

!!! Understand, plan, write, test, and talk the whole time. The size of the input tells you which cost is allowed.

?? The problem says n can be 200,000. Your idea compares every pair. What now?
- Write it, computers are fast
+ Look for the repeated work, because 20 billion pairs are too many
- Ask for a smaller input
>> Aim for n log n: sort first, or remember what you have seen in a hash table.

@src NeetCode: Practice by pattern | https://neetcode.io/practice
@src Tech Interview Handbook | https://www.techinterviewhandbook.org/
@src LeetCode | https://leetcode.com/
