%% Maths for programmers | Computer science | coral | The small part of maths that programmers use every week: logic, sets, proof, counting, chance and graphs.

=== logic | Logic | 1 | decisions-and-loops

Every `if` is a small piece of logic. Knowing a few rules lets you simplify conditions and find mistakes in them.

## Three operations

| a | b | a and b | a or b | not a | a xor b |
|---|---|---|---|---|---|
| false | false | false | false | true | false |
| false | true | false | true | true | true |
| true | false | false | true | false | true |
| true | true | true | true | false | false |

**Xor** means "exactly one of the two". In code, `a != b` does it for booleans.

## De Morgan's laws

To turn a condition around, turn each part around **and** swap `and` with `or`:

$$\neg(a \land b) = \neg a \lor \neg b \qquad \neg(a \lor b) = \neg a \land \neg b$$

"Not (logged in and paid)" is "not logged in **or** not paid". Forgetting to swap is a classic bug. A computer can check a law by trying every case:

```py run Check all cases
from itertools import product

def same(f, g, n):
    return all(f(*v) == g(*v) for v in product([False, True], repeat=n))

print(same(lambda a, b: not (a and b), lambda a, b: not a or not b, 2))
print(same(lambda a, b: not (a and b), lambda a, b: not a and not b, 2))
print(same(lambda a, b, c: a and (b or c), lambda a, b, c: (a and b) or (a and c), 3))
```

## If … then

"If it rains, the street is wet" says nothing about dry days. $a \Rightarrow b$ is only false when $a$ is true and $b$ is false.

- The **contrapositive** means the same: *if the street isn't wet, it isn't raining*.
- The **converse** doesn't: *if the street is wet, it is raining*. Someone may have washed a car.

Mixing these up happens in real debugging: "When the cache is broken, pages are slow. Pages are slow, so the cache is broken." That is the converse, and it doesn't follow.

## For all, there exists

$\forall x$ means "for every x", $\exists x$ means "there is at least one x". In Python they are `all(...)` and `any(...)`. Turning them around swaps them: *not all tests pass* means *there is a test that fails*. To show that a "for all" is false, one counterexample is enough. No number of successful tests proves it true.

```py run The empty case surprises people
print(all([]), any([]))
```

"All zero of my children are astronauts" is true. A check such as `all(server.ok for server in servers)` says "healthy" when the list is empty.

!!! Turning a condition around swaps `and` with `or`, and "all" with "some". A true "if a then b" says nothing about "if b then a".

?? What is the opposite of `x > 0 and x < 10`?
- `x < 0 and x > 10`
+ `x <= 0 or x >= 10`
- `x <= 0 and x >= 10`
>> Turn both parts around and swap `and` for `or`. The third answer can never be true.

@src MIT 6.042J: Mathematics for Computer Science | https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-spring-2015/
@src Open Logic: forall x, an introduction to formal logic | https://forallx.openlogicproject.org/

=== sets-and-functions | Sets, relations and functions | 1 | logic

Databases, types and permissions are all sets in disguise. The words here return in many later modules.

## Sets

A set is a collection without order or repetition. $A \cup B$ (union) has everything in either, $A \cap B$ (intersection) what is in both, $A \setminus B$ (difference) what is in A only. $A \subseteq B$ says that all of A is in B.

```py run Permissions as sets
editor = {"read", "write"}
admin = editor | {"delete", "invite"}
needed = {"read", "delete"}
print(needed <= editor, needed <= admin)
print("editor lacks:", needed - editor)
```

A set with $n$ items has $2^n$ subsets, because each item is either in or out. That is why "try all combinations" stops working at around 25 items.

## Relations

A **relation** is a set of pairs: who follows whom, which student takes which course. A table in a relational database is exactly this, with more columns. That is where the name comes from.

Some properties are worth knowing by name:

| Property | Meaning | Example |
|---|---|---|
| Reflexive | everything is related to itself | "is the same age as" |
| Symmetric | if a to b, then b to a | "is married to" |
| Transitive | if a to b and b to c, then a to c | "is older than" |

With all three you have an **equivalence**: it divides things into groups, such as "same customer" when you merge duplicates. A sort needs a transitive comparison. If yours says a < b, b < c and c < a, the result is nonsense, and some libraries crash.

## Functions

A mathematical function gives exactly one output for each input.

- **Injective** (one to one): different inputs, different outputs. Ids should be like this.
- **Surjective** (onto): every possible output is used.
- **Bijective**: both. Then it can be undone, as in encryption or a lossless file format.

A **hash function** takes endless possible inputs to a limited number of outputs. So it *can't* be injective: two inputs must share an output somewhere. This is the **pigeonhole principle**: with 11 pigeons in 10 holes, some hole has two. It also shows that no program can make *every* file smaller.

!!! Sets describe groups, relations describe pairs, functions map each input to one output. If there are more inputs than outputs, some must collide.

