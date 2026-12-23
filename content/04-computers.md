%% How computers work | Computer science | coral | From bits and gates to caches and many cores, so that performance stops being a mystery.

=== numbers-in-memory | Numbers in a computer | 1 | values-and-names

Memory holds only bits: on or off. Everything else, including numbers, text, pictures and programs, is an agreement about what the bits mean.

## Binary and hexadecimal

In 13, the digits count tens and ones. In binary, they count powers of two: `1101` is 8 + 4 + 0 + 1 = 13. Eight bits are a **byte**, 0 to 255. Long rows of bits are hard to read, so people write **hexadecimal**: one digit, 0 to f, for four bits.

```py run Three ways to write a number
n = 0b1101
print(n, bin(200), hex(200), int("ff", 16))
print(f"{0x2F:08b}", "is 2 = 0010 and F = 1111")
r, g, b = bytes.fromhex("FEAA02")
print("the colour #FEAA02 is", r, g, b)
```

## Negative numbers

Nearly every computer uses **two's complement**: with 8 bits, 255 stands for −1, 254 for −2. The highest bit tells the sign. The beauty is that the same adding circuit works for both.

Fixed size means a limit. A 32-bit integer ends at 2,147,483,647. Add one, and it wraps around to a large negative number. This is **integer overflow**.

```py run What C or Java would do
def int32(n):
    n &= 0xFFFFFFFF
    return n - 2**32 if n >= 2**31 else n

print(int32(2_147_483_647 + 1))
low, high = 1_500_000_000, 2_000_000_000
print("the middle, done carelessly:", int32(low + high) // 2)
print("the middle, done well:", low + (high - low) // 2)
```

That second line was a real bug in the binary search of Java's library for years. In January 2038, systems that still count seconds since 1970 in 32 bits will overflow. Python's integers grow as needed, which is slower but safe.

## Floating point

A `float` is scientific notation in binary: a sign, 53 significant bits and an exponent, in 64 bits. It covers a huge range with about 16 digits of precision.

```py run Limits of a float
from decimal import Decimal
print(Decimal(0.1))                       # what is really stored
print(2.0**53 == 2.0**53 + 1)             # the gaps grow with the number
print((0.1 + 0.2) + 0.3 == 0.1 + (0.2 + 0.3))
print(float("nan") == float("nan"), 1e308 * 10)
print(sum([0.1] * 10), "but", __import__("math").fsum([0.1] * 10))
```

- 0.1 can't be stored exactly.
- Above 2⁵³, not every whole number exists. JavaScript numbers are floats, so large ids from a database must travel as text.
- The order of additions changes the result.
- `NaN`, "not a number", isn't equal to itself.

## Byte order

The number 1 in 32 bits can be stored as `00 00 00 01` (**big-endian**, used in network protocols) or `01 00 00 00` (**little-endian**, used by nearly every processor today). It matters when you read raw data that another machine wrote.

!!! Bits have no meaning of their own. Integers have limits, floats have gaps. Know which one you use.

?? Your API sends the id 9007199254740993 as a JSON number to a browser. What may happen?
+ JavaScript shows a slightly different number
- The browser refuses the JSON
- Nothing, numbers are exact
>> It is above 2 to the power of 53. JavaScript rounds to the nearest float, 9007199254740992. Send ids as strings.

@src What every computer scientist should know about floating-point arithmetic | https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html
@src Joshua Bloch: Nearly all binary searches and mergesorts are broken | https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/
@src Computer Systems: A Programmer's Perspective | https://csapp.cs.cmu.edu/

=== gates-to-cpu | From switches to a processor | 2 | numbers-in-memory, logic

A processor is billions of tiny switches. A few clever combinations of them can calculate, remember and follow instructions.

## Switches become logic

A **transistor** is a switch that another signal controls. Four of them make a NAND gate: its output is off only when both inputs are on. From NAND alone you can build every other gate, and from gates every circuit.

```py run An adder made of NAND
def nand(a, b): return 1 - (a & b)
def xor(a, b):
    c = nand(a, b)
    return nand(nand(a, c), nand(b, c))
def and_(a, b): return nand(nand(a, b), nand(a, b))
def or_(a, b): return nand(nand(a, a), nand(b, b))

def full_adder(a, b, carry):
    s = xor(a, b)
    return xor(s, carry), or_(and_(a, b), and_(s, carry))

def add(x, y, bits=8):
    carry, out = 0, 0
    for i in range(bits):
        s, carry = full_adder(x >> i & 1, y >> i & 1, carry)
        out |= s << i
    return out

print(add(87, 45), add(200, 100), "(8 bits overflow)")
```

This is how hardware adds: bit by bit, with a carry, only all at once and with tricks to make the carry faster.

## Logic that remembers

