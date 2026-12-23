%% Inside databases, and NoSQL | Databases | violet | How databases store, recover, copy and split data, and when something other than tables fits better.

=== pages-and-buffers | Pages, rows and the buffer pool | 3 | why-databases, memory-hierarchy

A database seems to work with rows. Really it works with **pages**: blocks of 4 to 16 KB. Knowing this explains why some queries are quick and others aren't.

## Why pages?

Disks read blocks, not bytes. Reading one byte costs as much as reading 4 KB. So a database packs many rows into a page and always reads the whole page.

@diagram buffer-pool | From the query to the disk

A page has a header, a list of pointers growing from the front, and rows growing from the back. In between is free space. A row is found by *page number and position*. So it can move inside its page without anyone outside noticing.

```py run How many rows fit, how many pages are read?
PAGE = 8192
def pages(rows, row_bytes): return -(-rows // (PAGE // row_bytes))
rows = 10_000_000
print("narrow rows, 100 B: ", f"{pages(rows, 100):>9,} pages")
print("wide rows, 2,000 B: ", f"{pages(rows, 2000):>9,} pages")
print("B-tree levels with 300 keys per page:", next(h for h in range(1, 9) if 300 ** h >= rows))
```

Finding one row through an index reads three or four pages. Reading the whole narrow table is 120,000 pages, the wide one 2.5 million.

## The buffer pool

The **buffer pool** keeps used pages in memory. If your *often used* data fits in it, nearly every read is quick. If not, the database suddenly becomes slow, although nothing changed but the amount of data. This is a cliff, not a slope.

Which page has to go? Plain LRU is a bad idea here: one report that reads the whole table would throw out everything useful. Databases use variants that recognise large scans.

