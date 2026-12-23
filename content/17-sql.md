%% Databases and SQL | Databases | violet | Tables, queries, design, indexes and transactions: the skill that outlives every framework.

=== why-databases | Why databases exist | 1 | text-and-files

You could store orders in a file. It works until two people write at once, the power fails, or someone asks "how many teapots did we sell in March?" Databases solve exactly these problems.

## What a database gives you

- **Questions** in a language, without writing a program for each.
- **Many at once,** without damaging each other's work.
- **Safety:** what is confirmed survives a crash.
- **Rules:** no order without a customer, no two users with the same email.
- **Speed:** one row in a billion within a millisecond.

## The relational idea

Data lives in **tables**. A row is one thing, a column one property. Tables refer to each other by **keys**.

```sql run Two tables that belong together
CREATE TABLE customer (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE);
CREATE TABLE orders   (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id), cents INTEGER NOT NULL);
INSERT INTO customer VALUES (1, 'Ada', 'ada@example.com'), (2, 'Bo', 'bo@example.com');
INSERT INTO orders VALUES (10, 1, 2900), (11, 1, 450), (12, 2, 1200);
SELECT customer.name, orders.cents FROM orders JOIN customer ON customer.id = orders.customer_id;
INSERT INTO orders VALUES (13, 99, 100);  -- fails
```

The last line was refused, because there is no customer 99. The database guards the rule, whatever program writes.

Edgar Codd described this model in 1970. His central thought: you say **what** you want, not **how** to get it. The database chooses the way and may choose a better one tomorrow, without a change in your program.

## Kinds of databases

| Kind | Good at | Examples |
|---|---|---|
| **Relational** | nearly everything | PostgreSQL, MySQL, SQLite |
| **Key-value** | very fast lookups | Redis, DynamoDB |
| **Document** | nested data of varying shape | MongoDB |
| **Wide column** | enormous amounts of writes | Cassandra |
| **Column store** | analysis over billions of rows | ClickHouse, BigQuery, DuckDB |
| **Graph** | long chains of relations | Neo4j |
| **Search** | text and relevance | Elasticsearch, OpenSearch |