If the output of a gate feeds back into its input, it can hold a value. That is a **flip-flop**: one bit of memory. Sixty-four side by side are a **register**, the fastest storage there is. A **clock** ticks a few billion times a second and says when registers take their new values.

## The parts of a processor

| Part | Job |
|---|---|
| **Registers** | A few dozen values in use right now |
| **ALU** | Adds, compares, shifts, does logic |
| **Program counter** | The address of the next instruction |
| **Control unit** | Reads the instruction and switches the right paths |
| **Caches** | Copies of memory, close by |

## Fetch, decode, execute

The processor repeats one loop for as long as it has power: fetch the instruction at the program counter, work out what it means, do it, move on. A jump simply changes the program counter. Both `if` and `while` become jumps.

@diagram fetch-execute | One instruction after another

Instructions and data live in the same memory, as numbers. This idea, the **stored program**, is from the 1940s. It is why a computer can load an app, and also why an attacker who can make data run as code can take over.

!!! Switches make gates, gates make adders and memory, and a clock drives a loop: fetch, decode, execute.

?? How does a processor carry out an `if`?
- It has a special part that understands `if`
+ It compares two values and, depending on the result, changes the address of the next instruction
- It runs both branches and shows one
>> A conditional jump either moves the program counter or lets it go on. Loops work the same way.

@src Nand2Tetris: Build a modern computer from first principles | https://www.nand2tetris.org/
@src MIT 6.004: Computation Structures | https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/
@src Ben Eater: Build an 8-bit computer | https://eater.net/8bit

=== machine-code | Machine code and assembly | 2 | gates-to-cpu

You will hardly ever write assembly. Being able to read a little explains what a compiler does, what a crash means, and why some code is fast.

## One line of C, a few instructions

```c A function
int sum(int *a, int n) {
    int total = 0;
    for (int i = 0; i < n; i++)
        total += a[i];
    return total;
}
```

A compiler turns it into something like this for a 64-bit ARM processor:

```asm The loop, simplified
      mov   w2, 0            ; total = 0
      mov   w3, 0            ; i = 0
loop:
      cmp   w3, w1           ; compare i with n
      b.ge  done             ; if i >= n, jump to done
      ldr   w4, [x0, w3, sxtw 2]  ; load a[i]: address + 4 * i
      add   w2, w2, w4       ; total += a[i]
      add   w3, w3, 1        ; i++
      b     loop
done:
      mov   w0, w2           ; the result goes back in w0
      ret
```

Every line is one instruction: move, compare, jump, load, add. An array is just an address, and `a[i]` is "address plus i times the size of an item". Nothing checks that `i` is inside the array.