Changed pages are **dirty**. They are written to disk later, in the background. What protects them until then is the [log](#wal-and-recovery).

## Heap and clustered

- **PostgreSQL:** rows lie in a **heap**, in no order. Every index points into it.
- **MySQL (InnoDB), SQL Server:** rows lie *in* the primary key's B-tree (**clustered**). Reading a range of keys is very quick. All other indexes store the primary key, so a long key makes every index larger.

That is why random keys (UUIDv4) hurt MySQL most: each insert lands on another page.

## Large values

A text of 1 MB doesn't fit in a page. It goes elsewhere (in PostgreSQL: **TOAST**), and the row holds a pointer. If you don't ask for the column, it isn't read. Another reason against `SELECT *`.

## Rows or columns

Everything so far stores whole **rows** together: good for "show order 42". For "average price of all orders", a [column store](#olap-and-columns) is right: it reads one column and leaves the others alone.

!!! Databases read pages. What matters is how many, and whether they are in memory. Narrow rows and a hot set that fits in memory make a database quick.

?? A database gets ten times slower within a week, and only the data has grown by 10%. What could it be?
- The network
+ The often-used pages no longer fit in memory, so many reads go to disk
- The SQL got older
>> Memory is about a thousand times faster than an SSD. If only a few per cent of the reads miss, the average collapses.

@src CMU 15-445: Database storage and buffer pools | https://15445.courses.cs.cmu.edu/
@src PostgreSQL docs: Database page layout | https://www.postgresql.org/docs/current/storage-page-layout.html
@src Database Internals, Alex Petrov | https://www.databass.dev/

=== btree-and-lsm | B-trees and LSM trees | 3 | pages-and-buffers, balanced-trees

There are two great ways to store sorted data on disk. One changes in place, the other only ever appends. Nearly every database is built on one of them.

## B-tree: change in place

Read the page, change it, write it back. To find a key takes three or four steps. PostgreSQL, MySQL, SQLite and Oracle work like this.

The cost: if you change 100 bytes, a whole 8 KB page is written, plus the log. And pages are scattered, so writes are random.

## LSM tree: only append

**Log-structured merge tree.** Used by RocksDB, Cassandra, ScyllaDB and many others.

@diagram lsm | From memory to sorted files

1. Write to a log (for safety) and to a sorted table in memory (**memtable**). Done, very quick.
2. When it is full, write it to disk as a sorted file (**SSTable**) that never changes again.
3. In the background, **compaction** merges files, keeps the newest version and drops the deleted.

```py run An LSM tree in miniature
class LSM:
    def __init__(self, limit=3): self.mem, self.files, self.limit = {}, [], limit
    def put(self, k, v):
        self.mem[k] = v
        if len(self.mem) >= self.limit: self.files.insert(0, dict(sorted(self.mem.items()))); self.mem = {}
    def delete(self, k): self.put(k, None)                         # a tombstone, not a removal
    def get(self, k):
        for n, table in enumerate([self.mem, *self.files]):         # newest first
            if k in table: return table[k], f"looked in {n + 1}"
        return None, f"looked in {len(self.files) + 1}"
    def compact(self):
        merged = {}
        for f in reversed(self.files): merged.update(f)
        self.files = [{k: v for k, v in sorted(merged.items()) if v is not None}]

db = LSM()
for i, k in enumerate("abcabdaef"): db.put(k, i)
db.delete("b")
print(db.get("a"), db.get("c"), db.get("zzz"), "files:", len(db.files))
db.put("x", 1); db.put("y", 2); db.compact()
print(db.files)
```

Reading may have to look in many files. Each has a [Bloom filter](#probabilistic-structures) that says "certainly not here", so most are skipped.

## The three amplifications

| | Meaning | B-tree | LSM |
|---|---|---|---|
| **Read** | pages read per question | low | higher |
| **Write** | bytes written per byte changed | page for a row | the same data merged several times |
| **Space** | disk used per byte of data | half-empty pages | old versions until compaction |

You can make two of them small, never all three.

## What follows for you

- Many reads, ranges, transactions: B-tree. The default.
- Very many writes, such as events and measurements: LSM.
- Deletes in an LSM **write** something (a tombstone). A table used as a queue in Cassandra gets slow because reads wade through millions of tombstones.
- Compaction takes disk and processor time at moments you don't choose. If it falls behind, reads get slower and slower. Watch it.

!!! B-trees change in place and read well. LSM trees append and write well, and pay with work in the background.

?? What does an LSM database do when you delete a row?
- It removes it from the file
+ It writes a marker, and compaction removes the row later
- It rewrites the whole file at once
>> Files never change. The marker is newer than the row, so reads see "deleted".

@src O'Neil and others: The log-structured merge-tree | https://www.cs.umb.edu/~poneil/lsmtree.pdf
@src RocksDB wiki: Compaction | https://github.com/facebook/rocksdb/wiki/Compaction
@src Build an LSM storage engine in a week | https://skyzh.github.io/mini-lsm/

=== wal-and-recovery | The log, and what happens after a crash | 3 | pages-and-buffers, transactions

"Committed" is a promise that must hold even if the plug is pulled a millisecond later. One simple trick makes this possible: write down first what you are going to do.

## Write-ahead log

@diagram wal | Log first, pages later

Changed pages are scattered over the disk. Writing them all at each commit would be slow. So the database writes the *change* to one file, always at the end: the **write-ahead log** (WAL). Only when this is safely on disk (`fsync`) does it answer "committed". The pages follow in peace.

After a crash, it reads the log and does again whatever is missing.

```py run Crash and recover
log, disk = [], {"ada": 100, "bo": 0}

def commit(tx, changes, crash_before_pages=False):
    log.append(("change", tx, changes)); log.append(("commit", tx))      # fsync happens here
    if not crash_before_pages: disk.update(changes)

commit(1, {"ada": 70, "bo": 30})
commit(2, {"ada": 60, "bo": 40}, crash_before_pages=True)               # power gone after the log
log.append(("change", 3, {"ada": 0}))                                    # no commit any more
print("disk after the crash:", disk)

committed = {e[1] for e in log if e[0] == "commit"}
for e in log:
    if e[0] == "change" and e[1] in committed: disk.update(e[2])         # do it again
print("after recovery:      ", disk)
```

Transaction 2 is there, though its pages were never written. Transaction 3 isn't, because it never committed. Doing the same change twice does no harm: recovery is [idempotent](#idempotency).

## Checkpoints

Without an end, the log would be endless, and so would recovery. At a **checkpoint**, all dirty pages are written. Older log can then go.

## Group commit

`fsync` takes about 0.1 to 1 ms on an SSD. A thousand transactions would need a thousand. So the database collects those that arrive at the same time and confirms them with one `fsync`.

`synchronous_commit = off` in PostgreSQL answers before the `fsync`. Much faster, but after a crash the last fraction of a second may be lost. Fine for clicks, not for money.

## The log does more

- **Replication:** send the log to another server, which does the same.
- **Point-in-time recovery:** a base backup plus all log since then gives you the state *one second before* someone forgot the `WHERE`.
- **Change data capture:** other systems read the log and learn every change: search index, cache, analysis. Debezium does this. PostgreSQL calls the readable form *logical decoding*.

"The log is the database, and tables are only a cache of it" is a fruitful way of thinking. You meet it again in [event streams](#event-streams).

!!! First the log, then `fsync`, then "committed". The log gives recovery, replicas, backups to the second, and a stream of changes.

?? The server crashes right after "committed", and the table pages aren't on disk yet. Is the data lost?
- Yes
+ No: the log is on disk, and the change is repeated from it
- Only if there is a backup
>> That is exactly why the log is written first.

@src PostgreSQL docs: Write-ahead logging | https://www.postgresql.org/docs/current/wal-intro.html
@src ARIES: A transaction recovery method | https://dl.acm.org/doi/10.1145/128765.128770
@src Martin Kleppmann: Using logs to build a solid data infrastructure | https://martin.kleppmann.com/2015/05/27/logs-for-data-infrastructure.html

=== nosql-families | The NoSQL families | 2 | database-design, hash-tables

"NoSQL" isn't one thing. It is a group of databases that each give something up to be very good at something else. The question is always: what do you give up?

## Key-value

A giant dictionary. `GET cart:7`, `SET cart:7 …`. Nothing else, and therefore very fast and easily spread over many machines.

**Redis** (and its open relative **Valkey**) lives in memory and also has lists, sets, sorted sets, streams and counters. For caches, sessions, rate limits, leaderboards.

## Document

A whole object as JSON, nested, with indexes on the inside. **MongoDB**, Firestore.

```json One order, complete
{ "_id": 42, "customer": { "id": 7, "name": "Ada" },
  "items": [ { "name": "Teapot", "cents": 2900, "quantity": 1 } ], "status": "paid" }
```

Embed what is *always read together* and belongs to one owner. Refer to what grows without limit or is shared. If Ada changes the name, it must be changed in all her orders, or you accept the old one.

"Without a schema" isn't quite true. The schema is then in your code, in all versions at once.

## Wide column

**Cassandra**, ScyllaDB, HBase, Bigtable. The key has two parts:

- the **partition key** decides *which machine*,
- the **clustering key** decides *the order inside*.

```sql Cassandra: designed for one question
CREATE TABLE messages_by_chat (
  chat_id uuid, sent_at timeuuid, author text, body text,
  PRIMARY KEY ((chat_id), sent_at)
) WITH CLUSTERING ORDER BY (sent_at DESC);
```

"The last 50 messages of a chat" is a single read on one machine. "All messages by Ada" isn't possible without a second table that you fill as well.

This turns design around. With SQL, you design the data and ask questions later. Here you **write down the questions first** and make a table for each. DynamoDB works in the same way.

Beware of very large or very busy partitions: one chat with 100 million messages sits on one machine. Add a time bucket to the key, such as `(chat_id, month)`.

## Graph

**Neo4j**, Memgraph. Things and relations are both stored directly. "Friends of friends who like the same band and don't know me" is short and quick. For two or three steps, SQL is good enough too.

## Time series

Measurements with time: mostly appended, asked for in ranges, old data summarised. **TimescaleDB** (an extension of PostgreSQL), InfluxDB, Prometheus. They compress strongly, because neighbouring values are alike.

```py run Why time series shrink so well
values = [21.5, 21.5, 21.6, 21.6, 21.6, 21.7, 21.7, 21.6]
scaled = [round(v * 10) for v in values]
deltas = [scaled[0]] + [b - a for a, b in zip(scaled, scaled[1:])]
print(deltas, "→ small numbers need few bits")
```

## What you usually give up

| | |
|---|---|
| Joins | you copy data, or join in your program |
| Transactions over many things | sometimes possible, often limited |
| New questions | need a new table or index |
| Rules of the schema | your code must hold them |

!!! Each family is built for a certain access. With wide-column and key-value stores, design from the questions, not from the data.

?? In Cassandra you want "messages of a chat" and also "messages of a user". What do you do?
- Two indexes, as in PostgreSQL
+ Two tables with different keys, and write each message into both
- A join
>> A question that doesn't start with the partition key would have to ask all machines. Repeated data is normal here.

@src Amazon DynamoDB: Data modeling | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/data-modeling.html
@src MongoDB: Data modeling | https://www.mongodb.com/docs/manual/data-modeling/
@src Cassandra documentation: Data modeling | https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/index.html
@src Redis data types | https://redis.io/docs/latest/develop/data-types/

=== search-engines | Search engines | 2 | indexes, tries-and-union-find

`WHERE text LIKE '%teapot%'` reads everything, finds no "teapots", and doesn't know which hit is best. Search needs another structure and another question: not *whether*, but *how well*.

## The inverted index

Like the index at the back of a book: for each word, the list of documents.

@diagram inverted-index | From text to word lists

```py run A search engine with ranking
import math, re
from collections import Counter, defaultdict
docs = {1: "Brown teapot for two cups of tea", 2: "Green tea from Japan, tea for every day", 3: "How to clean a teapot", 4: "Coffee for two"}
stop = {"for", "of", "a", "to", "from", "the"}
def words(text): return [re.sub(r"s$", "", w) for w in re.findall(r"\w+", text.lower()) if w not in stop]

index, length = defaultdict(dict), {}
for d, text in docs.items():
    ws = words(text); length[d] = len(ws)
    for w, n in Counter(ws).items(): index[w][d] = n
avg = sum(length.values()) / len(docs)

def search(q, k=1.2, b=0.75):                                   # BM25
    score = Counter()
    for w in words(q):
        hits = index.get(w, {})
        idf = math.log(1 + (len(docs) - len(hits) + 0.5) / (len(hits) + 0.5))
        for d, n in hits.items(): score[d] += idf * n * (k + 1) / (n + k * (1 - b + b * length[d] / avg))
    return [(d, round(s, 2), docs[d]) for d, s in score.most_common()]
for hit in search("teapots for tea"): print(hit)
```

## How it ranks: BM25

Three ideas:

- **Rare words count more.** "Teapot" says more than "two".
- **More often is better, but less and less.** Ten times isn't ten times as good.
- **Short texts count more.** A word in a title says more than in a whole book.

## From text to words

Before the index, text passes through an **analyser**: split, make small letters, remove accents, bring words to their stem ("running" to "run"), add synonyms. The question must go through *the same* one. Most "why isn't it found?" problems lie here.

## Which tool?

- **PostgreSQL** with `tsvector` and a GIN index: good enough for many products, with no second system.
- **Elasticsearch, OpenSearch:** based on Lucene. Filters, counts per category (facets), highlighting, distribution over many machines.
- **Typesense, Meilisearch:** small, quick, good at typing errors.

## Search by meaning

"Something to brew in" contains no word of "teapot". **Embeddings** turn texts into vectors, and similar meanings lie close together. To find neighbours among millions, an approximate index such as **HNSW** is used. PostgreSQL can do it with `pgvector`.

The best results usually come from *both*: words for names and numbers, meaning for the rest. The lists are merged by rank (**reciprocal rank fusion**).

## A second copy

The search engine is never the truth. It is a copy, usually a second behind. Fill it from the database through [change data capture](#wal-and-recovery) or an outbox. And be able to rebuild it completely: build a new index beside the old, then switch the alias. You need this with every change to the analyser.

## Is it good?

Collect 50 to 100 real questions and mark the good results. Measure how many good ones are in the top ten, *before* you change weights. Watch searches with zero results: they show what your customers want.

!!! An inverted index finds, BM25 ranks, analysers decide what a word is. Treat the search engine as a copy that you can rebuild.

?? Why does "teapot" weigh more than "for" in a search?
- It is longer
+ It appears in few documents, so it separates them better
- It comes first
>> A word found everywhere says nothing about which document fits.

@src Introduction to Information Retrieval, Stanford (free book) | https://nlp.stanford.edu/IR-book/
@src Elastic: Practical BM25 | https://www.elastic.co/blog/practical-bm25-part-2-the-bm25-algorithm-and-its-variables
@src PostgreSQL docs: Full text search | https://www.postgresql.org/docs/current/textsearch.html

=== olap-and-columns | Analytics and column stores | 2 | sql-advanced, pages-and-buffers

"Show order 42" and "revenue by country and month for five years" are opposite questions. A database that is good at one is usually poor at the other.

## OLTP and OLAP

| | **OLTP** transactions | **OLAP** analysis |
|---|---|---|
| Reads | a few whole rows | a few columns of very many rows |
| Writes | many small ones | large loads |
| Users | customers | analysts, dashboards |
| Stored by | row | column |

## Columns

@diagram row-column | The same table, two ways

```py run Why columns win at analysis
import sys, zlib
n = 100_000
country = [["DE", "FR", "IN"][i * 3 // n] for i in range(n)]        # sorted by country
cents = [500 + i % 7 for i in range(n)]
rows = "".join(f"{i},{c},{p},some long description;" for i, (c, p) in enumerate(zip(country, cents))).encode()
col = "".join(country).encode()
print(f"whole rows: {len(rows):>9,} bytes to read")
print(f"one column: {len(col):>9,} bytes, compressed {len(zlib.compress(col)):,}")
runs = [(v, country.count(v)) for v in ("DE", "FR", "IN")]
print("as runs:  ", runs)
```

- **Read less:** only the columns in the query.
- **Compress:** equal values lie together.
- **Skip:** each block stores its smallest and largest value. If you look for 2026 and a block ends in 2024, it isn't opened.
- **Vectorised:** thousands of values at a time, with [SIMD](#modern-processors).

Changing a single row is expensive in return.

## The tools

- **DuckDB:** the "SQLite of analysis". A library that queries files on your laptop, up to hundreds of gigabytes.
- **ClickHouse:** very fast, for live dashboards.
- **BigQuery, Snowflake, Redshift, Databricks:** in the cloud, with storage separate from compute.

**Parquet** is the open file format. **Apache Iceberg** and Delta Lake add transactions and history to a folder full of Parquet files. This is called a **lakehouse**.

## The star schema

In the middle a large **fact table**: one row per sale. Around it small **dimensions**: customer, product, date, shop. The analyst joins the facts with dimensions and groups. Here, repeating data on purpose is right.

If a customer moves: do old sales belong to the old city? For that, dimensions keep history, with a new row and a period (*slowly changing dimension, type 2*).

## The way there

- **ETL:** extract, transform, load.
- **ELT:** load first, then transform with SQL inside the warehouse. Usual today, often with **dbt**: every step is a SQL file in Git, with tests.
- **CDC:** changes flow continuously.

Don't run reports on your main database. A replica is the first step, a warehouse the second.

!!! Rows for transactions, columns for analysis. Read few columns, compress, skip blocks. Keep analysis away from the main database.

?? Why does a column store compress better?
- It uses a newer algorithm
+ Values of the same kind lie next to each other, often equal or similar
- It leaves out rows
>> A thousand times "DE" in a row becomes "DE × 1000".

@src DuckDB: Why DuckDB | https://duckdb.org/why_duckdb
@src C-Store: A column-oriented DBMS | https://www.vldb.org/archives/website/2005/program/paper/thu/p553-stonebraker.pdf
@src Fundamentals of Data Engineering, Reis and Housley | https://www.oreilly.com/library/view/fundamentals-of-data/9781098108298/
@src dbt: What is dbt? | https://docs.getdbt.com/docs/introduction

=== replication | Replication | 2 | wal-and-recovery

One server is one accident away from standing still. Copies protect against that and take over reading. They bring a new question: which copy is right?

## Leader and followers

@diagram replication | One writes, many read

All writes go to the **leader**. It sends its log to the **followers**, and everybody can read from them. PostgreSQL, MySQL, MongoDB and most others work like this.

| | Confirms when | If the leader dies |
|---|---|---|
| **Asynchronous** | the leader has it | the last changes may be lost |
| **Synchronous** | a follower has it too | nothing is lost, but writes wait, and stop if the follower is gone |
| **Semi** | one of several has it | a good middle way |

## Replication lag

Followers are usually milliseconds behind. Under load, it can be seconds or minutes. Then strange things happen:

```py run Where is my comment?
leader, follower, pending = {}, {}, []
def write(k, v): leader[k] = v; pending.append((k, v))
def catch_up():
    while pending: k, v = pending.pop(0); follower[k] = v

write("comment:1", "Nice teapot!")
print("page reloads, reads from a follower:", follower.get("comment:1", "nothing here"))
print("reads its own writes from the leader:", leader["comment:1"])
catch_up(); print("a moment later, follower:          ", follower["comment:1"])
```

Three promises that you may need to give:

- **Read your own writes:** after a change, read from the leader for some seconds, or wait until the follower has reached a certain log position.
- **Monotonic reads:** don't jump back in time. Keep a user on the same follower.
- **Consistent prefix:** don't show an answer before its question.

## Failover

The leader is gone. Somebody must notice, choose the most up-to-date follower, make it the leader and redirect everybody. Things that go wrong:

- It wasn't dead, only slow. Now there are two leaders: **split brain**. Both accept writes. Fencing helps: the old one is cut off for certain.
- Data that the old one had but hadn't sent is missing.
- The new one is cold and too slow at first.

Tools such as Patroni, or managed databases, do this. *Practise* it, because a failover that has never been tried is only a hope.

## Other forms

- **Several leaders:** in every region one. Writes are quick everywhere, but conflicts must be resolved: the last one wins (and something is lost), or merge with [CRDTs](#crdts).
- **Without a leader:** the client writes to several copies and asks several. See [quorums](#quorums).

## A replica isn't a backup

`DELETE FROM customers` is copied perfectly within a millisecond. You also need **backups**: regular, in another place, protected from deletion, and with a **restore you have tried**.

!!! Copies give safety and reading power. Asynchronous ones may lag and lose the last moment. And replicas don't replace backups.

?? A user changes the profile picture, reloads, and sees the old one. What is likely?
- The upload failed
+ The page was read from a follower that hasn't caught up
- The browser is broken
>> Read your own writes from the leader for a short while, or wait for the log position.

@src Designing Data-Intensive Applications, chapter on replication | https://dataintensive.net/
@src PostgreSQL docs: High availability and replication | https://www.postgresql.org/docs/current/high-availability.html
@src GitHub: October 21 post-incident analysis | https://github.blog/news-insights/company-news/oct21-post-incident-analysis/

=== sharding | Sharding | 3 | replication

Replicas help with reading. But every copy still takes every write and holds all data. If that is too much for one machine, you must divide the data. It is a large step, so first look at everything before it.

## Before that

1. Indexes and better queries.
2. A larger machine. A single server with 100 cores and terabytes of memory carries surprisingly far.
3. Read replicas and a cache.
4. Move out old data. **Partitioning** divides a table by month within *one* server. Old months can then be dropped in a moment.
5. Move some areas into their own database.

Many well-known companies ran on one main PostgreSQL or MySQL server for years.

## Dividing

@diagram sharding | Which shard has customer 7?

| By | Good | Bad |
|---|---|---|
| **Range** (A–F, G–M…) | range queries | hot spots: all new entries land on the last shard |
| **Hash** of the key | even | no ranges |
| **Directory** (a table that says where) | flexible, move single large customers | one more thing that must always work |

`hash(key) % n` has a trap. With one more shard, nearly every key moves:

```py run How many keys move from 4 to 5 shards?
import hashlib
h = lambda k: int(hashlib.md5(str(k).encode()).hexdigest(), 16)
keys = range(100_000)
print(f"modulo:            {sum(h(k) % 4 != h(k) % 5 for k in keys) / 1000:.0f}% move")

slots = 1000                                        # many small buckets, fixed forever
owner = {s: s % 4 for s in range(slots)}
new = {s: (4 if s % 5 == 0 else owner[s]) for s in range(slots)}   # give a fifth to the new one
print(f"with fixed slots:  {sum(owner[h(k) % slots] != new[h(k) % slots] for k in keys) / 1000:.0f}% move")
```

So: divide into many more **slots** than machines and assign slots to machines. Redis Cluster has 16,384 of them. The other method is [consistent hashing](#consistent-hashing).

## The shard key decides everything

Most queries should need **one** shard. For a SaaS product, that is usually the customer (`tenant_id`): all their data lies together, with joins and transactions as before.

Bad keys: the date (everything new goes to one), the country (very uneven), a status.

**The celebrity problem:** one customer is as large as a thousand others. Give them a shard of their own, or divide their key further (`user_7#0` to `user_7#9`).

## What you lose

- Joins and transactions across shards. [Sagas](#outbox-and-sagas) replace them partly.
- `UNIQUE` over everything.
- Growing numbers as ids. Use [UUIDv7 or Snowflake](#unique-ids).
- Reports over all data: ask everyone and combine (**scatter-gather**). The slowest shard decides the time.
- Simple operation: twenty databases to update, back up and watch.

## Ready-made

**Citus** for PostgreSQL, **Vitess** for MySQL (it comes from YouTube). Or databases that divide by themselves: **CockroachDB, YugabyteDB, Spanner, TiDB**. They speak SQL and give transactions over many machines, and pay with a few milliseconds at each write.

!!! Shard late, and choose the key so that nearly every query stays on one shard. Use many slots, so that growing moves little.

?? You shard a chat application by the date of the message. What happens?
- All shards are used evenly
+ Every new message goes to the same shard, which is overloaded while the others rest
- Messages get lost
>> Writes always happen "now". Divide by chat, then each conversation lies together and the load spreads.

@src Notion: Lessons learned from sharding Postgres | https://www.notion.com/blog/sharding-postgres-at-notion
@src Vitess documentation: Sharding | https://vitess.io/docs/reference/features/sharding/
@src Figma: How Figma's databases team lived to tell the scale | https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/

=== choosing-a-database | Choosing a database | 2 | nosql-families, sharding

There is no best database. There is a sensible default and a handful of good reasons to depart from it.

## Start with PostgreSQL

It can do tables, JSON, full text, vectors, maps (PostGIS), queues and time series, each *well enough*. One system means one backup, one login, one thing to learn, and **transactions across all of it**.

Each further database costs: operation, copies that drift apart, knowledge in the team. It must bring clearly more than that.

## Six questions

1. **What are the questions?** Single things by key, ranges, free combinations, whole-table analysis?
2. **How much?** Gigabytes, terabytes, petabytes? Per second 10 or 100,000?
3. **How strict?** Is a value from two seconds ago all right? May the last second be lost?
4. **What does it look like?** Fixed or varying, nested, highly connected?
5. **Who runs it?** Is it available as a managed service? Does anybody know it?
6. **How do we get out again?**

@diagram choose-database | A short way to an answer

## Reasons to depart

| Situation | Then |
|---|---|
| Cache, sessions, counters | Redis or Valkey |
| Analysis over billions of rows | ClickHouse, BigQuery, DuckDB |
| Serious search with ranking and facets | OpenSearch, Typesense |
| Very many writes, simple questions by key | Cassandra, DynamoDB |
| More than one machine, still SQL | CockroachDB, Spanner, Citus |
| Inside an app, on a device | SQLite |
| Files, pictures, videos | object storage, not a database |

## Calculate before you choose

```py run A chat: do we need something special?
users, per_day, size = 2_000_000, 40, 300                    # active users, messages each, bytes
writes = users * per_day / 86_400
print(f"{writes:,.0f} writes per second on average, about {writes * 4:,.0f} at the peak")
print(f"{users * per_day * size * 365 / 1e12:.1f} TB of text per year")
```

About 900 on average and 3,700 at the peak: a good PostgreSQL server manages that. In a few years, the amount of data will ask for partitioning. With a hundred times as many users, the answer would be different.

## Traps

- "MongoDB because we don't know the schema yet." You'll need one soon, and `jsonb` exists.
- "Cassandra because Netflix uses it." You don't have the problems of Netflix.
- **Benchmarks by the maker.** Measure with your data and your questions.
- Choosing something new for a company's most important data. Dan McKinley's advice is to *choose boring technology*: each team has only a few innovation tokens, and it should spend them where they make the product better.

!!! Default to PostgreSQL. Depart for a reason that you can put in numbers, and count what one more system costs.

?? A start-up with 5,000 users plans PostgreSQL, Redis, Elasticsearch, MongoDB and Kafka. What do you say?
- Good, ready for growth
+ Start with PostgreSQL and add something when a number shows that it's needed
- Leave out PostgreSQL
>> Five systems need care from the first day. At this size, one does everything easily.

@src Dan McKinley: Choose boring technology | https://boringtechnology.club/
@src DB-Engines ranking and encyclopedia | https://db-engines.com/en/
@src Jepsen: Analyses of database safety | https://jepsen.io/analyses

=== database-operations | Databases in production | 3 | isolation-levels, replication

A database runs well for months, then one innocent migration stops the whole company. These are the habits that prevent it.

## Migrations without a break

`ALTER TABLE` needs a lock. Most take only milliseconds. The danger is the **queue**: your `ALTER` waits behind a long report, and *everybody else waits behind you*.

```sql Always like this in PostgreSQL
SET lock_timeout = '2s';                     -- rather give up than hold up everybody
ALTER TABLE orders ADD COLUMN note text;     -- quick: nothing is rewritten
```

| Dangerous | Safe |
|---|---|
| `CREATE INDEX` | `CREATE INDEX CONCURRENTLY` |
| `ADD CONSTRAINT … CHECK` | first `NOT VALID`, later `VALIDATE CONSTRAINT` |
| `SET NOT NULL` | first a valid `CHECK (x IS NOT NULL)`, then set it |
| Change the type of a column | new column, copy, switch |
| `UPDATE` of 50 million rows | portions of a few thousand, with pauses |
| Rename a column | [expand and contract](#database-access) |

Tools such as **squawk** check migrations in CI.

## Backfill in portions

```py run Small steps
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE u(id INTEGER PRIMARY KEY, email TEXT, email_low TEXT)")
db.executemany("INSERT INTO u(email) VALUES(?)", [(f"User{i}@X.com",) for i in range(2500)])
last, steps = 0, 0
while True:
    ids = [r[0] for r in db.execute("SELECT id FROM u WHERE id > ? ORDER BY id LIMIT 1000", (last,))]
    if not ids: break
    db.execute("UPDATE u SET email_low = lower(email) WHERE id BETWEEN ? AND ?", (ids[0], ids[-1])); db.commit()
    last, steps = ids[-1], steps + 1
print(steps, "short transactions, missing:", db.execute("SELECT COUNT(*) FROM u WHERE email_low IS NULL").fetchone()[0])
```

It can be stopped and continued, and nobody waits long.

## Backups

- **RPO:** how much may be lost? With log archiving, seconds.
- **RTO:** how long may it take? Restoring 5 TB takes hours.
- **3-2-1:** three copies, two kinds of storage, one elsewhere. One of them can't be changed or deleted, not even with administrator rights (against ransomware).
- **Restore automatically every month** and check that the data is right. In 2017, GitLab lost about six hours of data and found that several of its backup methods had not worked.

## What to watch

| Number | Why |
|---|---|
| Connections used | when they run out, everything stops |
| Longest open transaction | blocks and prevents cleaning |
| Replication lag | old data, loss at a failover |
| Hit rate of the buffer pool | is the memory enough? |
| Free disk space | a full database stops, hard |
| Age of the oldest transaction id | PostgreSQL must renew them in time |
| Slowest queries by total time | where to improve |

## Everyday safety

- Nobody works in production with an administrator account by default.
- Read-only access for looking. Changes as a script, seen by a second person.
- `statement_timeout`, so that a forgotten query ends.
- Different colours in the terminal for test and production. It sounds silly and prevents disasters.

!!! Short locks, small portions, tested restores. Watch connections, open transactions and disk space.

?? Your `ALTER TABLE` would take 5 ms, and yet the site stood still for two minutes. Why?
- `ALTER` is slow
+ It waited for a long query, and all others queued up behind it
- The disk was full
>> A waiting lock request blocks later ones. With `lock_timeout`, it gives up after two seconds, and you try again.

@src GitLab: Postmortem of the database outage of January 31, 2017 | https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/
@src PostgreSQL docs: Backup and restore | https://www.postgresql.org/docs/current/backup.html
@src Squawk: A linter for Postgres migrations | https://squawkhq.com/