?? A service creates ids by taking the first 6 digits of a hash. It has 2 million users. What is certain?
+ At least two users share an id
- Ids are unique, because hashes are unique
- Nothing can be said
>> Six decimal digits give one million values. Two million users can't all have their own. That is the pigeonhole principle.

@src MIT 6.042J readings: Sets and relations | https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-spring-2015/pages/readings/
@src Discrete Mathematics: An Open Introduction | https://discrete.openmathbooks.org/dmoi3/dmoi.html

=== proof-and-invariants | Proof and invariants | 2 | logic, recursion

Tests show that code works for the inputs you tried. A proof shows that it works for all of them. You will rarely write one out, but thinking this way makes your code better.

## Induction

To show something for every whole number:

1. Show it for the first one.
2. Show that *if* it holds for $n$, it holds for $n + 1$.

Like dominoes: the first one falls, and each knocks over the next. For $1 + 2 + \dots + n = \frac{n(n+1)}{2}$: it holds for 1. If it holds for $n$, then adding $n + 1$ gives $\frac{n(n+1)}{2} + (n + 1) = \frac{(n+1)(n+2)}{2}$, which is the formula for $n + 1$. Done, for all numbers.

This sum is worth knowing by heart. Two nested loops over the same list do about $n^2/2$ steps for this reason.

## Loop invariants

An **invariant** is a statement that is true before the loop, and stays true after every round. When the loop ends, it tells you that the result is right.

```py run An invariant, checked while it runs
def largest(items):
    best = items[0]
    for i in range(1, len(items)):
        assert best == max(items[:i])       # invariant: best is the largest so far
        if items[i] > best:
            best = items[i]
    assert best == max(items)
    return best

print(largest([3, 9, 2, 9, 4]))
```

Ask three things: Is it true at the **start**? Does each round **keep** it? Does it give the answer at the **end**? Then add: does the loop **stop**? If you can say the invariant in one sentence, you understand the loop. If you can't, there is probably a bug.

## Invariants for data