**Take PostgreSQL unless you have a reason not to.** It also does JSON, full-text search, geography, queues and vectors well enough for most companies. [Choosing a database](#choosing-a-database) returns to this.

**SQLite** isn't a server but a library with one file. It is in every phone and browser and is right for apps, tools, tests and small websites.

!!! A database gives questions, safety, rules and speed. Relational is the default, and PostgreSQL is a good first answer.

?? What is a foreign key for?
- It makes queries faster
+ It guarantees that the row you refer to exists
- It encrypts the column
>> It is a rule, checked on each write. Speed comes from indexes, which are something else.

@src Codd: A relational model of data for large shared data banks | https://www.seas.upenn.edu/~zives/03f/cis550/codd.pdf
@src CMU 15-445: Database Systems | https://15445.courses.cs.cmu.edu/
@src SQLite: Appropriate uses | https://www.sqlite.org/whentouse.html

=== sql-basics | SQL: asking questions | 1 | why-databases

SQL is over fifty years old and still the most useful language you can learn in a week. You describe the result, and the database finds it.

## Choose, filter, sort

```sql run The first queries
CREATE TABLE product (id INTEGER PRIMARY KEY, name TEXT, kind TEXT, cents INTEGER, stock INTEGER);
INSERT INTO product VALUES (1,'Brown Betty','pot',2900,4),(2,'Glass pot','pot',3900,0),(3,'Assam','tea',650,40),(4,'Sencha','tea',890,12),(5,'Strainer','tool',500,NULL);

SELECT name, cents / 100.0 AS euros FROM product WHERE kind = 'tea' ORDER BY cents DESC;
SELECT name FROM product WHERE cents BETWEEN 500 AND 3000 AND name LIKE '%n%' LIMIT 2;
SELECT DISTINCT kind FROM product;
```

## Group and count

```sql run One row for each group
CREATE TABLE product (name TEXT, kind TEXT, cents INTEGER);
INSERT INTO product VALUES ('Brown Betty','pot',2900),('Glass pot','pot',3900),('Assam','tea',650),('Sencha','tea',890),('Oolong','tea',1200),('Strainer','tool',500);

SELECT kind, COUNT(*) AS n, MIN(cents) AS cheapest, ROUND(AVG(cents)) AS average
FROM product GROUP BY kind HAVING COUNT(*) >= 2 ORDER BY n DESC;
```

`WHERE` filters rows **before** grouping, `HAVING` filters groups **after**.

## The order in which it works

You write `SELECT` first, but it happens almost last:

`FROM` and `JOIN` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `DISTINCT` → `ORDER BY` → `LIMIT`

That is why a name you invent in `SELECT` can't be used in `WHERE` in most databases, but can in `ORDER BY`.

@diagram sql-order | The order of a query

## NULL: unknown

`NULL` isn't 0 and isn't an empty text. It means *we don't know*. And "is unknown equal to unknown?" is … unknown.

```sql run Three answers, not two
CREATE TABLE t (name TEXT, stock INTEGER);
INSERT INTO t VALUES ('pot', 4), ('glass', 0), ('strainer', NULL);
SELECT name FROM t WHERE stock <> 4;
SELECT name FROM t WHERE stock IS NULL;
SELECT COUNT(*) AS every_row, COUNT(stock) AS known, SUM(stock) AS total, COALESCE(NULL, 0) AS replaced FROM t;
SELECT 'nothing found' AS trap WHERE 5 NOT IN (1, 2, NULL);
```

The strainer appears neither under "= 4" nor under "<> 4". The last query returns nothing at all, since 5 *might* equal the unknown value. So prefer `NOT EXISTS` to `NOT IN`, and forbid `NULL` where a value must be present.

## Change data

```sql
INSERT INTO product (name, kind, cents) VALUES ('Rooibos', 'tea', 700);
UPDATE product SET cents = cents + 50 WHERE kind = 'tea';
DELETE FROM product WHERE id = 5;
```

Forget `WHERE`, and *every* row is changed. First write it as a `SELECT` and look at what comes. In production, start with `BEGIN`, look at the number of rows, then `COMMIT` or `ROLLBACK`.

!!! Describe the result. Filter before grouping with `WHERE`, after it with `HAVING`. `NULL` means unknown and infects comparisons.

?? Which rows does `WHERE city <> 'Paris'` leave out, apart from Paris?
- None
+ The rows where the city is NULL
- The rows with an empty text
>> Unknown compared with Paris is unknown, and only true rows pass. Add `OR city IS NULL` if you want them.

@src PostgreSQL tutorial | https://www.postgresql.org/docs/current/tutorial.html
@src SQLBolt: interactive lessons | https://sqlbolt.com/
@src PostgreSQL exercises | https://pgexercises.com/

=== sql-joins | Joins | 1 | sql-basics

Data is divided over tables so that each fact is stored once. A join brings it together again for a question.

## The kinds

```sql run Who has ordered what?
CREATE TABLE customer (id INTEGER, name TEXT);
CREATE TABLE orders (id INTEGER, customer_id INTEGER, cents INTEGER);
INSERT INTO customer VALUES (1,'Ada'),(2,'Bo'),(3,'Cy');
INSERT INTO orders VALUES (10,1,2900),(11,1,450),(12,2,1200);

SELECT c.name, o.cents FROM customer c JOIN orders o ON o.customer_id = c.id;
SELECT c.name, o.cents FROM customer c LEFT JOIN orders o ON o.customer_id = c.id;
SELECT c.name AS never_ordered FROM customer c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);
```

| Join | Keeps |
|---|---|
| `JOIN` (inner) | only pairs that fit |
| `LEFT JOIN` | every row on the left, with NULL where nothing fits |
| `FULL JOIN` | all from both sides |
| `CROSS JOIN` | every combination |

@diagram joins | Inner and left join

## Trap 1: the condition in the wrong place

`LEFT JOIN orders o ON … WHERE o.cents > 1000` throws Cy out again, because NULL > 1000 isn't true. A condition for the right-hand table belongs in the `ON`.

## Trap 2: rows multiply

```sql run A sum that is too large
CREATE TABLE orders (id INTEGER, cents INTEGER);
CREATE TABLE item (order_id INTEGER, name TEXT);
CREATE TABLE payment (order_id INTEGER, cents INTEGER);
INSERT INTO orders VALUES (1, 3000);
INSERT INTO item VALUES (1,'pot'),(1,'tea'),(1,'strainer');
INSERT INTO payment VALUES (1,1000),(1,2000);

SELECT SUM(p.cents) AS wrong FROM orders o JOIN item i ON i.order_id = o.id JOIN payment p ON p.order_id = o.id;
SELECT o.id, (SELECT COUNT(*) FROM item WHERE order_id = o.id) AS items,
             (SELECT SUM(cents) FROM payment WHERE order_id = o.id) AS paid FROM orders o;
```

Three items times two payments make six rows. When a total looks too high, look for two "many" sides in one query. Add up each side by itself first.

## A table joined with itself

Employees and their managers are in the same table: `FROM employee e LEFT JOIN employee m ON m.id = e.manager_id`.

## Three ways to say "exists"

`EXISTS` asks whether there is at least one, and stops at the first. `IN` compares with a list. A `JOIN` can produce repeats. For "customers with at least one order", `EXISTS` says it best.

## How does the database do it?

- **Nested loop:** for each row on the left, look on the right. Quick for a few rows with an index.
- **Hash join:** put the smaller table in a [hash table](#hash-tables), then go through the larger. Good for large amounts.
- **Merge join:** both sides sorted, walk through together.

The [query planner](#query-plans) chooses. Joins aren't slow. Joins without an index on the key are.

!!! Inner keeps pairs, left keeps the left side. Conditions on the right-hand table go in `ON`. Two "many" sides multiply.

?? You need all customers with the number of their orders, including those with none. What fits?
- `JOIN` and `COUNT(*)`
+ `LEFT JOIN` and `COUNT(orders.id)`
- `CROSS JOIN`
>> The left join keeps customers without orders. `COUNT(*)` would count their empty row as 1, and `COUNT(orders.id)` gives 0.

@src PostgreSQL docs: Joins between tables | https://www.postgresql.org/docs/current/tutorial-join.html
@src Use the index, Luke: The join operation | https://use-the-index-luke.com/sql/join

=== sql-advanced | Windows, CTEs and recursion | 2 | sql-joins

Some questions seem to need a program: running totals, the latest order of each customer, growth against last month, whole trees. SQL does them in a few lines.

## Common table expressions

`WITH` gives a name to a partial result. A long query becomes a story with chapters.

```sql run Step by step
CREATE TABLE orders (customer TEXT, month TEXT, cents INTEGER);
INSERT INTO orders VALUES ('Ada','2026-01',2900),('Ada','2026-02',450),('Bo','2026-01',1200),('Bo','2026-03',5000),('Cy','2026-03',700);

WITH per_customer AS (SELECT customer, SUM(cents) AS total FROM orders GROUP BY customer),
     average AS (SELECT AVG(total) AS a FROM per_customer)
SELECT customer, total FROM per_customer, average WHERE total > a;
```

## Window functions

`GROUP BY` melts rows into one. A **window function** looks at neighbouring rows and keeps them all.

```sql run Rank, running total, comparison
CREATE TABLE orders (id INTEGER, customer TEXT, day TEXT, cents INTEGER);
INSERT INTO orders VALUES (1,'Ada','01-03',2900),(2,'Bo','01-04',1200),(3,'Ada','02-10',450),(4,'Bo','03-01',5000),(5,'Ada','03-09',700);

SELECT customer, day, cents,
       SUM(cents) OVER (PARTITION BY customer ORDER BY day) AS running,
       cents - LAG(cents) OVER (PARTITION BY customer ORDER BY day) AS change,
       RANK() OVER (ORDER BY cents DESC) AS place
FROM orders ORDER BY customer, day;
```

- `PARTITION BY`: start again for each customer.
- `ORDER BY` inside `OVER`: the order of the walk.
- `LAG` and `LEAD`: the row before and the row after.
- `ROW_NUMBER`, `RANK`, `DENSE_RANK`: number the rows; they differ when values are equal.

## The latest of each

The most frequent everyday question. Number the rows and keep number one:

```sql run The newest order of each customer
CREATE TABLE orders (id INTEGER, customer TEXT, day TEXT);
INSERT INTO orders VALUES (1,'Ada','01-03'),(2,'Bo','01-04'),(3,'Ada','02-10'),(4,'Bo','03-01');
SELECT id, customer, day FROM (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY customer ORDER BY day DESC) AS n FROM orders
) WHERE n = 1 ORDER BY customer;
```

PostgreSQL has a short form: `SELECT DISTINCT ON (customer) … ORDER BY customer, day DESC`.

## Recursion: trees and graphs

```sql run Everything under one folder
CREATE TABLE folder (id INTEGER, parent INTEGER, name TEXT);
INSERT INTO folder VALUES (1,NULL,'home'),(2,1,'photos'),(3,1,'work'),(4,2,'2026'),(5,4,'summer');

WITH RECURSIVE tree(id, path, depth) AS (
  SELECT id, name, 0 FROM folder WHERE parent IS NULL
  UNION ALL
  SELECT f.id, tree.path || '/' || f.name, depth + 1 FROM folder f JOIN tree ON f.parent = tree.id
)
SELECT depth, path FROM tree ORDER BY path;
```

The first part is the start. The second is repeated until nothing new appears. If the data may contain circles, use `UNION` instead of `UNION ALL`, or limit the depth.

## Insert or update

```sql
INSERT INTO stock (product_id, n) VALUES (7, 5)
ON CONFLICT (product_id) DO UPDATE SET n = stock.n + EXCLUDED.n;
```

One step, safe even when two do it at the same time. This is called an **upsert**.

## Pivot

`SUM(cents) FILTER (WHERE month = '2026-01') AS jan` turns rows into columns, one for each month.

!!! `WITH` gives names, windows look at neighbours without melting rows, `ROW_NUMBER` finds the latest, recursion walks trees.

?? What is the difference between `GROUP BY customer` and `OVER (PARTITION BY customer)`?
- None
+ The first returns one row per customer, the second keeps every row and adds a value
- The second is only for numbers
>> With a window, you see each order *and* the customer's total beside it.

@src PostgreSQL docs: Window functions | https://www.postgresql.org/docs/current/tutorial-window.html
@src Modern SQL | https://modern-sql.com/
@src PostgreSQL docs: WITH queries | https://www.postgresql.org/docs/current/queries-with.html

=== database-design | Designing tables | 2 | sql-joins, sets-and-functions

Code can be rewritten in a week. Data stays for decades. Time spent on the schema is the best-invested time of a project.

## Each fact once

```text One table for everything: trouble
order | customer | city    | product | cents
10    | Ada      | London  | pot     | 2900
11    | Ada      | London  | tea     | 450
12    | Ada      | Londn   | tea     | 450
```

- **Update:** Ada moves, and three rows must change. One was forgotten, or mistyped.
- **Insert:** a customer without an order can't be stored.
- **Delete:** delete Bo's last order, and Bo is gone too.

The remedy is **normalisation**. In plain words: *every column depends on the key, the whole key, and nothing but the key.*

| Form | Rule |
|---|---|
| 1NF | one value per cell, no lists |
| 2NF | nothing depends on only a part of the key |
| 3NF | nothing depends on something that isn't the key (city depends on the customer, not on the order) |

## A shop

@diagram shop-schema | Tables and their relations

```sql run Rules in the database
CREATE TABLE customer (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE);
CREATE TABLE product  (id INTEGER PRIMARY KEY, name TEXT NOT NULL, cents INTEGER NOT NULL CHECK (cents >= 0));
CREATE TABLE orders   (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id),
                       status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','paid','sent')));
CREATE TABLE order_item (
  order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES product(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  cents INTEGER NOT NULL,                 -- the price at that moment, on purpose
  PRIMARY KEY (order_id, product_id));
INSERT INTO customer VALUES (1, 'ada@example.com');
INSERT INTO orders (id, customer_id, status) VALUES (1, 1, 'lost');  -- fails
INSERT INTO customer VALUES (2, 'ada@example.com');  -- fails
```

- **1 to many:** the key of the "one" goes into the "many".
- **Many to many:** a table in between, `order_item`.
- The price in `order_item` isn't a repeat. It is another fact: what it cost *then*.

**Constraints** are the last line of defence. Applications have bugs, scripts are run by hand, two requests come together. `UNIQUE`, `CHECK`, `NOT NULL` and `REFERENCES` always hold.

## Which key?

| | For | Against |
|---|---|---|
| Growing number | small, quick | tells outsiders how many orders you have |
| Random UUID (v4) | created anywhere, can't be guessed | scatters inserts over the whole index |
| **UUIDv7** | starts with the time, so it is nearly sorted | 16 bytes, shows the time of creation |
| Natural, such as an email | no extra column | changes one day |

A technical key plus `UNIQUE` on the natural one is nearly always right.

## When to repeat data on purpose

**Denormalisation** stores something twice to read faster: the number of comments beside the post. It is a trade: faster reading for the duty to keep it right. First normalise, then measure, then repeat on purpose, and note who keeps it up to date.

## Practical advice

- Money as whole cents or `numeric`, never `float`. Times with a zone: `timestamptz`.
- Not three columns `phone1, phone2, phone3`, but a table.
- Avoid "a table for everything" with `entity, attribute, value`. You lose types and constraints.
- `jsonb` is good for what really varies, such as properties of different products. Not for what you filter by every day.
- `created_at` and `updated_at` in every table. Some day you will need them.
- History: *what was the price on 1 March?* needs rows with a period, `valid_from` and `valid_to`.
- `deleted_at` instead of deleting looks harmless, but every query must think of it, and `UNIQUE` gets complicated.

!!! Store each fact once, put the rules into the schema, choose keys carefully, and repeat data only on purpose.

?? The order stores the product's price again. Is this a violation of normalisation?
- Yes, remove it
+ No, the price at the time of the order is a separate fact
- Only if the price is large
>> If the product gets more expensive tomorrow, old invoices must not change.

@src Database Design, 2nd edition (free) | https://opentextbc.ca/dbdesign01/
@src PostgreSQL docs: Constraints | https://www.postgresql.org/docs/current/ddl-constraints.html
@src PostgreSQL wiki: Don't do this | https://wiki.postgresql.org/wiki/Don%27t_Do_This

=== indexes | Indexes | 2 | database-design, balanced-trees

Without an index, the database reads the whole table. With the right one, it reads three pages. No other change makes so much difference for so little work.

## A sorted copy

An index is a separate, sorted structure, nearly always a [B-tree](#balanced-trees). It holds the column's values and says where the row is.

```sql run Before and after
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, status TEXT, created TEXT, cents INTEGER);
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7;
CREATE INDEX orders_customer ON orders (customer_id, created);
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7;
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7 ORDER BY created DESC LIMIT 10;
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE created > '2026-01-01';
```

`SCAN` reads everything, `SEARCH` jumps to the right place. Look at the third query: no sorting is needed, because the entries for customer 7 are already in order of time.

@chart index | Rows read, with and without an index

## The order of columns

An index on `(customer_id, created)` is like a phone book, sorted by last name, then first name. You can look for a last name. You can look for a last name and first name. You *can't* look for a first name alone: see the fourth query.

Rule: first the columns compared with **=**, then the one with a **range** or a **sort**.

## When an index isn't used

| Query | Problem | Instead |
|---|---|---|
| `lower(email) = 'ada@…'` | the index holds `email` | index on `lower(email)` |
| `created::date = '2026-01-01'` | calculation on the column | `created >= '…' AND created < '…'` |
| `name LIKE '%pot'` | the beginning is unknown | trigram or full-text index |
| `status = 'done'`, 95% of rows | reading everything is quicker | partial index for the rest |
| small table | not worth it | fine as it is |

## Special kinds

- **Covering:** the index holds all columns the query needs, so the table isn't touched: `INCLUDE (cents)`.
- **Partial:** only some rows: `CREATE INDEX … ON jobs (run_at) WHERE status = 'queued'`. Tiny and quick.
- **Unique:** also a rule.
- **GIN:** for lists, `jsonb` and words. **GiST:** for places and ranges. **BRIN:** for huge tables that are sorted by time anyway.

## The price

Each index must be updated with *every* write, and it takes space. Ten indexes can make inserts several times slower. PostgreSQL counts how often each is used (`pg_stat_user_indexes`). Remove those that nobody uses.

An index on `(a)` is unnecessary if there is one on `(a, b)`.

Foreign keys: PostgreSQL does **not** create an index on the referring column by itself. Without one, deleting a customer reads the whole order table.

In production, always `CREATE INDEX CONCURRENTLY`, or writing stops for as long as it takes.

!!! An index is a sorted copy. Equality first, then range. Leave the column untouched in the query. Each one costs with every write.

?? There is an index on `(country, city)`. Which query can't use it well?
- `WHERE country = 'FR'`
- `WHERE country = 'FR' AND city = 'Lyon'`
+ `WHERE city = 'Lyon'`
>> The index is sorted by country first. Cities are spread over all of it.

@src Use the index, Luke (free book) | https://use-the-index-luke.com/
@src PostgreSQL docs: Indexes | https://www.postgresql.org/docs/current/indexes.html

=== query-plans | Reading query plans | 3 | indexes, sql-joins

You say what you want, and the database decides how. `EXPLAIN` shows its decision. It is the most useful tool for slow queries.

## How it decides

For a join of five tables, there are hundreds of ways. The **planner** estimates the cost of each, from **statistics**: how many rows, how many different values, which are frequent. Then it takes the cheapest.

@diagram query-planner | From text to rows

## Reading one

```text EXPLAIN (ANALYZE, BUFFERS) in PostgreSQL
Limit  (cost=0.43..12.30 rows=10) (actual time=0.05..0.11 rows=10 loops=1)
  ->  Nested Loop  (cost=0.43..5120 rows=4310) (actual time=0.05..0.10 rows=10 loops=1)
        ->  Index Scan using orders_customer on orders o  (rows=4310) (actual rows=10 loops=1)
              Index Cond: (customer_id = 7)
        ->  Index Scan using product_pkey on product p  (rows=1) (actual rows=1 loops=10)
Buffers: shared hit=43
```

- Read **from the inside out**. The innermost steps come first.
- `cost` and `rows` are estimates. `actual` is what happened (only with `ANALYZE`, which really runs the query).
- `loops=10`: the step ran ten times. Multiply.
- `Buffers`: pages read. `hit` from memory, `read` from disk.

## What to look for

1. **The most time.** Which step takes the most, multiplied by its loops?
2. **Estimate far from reality.** `rows=1` expected, `rows=50000` came. Then the planner chose for one row and did it 50,000 times. Run `ANALYZE`, or create statistics for columns that depend on each other.
3. **`Seq Scan` with "Rows Removed by Filter: 4999990".** An index is missing.
4. **`Sort Method: external merge Disk`.** Not enough `work_mem`, or an index could give the order.
5. **Nested loop with many loops.** A hash join would often be better.

A `Seq Scan` isn't bad in itself. If you need half the table, reading in a row is the fastest way.

## A method

```sql
SELECT query, calls, round(total_exec_time) AS ms, round(mean_exec_time, 1) AS mean
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;
```

Sort by **total** time. A query with 3 ms that runs a million times costs more than one with 2 seconds that runs once a day.

Then: `EXPLAIN (ANALYZE, BUFFERS)` with **real values** on **data of real size**. Change one thing. Compare.

## Rewriting

- Read only the columns you need. `SELECT *` prevents covering indexes and moves needless data.
- Turn a subquery that runs per row into a join.
- `OR` over different columns: try `UNION ALL`.
- Filter early, sort late, limit always.
- For a dashboard: a **materialised view** that is renewed every few minutes.

!!! Read from the inside, compare estimates with reality, look for the largest total time. Test with real data.

?? The planner expects 1 row, and 80,000 come. The query is slow. What is the likely cause?
- The disk is broken
+ Out-of-date or missing statistics led to an unsuitable plan
- Too many indexes
>> For one row, a nested loop is ideal. For 80,000 it is a disaster. `ANALYZE` renews the numbers.

@src PostgreSQL docs: Using EXPLAIN | https://www.postgresql.org/docs/current/using-explain.html
@src explain.dalibo.com: See a plan as a picture | https://explain.dalibo.com/
@src PostgreSQL docs: pg_stat_statements | https://www.postgresql.org/docs/current/pgstatstatements.html

=== transactions | Transactions | 2 | sql-basics, threads-and-locks

Move money from A to B: two changes. If the power fails between them, money disappears. A transaction makes several steps into one: all or nothing.

## ACID

| | Promise |
|---|---|
| **Atomicity** | all steps or none |
| **Consistency** | the rules of the schema hold before and after |
| **Isolation** | others don't see half-finished work |
| **Durability** | what is confirmed survives a crash |

```sql run All or nothing
CREATE TABLE account (name TEXT PRIMARY KEY, cents INTEGER CHECK (cents >= 0));
INSERT INTO account VALUES ('Ada', 1000), ('Bo', 0);
BEGIN;
UPDATE account SET cents = cents + 5000 WHERE name = 'Bo';
UPDATE account SET cents = cents - 5000 WHERE name = 'Ada';  -- fails
ROLLBACK;
SELECT * FROM account;
```

Bo's money had already been added, and it was taken back.

@diagram transaction | Two changes, one step

## In code

```py run The shape in every language
import sqlite3
db = sqlite3.connect(":memory:", isolation_level=None)
db.executescript("CREATE TABLE account(name TEXT PRIMARY KEY, cents INT CHECK(cents>=0)); INSERT INTO account VALUES('Ada',1000),('Bo',0);")

def transfer(a, b, cents):
    db.execute("BEGIN IMMEDIATE")
    try:
        db.execute("UPDATE account SET cents = cents - ? WHERE name = ?", (cents, a))
        db.execute("UPDATE account SET cents = cents + ? WHERE name = ?", (cents, b))
        db.execute("COMMIT"); return "done"
    except Exception as e:
        db.execute("ROLLBACK"); return f"nothing happened: {e}"

print(transfer("Ada", "Bo", 300)); print(transfer("Ada", "Bo", 9000))
print(db.execute("SELECT * FROM account").fetchall())
```

## Lost updates

Two requests read "stock: 5", both subtract 1 in *their program*, both write 4. Two were sold, and one is missing. Three remedies:

**1. Let the database calculate.** The best, whenever it works:

```sql
UPDATE product SET stock = stock - 1 WHERE id = 7 AND stock >= 1;   -- 0 rows changed: sold out
```

**2. Lock when reading** (pessimistic). For more complicated decisions:

```sql
SELECT * FROM product WHERE id = 7 FOR UPDATE;   -- others wait here
```

**3. Version number** (optimistic). When conflicts are rare or a person edits for minutes:

```sql
UPDATE page SET body = $1, version = 8 WHERE id = 3 AND version = 7;  -- 0 rows: someone was faster
```

## Keep them short

While a transaction is open, it holds locks and prevents cleaning up old row versions.

- Never wait for a network call or a person inside a transaction.
- Touch rows in a fixed order, against [deadlocks](#coordination).
- Set `idle_in_transaction_session_timeout`.

**What can't be rolled back** doesn't belong inside: mails, charges, messages. If you send the mail and then the commit fails, it can't be called back. The [outbox](#outbox-and-sagas) solves this.

!!! Everything or nothing. Prefer changes that the database works out itself, keep transactions short, and leave the outside world out.

?? Two buyers take the last item at the same moment. Which line prevents selling it twice?
- `SELECT stock`, check in code, then `UPDATE`
+ `UPDATE … SET stock = stock - 1 WHERE id = 7 AND stock >= 1`, and look at the number of rows
- A pause of one second
>> Check and change are one step. For the second buyer, the condition no longer holds, and zero rows change.

@src PostgreSQL docs: Transactions | https://www.postgresql.org/docs/current/tutorial-transactions.html
@src PostgreSQL docs: Explicit locking | https://www.postgresql.org/docs/current/explicit-locking.html

=== isolation-levels | Isolation and MVCC | 3 | transactions

"Transactions behave as if they ran one after another." That is the ideal. In truth, databases allow exceptions by default, for speed. You must know which.

## What can go wrong

| Anomaly | Story |
|---|---|
| **Dirty read** | you see what another hasn't confirmed yet, and may take back |
| **Non-repeatable read** | you read a row twice and get two values |
| **Phantom** | you count twice, and new rows have appeared |
| **Lost update** | two read, calculate, write: one change is gone |
| **Write skew** | two check the same rule, change *different* rows, and break it together |

## The levels

| Level | Allows | |
|---|---|---|
| Read committed | all but dirty reads | default in PostgreSQL, Oracle, SQL Server |
| Repeatable read | write skew, in PostgreSQL | a fixed picture from the start |
| Serializable | nothing | as if one after another |

The names don't mean the same everywhere. MySQL's default is "repeatable read" and behaves differently from PostgreSQL's. Read your database's manual.

## Write skew

At least one doctor must be on call. Ada and Bo both are, and both want to leave at the same moment:

```py run Both checks were right
on_call = {"ada", "bo"}

def wants_to_leave(name, picture):              # each works with a picture from the start
    return len(picture) >= 2

picture_a, picture_b = set(on_call), set(on_call)      # two transactions, same moment
if wants_to_leave("ada", picture_a): on_call.discard("ada")
if wants_to_leave("bo", picture_b): on_call.discard("bo")
print("on call:", on_call or "nobody")
```

Each changed a different row, so no lock helped. Only **serializable** notices. PostgreSQL then stops one with the error 40001, and **your program must run the whole transaction again**. Alternatively, lock what the decision depends on: `SELECT … FOR UPDATE` on all doctors, or on one row that stands for the shift.

## How it works: MVCC

**Multi-version concurrency control:** a change doesn't overwrite. It writes a *new version* of the row. Each transaction sees the versions that belong to its point in time.

@diagram mvcc | Two versions of a row

```py run Versions in miniature
versions = [("price 10", 1, 5), ("price 12", 5, None)]        # content, from, to (transaction number)
def visible(at): return next(v for v, start, end in versions if start <= at and (end is None or at < end))
print("transaction 3 sees", visible(3), "| transaction 7 sees", visible(7))
```

**Readers never block writers, and writers never block readers.** A backup of an hour sees one consistent moment while the shop goes on selling.

The price: old versions must be cleared away. PostgreSQL calls this **VACUUM**. A transaction that stays open for hours prevents it, and tables swell. That is why forgotten open transactions are dangerous.

## What to choose

- **Read committed** plus `UPDATE … WHERE` conditions, `FOR UPDATE` and constraints: right for most.
- **Serializable** when rules span several rows and a mistake is expensive. Plan for repeats.
- A `UNIQUE` or `EXCLUDE` constraint beats all levels, if the rule can be expressed that way. For example, "no two bookings of the same room overlap" works directly in PostgreSQL.

!!! The default allows anomalies. Know write skew, let constraints hold what they can, and repeat after serialization errors.

?? Why don't long reports block the shop in PostgreSQL?
- Reports have low priority
+ They read old row versions while new ones are being written
- They read from a copy
>> That is MVCC. The report sees the state at its start, and nobody waits.

@src PostgreSQL docs: Transaction isolation | https://www.postgresql.org/docs/current/transaction-iso.html
@src Hermitage: Testing transaction isolation levels | https://github.com/ept/hermitage
@src Berenson and others: A critique of ANSI SQL isolation levels | https://www.microsoft.com/en-us/research/publication/a-critique-of-ansi-sql-isolation-levels/