Paste any code into [Compiler Explorer](https://godbolt.org/) and watch the instructions change as you edit it.

## A machine of our own

```py run A processor in 20 lines
def run(program, memory):
    regs, pc, steps = [0] * 4, 0, 0
    while True:
        op, *x = program[pc]; pc += 1; steps += 1
        if op == "set":    regs[x[0]] = x[1]
        elif op == "load": regs[x[0]] = memory[regs[x[1]]]
        elif op == "add":  regs[x[0]] += regs[x[1]]
        elif op == "inc":  regs[x[0]] += 1
        elif op == "jge":  pc = x[2] if regs[x[0]] >= regs[x[1]] else pc
        elif op == "jmp":  pc = x[0]
        elif op == "halt": return regs[0], steps

total = [("set", 0, 0), ("set", 1, 0), ("set", 2, 5),        # total, i, n
         ("jge", 1, 2, 8), ("load", 3, 1), ("add", 0, 3), ("inc", 1), ("jmp", 3),
         ("halt",)]
print(run(total, memory=[10, 20, 30, 40, 50]))
```

The Python interpreter and the Java virtual machine have the same shape: a big loop that reads small instructions.

## The stack in memory

Each call gets a **frame** on the stack: the address to return to, saved registers, local variables. Returning removes it. If a program writes past the end of a local array, it can overwrite the return address, and the function "returns" to code an attacker chose. This **buffer overflow** has been behind famous worms and countless break-ins. Languages that check the bounds, such as Java, Go, Python and Rust, prevent it.

## Instruction sets

**x86-64** (Intel, AMD) and **ARM64** (phones, Apple computers, many cloud servers) are two different languages. A program compiled for one doesn't run on the other without translation. **RISC-V** is an open one that anybody may build.

!!! Compiled code is a list of tiny steps on registers and addresses. An array is an address, and a call is a frame on the stack.

?? Why can a missing bounds check in C be a security problem?
- The program becomes slower
+ Writing past an array can overwrite other data, even the address to return to
- The compiler refuses to build it
>> C writes wherever the address points. If the attacker controls what is written there, they control what the program does next.

@src Compiler Explorer | https://godbolt.org/
@src Aleph One: Smashing the stack for fun and profit | https://phrack.org/issues/49/14
@src Computer Systems: A Programmer's Perspective | https://csapp.cs.cmu.edu/

=== memory-hierarchy | Memory and caches | 2 | machine-code

A processor can add two numbers in a fraction of a nanosecond. Fetching them from main memory takes about a hundred nanoseconds. Most of a processor's design, and much of the art of fast code, is about hiding this gap.

## Numbers to remember

| Where | Size | Time, about |
|---|---|---|
| Register | bytes | 0.3 ns |
| L1 cache | 32 to 128 KB per core | 1 ns |
| L2 cache | about 1 MB | 4 ns |
| L3 cache | tens of MB, shared | 10 to 20 ns |
| Main memory | gigabytes | 100 ns |
| SSD, read 4 KB | terabytes | 50 to 100 µs |
| Same data centre, there and back | | 500 µs |
| Hard disk, seek | terabytes | 5 to 10 ms |
| Across an ocean, there and back | | 100 to 150 ms |

If a register were a page on your desk (one second), main memory would be five minutes away, an SSD more than two days, and a round trip to another continent over ten years. The exact values change with each generation, the ratios much less.

@chart latency-map | How long things take, on a scale that jumps by tens

## How a cache decides

A cache keeps what was used recently and what lies next to it. This works because programs have **locality**:

- **In time:** what you used just now, you will probably use again.
- **In space:** if you read one address, you will probably read the next.

Memory moves in **cache lines** of 64 bytes (128 on Apple's chips). Read one byte, and its neighbours come along for free.

## What it means for your code

```py run The same sum, two walks
SIZE, LINE, CACHE_LINES = 256, 16, 64          # numbers per row, per line, lines that fit

def misses(order):
    cache, count = {}, 0
    for row, col in order:
        line = (row * SIZE + col) // LINE
        if line in cache: del cache[line]      # used again: now the newest
        else:
            count += 1
            if len(cache) == CACHE_LINES: del cache[next(iter(cache))]   # drop the oldest
        cache[line] = True
    return count

n = range(SIZE)
print("row by row:      ", misses((r, c) for r in n for c in n), "slow reads")
print("column by column:", misses((r, c) for c in n for r in n), "slow reads")
```

Both visit the same 65,536 numbers. Walking along the rows loads each line once. Walking down the columns throws every line away before its second use, and causes 16 times as many trips to memory.

Practical consequences:

- **Arrays beat linked lists** in practice, because neighbours in the array are neighbours in memory.
- Put data that is used together next to each other. Databases for analytics store [columns, not rows](#olap-and-columns), for exactly this reason.
- Smaller data is faster data.

## The same idea everywhere

A cache in front of something slow: the processor's cache, the operating system's page cache, Redis in front of a database, a CDN in front of a server, your browser. They share the same questions: *what do I keep, what do I throw out, and when is my copy out of date?*

!!! Memory is a staircase from tiny and fast to huge and slow. Fast programs reuse what they just touched and walk through memory in order.

?? Two programs do the same number of additions. One is five times slower. What is a likely reason?
- Additions take longer for large numbers
+ It jumps around in memory and waits for data
- It has more comments
>> A cache miss costs as much as hundreds of additions. The pattern of access often matters more than the number of operations.

@src Ulrich Drepper: What every programmer should know about memory | https://people.freebsd.org/~lstewart/articles/cpumemory.pdf
@src Latency numbers every programmer should know, by year | https://colin-scott.github.io/personal_website/research/interactive_latency.html
@src Computer Systems: A Programmer's Perspective | https://csapp.cs.cmu.edu/

=== modern-processors | Pipelines, prediction and many cores | 3 | memory-hierarchy

A modern core works on hundreds of instructions at once, in a different order than you wrote, and partly on guesses. It hides this well, until it doesn't.

## Pipelining

A laundry doesn't wait for one load to be washed, dried and folded before it starts the next. A processor does the same with instructions. Each takes many steps, but several finish in every tick.

**Superscalar** cores have several units side by side. **Out-of-order** execution lets an instruction whose data is ready overtake one that is waiting for memory. The results are put back in the right order at the end.

## Branch prediction

At an `if`, the processor doesn't know yet which way to go. It guesses, from what happened before, and goes on. When it is right, which is nearly always, the branch costs almost nothing. When it is wrong, it throws away 10 to 20 cycles of work.

```py run A simple predictor
import random
random.seed(1)

def right_guesses(outcomes):
    state = 2                               # 0,1: guess no. 2,3: guess yes
    right = 0
    for taken in outcomes:
        right += (state >= 2) == taken
        state = min(3, state + 1) if taken else max(0, state - 1)
    return right / len(outcomes)

numbers = [random.randrange(256) for _ in range(10_000)]
print(f"random order: {right_guesses([n >= 128 for n in numbers]):.0%} right")
print(f"sorted:       {right_guesses([n >= 128 for n in sorted(numbers)]):.0%} right")
```

This explains a famous puzzle: the same loop with an `if` can run several times faster over sorted data.

## When guesses leak

In 2018, **Spectre** and **Meltdown** showed that work done on a wrong guess leaves traces in the cache. A program could measure these and read secrets it had no right to see. Fixes in hardware and software cost some speed. A clean abstraction had a hole that nobody had thought about for twenty years.

## SIMD

One instruction, many values: add eight or sixteen numbers at once. Compilers use it for simple loops over arrays. It drives video, compression, JSON parsing and numerical libraries. This is why `numpy` is so much faster than a Python loop.

## Many cores

Since around 2005, single cores have become faster only slowly, because heat is the limit. So we got more of them. Every core has its own caches, and the hardware keeps them in agreement with a **coherence protocol**: before a core writes to a line, the others must drop their copies.

That has a price. If two threads write to two *different* variables in the *same* line, the line travels back and forth all the time. This is **false sharing**, and it can make a parallel program slower than a serial one.

## GPUs

A processor has a few clever cores. A graphics card has thousands of simple ones that do the same step on different data. They are unbeatable for pictures and neural networks, and useless for code full of decisions. Moving the data to the card and back often costs more than the calculation, so batches should be large.

!!! Cores run instructions in parallel, out of order, and on guesses. Predictable code over tidy data lets them. Sharing written data between cores costs time.

?? Two threads increase two separate counters that sit next to each other in memory. The program is slow. Why?
- Counters can't be increased in parallel
+ They share a cache line, which jumps between the cores
- The threads wait for a lock
>> The hardware tracks whole lines, not variables. Putting the counters 64 or 128 bytes apart solves it.

@src Agner Fog: Optimization manuals | https://www.agner.org/optimize/
@src Meltdown and Spectre | https://meltdownattack.com/
@src Algorithmica: Algorithms for modern hardware | https://en.algorithmica.org/hpc/

=== stack-and-heap | Stack, heap and pointers | 2 | machine-code

Where a value lives decides how fast it is, how long it exists, and who must clean it up. Every language makes this choice for you or asks you to make it.

## A program's memory

```text From low to high addresses
code        the instructions, read-only
data        global values and constants
heap        ↓ grows as you ask for memory
  …
stack       ↑ grows with each call
```

@diagram stack-heap | Two places for a value

| | Stack | Heap |
|---|---|---|
| Lives | until the function returns | until someone frees it |
| Getting memory | moves one number: nearly free | must search for a place |
| Size | small, often 1 to 8 MB | nearly all memory |
| Shared between threads | no, each has its own | yes |

## Pointers

A **pointer** is a value that holds an address. It makes sharing and linking possible.

```c Pass the address, not the value
void add_one(int *n) { *n = *n + 1; }    // * follows the address

int main(void) {
    int count = 5;
    add_one(&count);                     // & takes the address
    int *big = malloc(1000 * sizeof(int));  // from the heap
    if (big == NULL) return 1;
    free(big);                           // your job in C
}
```

Python, Java and JavaScript have pointers as well. They call them **references** and don't let you calculate with them. When you "pass an object", you pass its address.

## What can go wrong by hand

| Mistake | Effect |
|---|---|
| **Leak**: never freed | Memory grows until the system kills the program |
| **Use after free** | Reads whatever moved in there. A security hole |
| **Double free** | Damages the heap's own records |
| **Null pointer** | Crash |
| **Out of bounds** | Overwrites something else |

Microsoft and the Chromium project have each reported that about 70% of their serious security faults were of this kind. That is the reason for the move to memory-safe languages.

## Three answers

1. **By hand:** C. Full control, all the risks.
2. **Garbage collection:** Java, Go, Python, JavaScript. The runtime finds what nobody can reach any more. Safe and comfortable, with some cost in memory and pauses. See [garbage collection](#garbage-collection).
3. **Ownership:** Rust. The compiler proves that every value has one owner and that no reference outlives it. No collector, no such bugs, but you must convince the compiler.

A garbage-collected program can still leak. A list that only ever grows, a listener that is never removed, a cache without a limit: everything is still *reachable*, so nothing is collected.

!!! Local values live on the stack and vanish with the call. The heap lasts until someone cleans up: you, a collector, or the compiler's rules.

?? A Java service uses more memory every day until it crashes. Java has a garbage collector. What is likely?
- The collector is switched off
+ Something still holds references, such as a cache without a limit
- Java can't free memory
>> The collector removes only what can't be reached. A map that keeps every session forever is reachable, so it stays.

@src Beej's Guide to C Programming: Pointers | https://beej.us/guide/bgc/html/split/pointers.html
@src The Rust Programming Language: Understanding ownership | https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html
@src The Chromium Projects: Memory safety | https://www.chromium.org/Home/chromium-security/memory-safety/