The idea goes beyond loops. "The balance is never negative." "Every order has a customer." "This list is always sorted." Such rules hold *between* operations. A good class or database makes them impossible to break. See [constraints](#database-design) and [aggregates](#domain-driven-design).

## Contradiction

Suppose the opposite and show that it leads to nonsense. *There is no largest prime number: suppose there were, multiply all primes, add 1. No prime divides the result, so there must be another prime.* The proof that some problems can never be [solved by a program](#hard-problems) works the same way.

## Tools that prove

**TLA+** checks every possible order of events in a design. Amazon has used it to find rare faults in the designs of its storage and database services before customers did. **Lean**, **Coq** (now called Rocq) and **Dafny** check proofs about real code. They are worth it for a consensus protocol, not for a web form.

!!! Find the statement that every step keeps true. If you can say it, you can trust the code, or see why you shouldn't.

?? In binary search, what is the invariant?
- The list gets sorted a little more each round
+ If the wanted item is in the list, it lies between `low` and `high`
- `low` is always 0
>> Each round cuts away half where it can't be. The statement stays true until there is nothing left.

@src MIT 6.042J: Proofs and induction | https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-spring-2015/
@src Newcombe and others: How Amazon Web Services uses formal methods | https://www.amazon.science/publications/how-amazon-web-services-uses-formal-methods
@src Leslie Lamport: The TLA+ home page | https://lamport.azurewebsites.net/tla/tla.html

=== counting-and-chance | Counting and chance | 2 | sets-and-functions

How many combinations? How likely is a collision? Engineers answer such questions all the time: for passwords, ids, retries and failures.

## Counting

- **And** multiplies: 3 shirts and 4 trousers give 12 outfits.
- **Or** adds, if nothing is counted twice.
- Orders of $n$ things: $n! = n \cdot (n-1) \cdots 1$. Ten cities can be visited in 3.6 million orders, twenty in 2.4 quintillion.
- Choosing $k$ out of $n$ without order: $\binom{n}{k} = \frac{n!}{k!\,(n-k)!}$.

```py run Sizes worth feeling
from math import comb, factorial, log2
print(factorial(10), f"{factorial(20):.1e}")
print("lottery, 6 of 49:", comb(49, 6))
for name, n in [("8 small letters", 26**8), ("4 words of 7776", 7776**4), ("UUID v4", 2**122)]:
    print(f"{name:16} {n:.1e} possibilities, {log2(n):.0f} bits")
```

One **bit** doubles the possibilities. "Bits of entropy" is just how many times you would have to halve.

## Independent failures

A server works 99% of the time. Your page needs five such services, all of them: $0.99^5 = 0.951$. Now 5% of the time something is missing. If instead you have two copies and need only *one*, it fails when both fail: $0.01^2 = 0.0001$.

**In a row, the chances multiply against you. Side by side, they multiply for you.** The word that matters is *independent*. Two copies on the same power supply fail together.

@chart availability | Parts in a row, and copies side by side

## The birthday surprise

In a group of 23 people, the chance that two share a birthday is above 50%. There are few people but 253 *pairs*. For ids, the rule of thumb is: with $N$ possible values, expect the first collision after about $\sqrt{N}$ of them.

```py run How many random ids are safe?
from math import exp
def collision(n, bits): return 1 - exp(-n * n / 2 ** (bits + 1))

for bits in (32, 64, 122):
    print(bits, "bits:", *(f"{n:.0e} ids {collision(n, bits):.1e}" for n in (10**5, 10**9)), sep="  ")
```

With 32 bits, a hundred thousand ids are already risky. With the 122 random bits of a UUID, a billion are fine.

## Expected value

The average in the long run: multiply each outcome by its chance and add up. If a request fails with chance $p$ and you retry until it works, you need $\frac{1}{1-p}$ tries on average. At $p = 0.5$ that is two, at $p = 0.9$ ten. So retries double or multiply the load exactly when a service is struggling. [Resilience patterns](#resilience) deals with it.

!!! "And" multiplies, "or" adds. Chains of dependencies multiply failures, independent copies multiply safety. Collisions come after about the square root.

?? A request passes through 10 services in a row, each available 99.9% of the time. How available is the whole?
- 99.9%
+ About 99%
- 99.99%
>> 0.999 to the power of 10 is about 0.990. That is over seven hours of trouble a month instead of 43 minutes.

@src Harvard Stat 110: Probability | https://stat110.hsites.harvard.edu/
@src RFC 9562: Universally unique identifiers | https://www.rfc-editor.org/rfc/rfc9562

=== modular-and-information | Remainders, logarithms and information | 2 | counting-and-chance

Three small tools from maths that appear in nearly every system: clocks, halving, and the size of a message.

## Clock arithmetic

`a mod n` is the rest after dividing by $n$. It is a clock with $n$ hours. You can add and multiply along the way and take the rest at any time, with the same result.

- `hash(key) % servers` spreads keys over servers.
- A ring buffer writes at `position % size`.
- Check digits on credit cards and books find typing mistakes.
- Cryptography lives here: RSA and Diffie–Hellman are powers on a very large clock.

```py run Two people agree on a secret in public
p, g = 2_147_483_647, 16807          # known to everybody
alice, bob = 987_654_321, 123_456_789  # each keeps one secret
A, B = pow(g, alice, p), pow(g, bob, p)  # sent in the open
print(pow(B, alice, p) == pow(A, bob, p))
```

That is the Diffie–Hellman key exchange. Going forward is quick. Finding `alice` from `A` is believed to be infeasible when the numbers are hundreds of digits long. Every secure web page starts with a relative of this.

A warning about languages: `-7 % 3` is 2 in Python and `-1` in C, Java and JavaScript. An index worked out with a negative number can fall out of the array.

## Logarithms

$\log_2 n$ is how many times you can halve $n$ until you reach 1.

| n | log₂ n |
|---|---|
| 1,000 | about 10 |
| 1,000,000 | about 20 |
| 1,000,000,000 | about 30 |

Whenever an algorithm throws away half at each step, its cost is a logarithm. Thirty steps to find one among a billion. This is why indexes in databases feel instant.

## Information

A message that you expected tells you little. A surprise tells you much. Shannon measured it: something with probability $p$ carries $-\log_2 p$ bits. The average over all messages is the **entropy**:

$$H = -\sum_i p_i \log_2 p_i$$

No lossless compression can get below it on average.

```py run Why some files shrink and others don't
import os, zlib
from collections import Counter
from math import log2

def entropy(data):
    return -sum(c / len(data) * log2(c / len(data)) for c in Counter(data).values())

for name, data in [("one letter", b"a" * 10000), ("text", b"the quick brown fox jumps over the lazy dog. " * 222), ("random", os.urandom(10000))]:
    size = len(zlib.compress(data))
    print(f"{name:10} {round(entropy(data), 1)} bits per byte, compressed to {'less than 2%' if size < 200 else 'about 100%'}")
```

Random or already compressed or encrypted data doesn't shrink. So compress *before* you encrypt, and don't zip JPEG files.

!!! Modulo wraps around, logarithms count halvings, entropy says how small a message can get.

?? A sorted phone book has 1 million names. How many looks does it take, halving each time?
- 1,000
+ About 20
- 500,000
>> 2 to the power of 20 is a little more than a million.

@src Khan Academy: Modular arithmetic | https://www.khanacademy.org/computing/computer-science/cryptography/modarithmetic/a/what-is-modular-arithmetic
@src Shannon: A mathematical theory of communication | https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf
@src MacKay: Information Theory, Inference, and Learning Algorithms (free) | https://www.inference.org.uk/itprnn/book.html
