%% Backend | Backend | teal | Servers and APIs that stay correct when requests are repeated, arrive together, or come from someone who means harm.

=== what-is-a-backend | What a backend does | 1 | http

The frontend is what people see. The backend is what remembers, decides and protects. It is a program that waits for requests and answers them, thousands of times a second.

## A server from nothing

```py run A web server with the standard library
import json, threading, urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

PRODUCTS = {1: {"id": 1, "name": "Teapot", "cents": 2900}}

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        id_ = self.path.removeprefix("/products/")
        product = PRODUCTS.get(int(id_)) if id_.isdigit() else None
        self.send_response(200 if product else 404)
        self.send_header("Content-Type", "application/json"); self.end_headers()
        self.wfile.write(json.dumps(product or {"error": "not found"}).encode())
    def log_message(self, *a): pass

server = HTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
print(urllib.request.urlopen(f"{base}/products/1").read().decode())
try: urllib.request.urlopen(f"{base}/products/99")
except urllib.error.HTTPError as e: print(e.code, e.read().decode())
```

A framework such as FastAPI, Express, Spring, Rails, Django or Go's `net/http` does the same and adds: finding the right function for an address, reading and checking input, turning results into JSON, and handling errors.

## The way of a request

@diagram request-life | Through a backend

1. **Router:** which function is responsible?
2. **Middleware:** things for every request: logging, login, limits.
3. **Handler:** reads the input and turns it into a call.
4. **Domain logic:** the rules of the business.
5. **Data access:** database, cache, other services.
6. **Answer:** status, headers, body.

## Three layers

```text
HTTP layer      knows about requests and status codes, not about rules
   ↓
Service layer   knows the rules, not about HTTP or SQL
   ↓
Data layer      knows about SQL, not about rules
```

If the rule "no more than ten per order" is in the handler, it is missing when orders also arrive from a file or a queue. In the service layer, it holds for all.

## Keep servers stateless

If a server keeps the basket in its own memory, the user must always come back to the same one, and a restart loses it. Keep state in a database or cache. Then any server can answer any request, and you can add or remove some at any time. This one decision makes [scaling](#scaling) simple.

## What makes it hard

Not the first endpoint. But: two people buy the last teapot at the same moment. The payment provider doesn't answer. A request arrives twice. Someone sends 5 GB. An attacker changes the id in the address. The database moves while the code is running. The next lessons take these one by one.

!!! Router, middleware, handler, rules, data. Keep the rules away from HTTP, and keep state out of the server.

?? Why shouldn't a web server keep login sessions in its own memory?
- Memory is too slow
+ Another server wouldn't know them, and a restart would log everybody out
- It isn't allowed by HTTP
>> Behind a load balancer, the next request may reach another machine. Shared state belongs in a shared store.

@src roadmap.sh: Backend developer | https://roadmap.sh/backend
@src The Twelve-Factor App | https://12factor.net/
@src FastAPI tutorial | https://fastapi.tiangolo.com/tutorial/

=== rest-apis | Designing a REST API | 2 | what-is-a-backend

An API is a promise to people you will never meet. Changing it later is expensive, so think about it before you publish.

## Things and actions

Addresses name **things** (nouns), methods say what to do.

| Request | Does |
|---|---|
| `GET /orders?status=open&limit=20` | list, filtered |
| `POST /orders` | create one; answers `201` with `Location: /orders/42` |
| `GET /orders/42` | read one |
| `PATCH /orders/42` | change some fields |
| `DELETE /orders/42` | remove |
| `GET /orders/42/items` | what belongs to it |
| `POST /orders/42/cancellation` | an action, seen as a thing |

Not everything fits. For a real action, `POST /orders/42/cancel` is fine. Clear beats pure.

## Good habits

- Plural names, one style for all fields.
- Times as `2026-12-23T09:30:00Z`, money as whole cents with a currency, ids as text.
- Return an object, not a bare list: `{"items": […], "next_cursor": "…"}`. Then you can add something later.
- Don't show your tables. The API is a contract, the database is a detail.

## Errors people can use

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json

{
  "type": "https://api.example.com/errors/out-of-stock",
  "title": "Not enough in stock",
  "status": 422,
  "detail": "You asked for 5, and 2 are left.",
  "errors": [{ "field": "quantity", "code": "too_many", "max": 2 }],
  "request_id": "req_8Fk2"
}
```

This form is a standard (RFC 9457). A stable `type` or `code` for programs, a sentence for people, and an id to find it in the logs. Never send a stack trace: it helps attackers.

## Changes without breaking anyone

**Safe:** a new endpoint, a new optional input, a new field in the answer.
**Breaking:** removing or renaming a field, changing its type, making an input required, changing the meaning.

Clients should ignore fields they don't know. If you must break something, publish a new version (`/v2/…` or a header), run both, tell people a date, watch who still uses the old one, then switch it off. The best version number is the one you never need.

## Describe it

An **OpenAPI** file describes all addresses, fields and errors. From it you get documentation, clients in many languages, tests and mocks. Many frameworks produce it from your code. If several teams work together, write the description *first* and discuss that.

## Preventing lost changes

Ada and Bo both open order 42 and both save. The second overwrites the first. With an `ETag`, the server gives each version a fingerprint. The client sends it back: `If-Match: "v7"`. If the order has changed since, the answer is `412 Precondition Failed`.

!!! Nouns for addresses, clear errors with stable codes, only additive changes, and a machine-readable description.

?? Which change breaks existing clients?
- Adding a field `currency` to the answer
- A new endpoint
+ Renaming `total` to `total_cents`
>> Whoever reads `total` gets nothing now. Add the new field, keep the old for a while, then retire it.

@src Google API Improvement Proposals | https://google.aip.dev/
@src RFC 9457: Problem details for HTTP APIs | https://www.rfc-editor.org/rfc/rfc9457
@src OpenAPI Specification | https://spec.openapis.org/oas/latest.html
@src Stripe API reference, a well-known example | https://docs.stripe.com/api

=== pagination | Lists: pages, filters and cursors | 2 | rest-apis

`GET /orders` works well with 50 orders. With five million, it kills the database, the network and the browser. Every list needs a limit from the first day.

## Pages by number

`?page=3&size=20` becomes `LIMIT 20 OFFSET 40`. Simple, and you can jump to page 17. But:

- **Slow at the back.** For `OFFSET 1000000`, the database reads a million rows and throws them away.
- **Wrong when data changes.** If a new order appears at the top while you read, everything moves by one, and you see an entry twice.

## Cursors

Remember *where you stopped*, not *how many you have seen*.

```sql run Offset repeats a row, a cursor doesn't
CREATE TABLE orders (id INTEGER PRIMARY KEY, created TEXT);
INSERT INTO orders VALUES (1,'10:00'),(2,'10:01'),(3,'10:02'),(4,'10:02'),(5,'10:03');
SELECT id AS page_1 FROM orders ORDER BY created DESC, id DESC LIMIT 2;
INSERT INTO orders VALUES (6,'10:04');
SELECT id AS page_2_by_offset FROM orders ORDER BY created DESC, id DESC LIMIT 2 OFFSET 2;
SELECT id AS page_2_by_cursor FROM orders WHERE (created, id) < ('10:02', 4) ORDER BY created DESC, id DESC LIMIT 2;
```

The offset showed order 4 again, the cursor didn't. With an index on `(created, id)`, page 50,000 is as quick as page 1.

Two details matter:

- **The order must be unique.** Orders 3 and 4 have the same time. Without `id` as a second key, one would be lost at the border.
- **The cursor is opaque.** Send it encoded, for instance `next_cursor: "eyJjIjoiMTA6MDIi…"`. Clients shouldn't read or build it, so you can change how it works.

| | Offset | Cursor |
|---|---|---|
| Jump to a page | yes | no |
| Speed at the back | bad | constant |
| Changing data | repeats and gaps | steady |
| For | small admin tables | feeds, APIs, exports |

## Filters and sorting

`?status=open&created_after=2026-01-01&sort=-created`. Allow only the fields you have an index for. An open "sort by anything" is an invitation to slow queries. And never put a field name from the outside straight into SQL.

## The total number

"1 to 20 of 4,812,331" needs a `COUNT(*)` over everything, each time. Do people need it? Often "more than 1,000" or simply a button "Next" is enough. Ask for one more row than you show: if you get it, there is a next page.

## Limits

Set a default and a maximum: `limit=1000000` becomes 100. For really large exports, offer a [job](#background-jobs) that creates a file.

!!! Give every list a limit. Cursors with a unique order are quick and steady, offsets are for small tables.

?? Why does the cursor contain the id in addition to the time?
- To make it longer
+ Several rows may have the same time, and the id decides between them
- The id is faster to read
>> Without a second key, the border would lie in the middle of equal rows, and some would be skipped or repeated.

@src Use the index, Luke: We need tool support for keyset pagination | https://use-the-index-luke.com/no-offset
@src Slack: Evolving API pagination | https://slack.engineering/evolving-api-pagination-at-slack/

=== validation-and-errors | Input, errors and trust | 2 | rest-apis, type-systems

Everything from outside is wrong until it is checked. And everything that can fail will. How a backend deals with these two facts shows its quality.

## Check at the border

```py run Turn unknown data into a type you can trust
from dataclasses import dataclass

class Invalid(Exception):
    def __init__(self, errors): self.errors = errors

@dataclass(frozen=True)
class NewOrder:
    product: int
    quantity: int
    email: str

    @staticmethod
    def parse(raw: dict) -> "NewOrder":
        errors = {}
        product, quantity, email = raw.get("product"), raw.get("quantity"), raw.get("email")
        if type(product) is not int: errors["product"] = "must be a whole number"
        if type(quantity) is not int or not 1 <= quantity <= 20: errors["quantity"] = "must be from 1 to 20"
        if not isinstance(email, str) or "@" not in email or len(email) > 254: errors["email"] = "isn't an email address"
        if errors: raise Invalid(errors)
        return NewOrder(product, quantity, email.strip().lower())

print(NewOrder.parse({"product": 7, "quantity": 2, "email": " Ada@Example.com "}))
try: NewOrder.parse({"product": "7", "quantity": 500})
except Invalid as e: print(e.errors)
```

In practice, use a library: Pydantic, Zod, Bean Validation. The principles stay:

- Say **all** errors at once, not one per attempt.
- Give every text a maximum length, every list a maximum size, every request a maximum number of bytes.
- **Allow** what is known to be good. Don't try to list everything bad.
- Take only the fields you expect. If you write the whole object into the database, somebody sends `"is_admin": true` (**mass assignment**).

## Two kinds of errors

| | Example | What to do |
|---|---|---|
| **Expected** | sold out, wrong password | part of the result; a clear 4xx |
| **Unexpected** | database gone, a bug | log it, alert, a general 500 |

```py run Translate in one place
class DomainError(Exception): status, code = 400, "bad_request"
class OutOfStock(DomainError): status, code = 409, "out_of_stock"

def handle(action):
    try: return 200, action()
    except DomainError as e: return e.status, {"code": e.code, "detail": str(e)}
    except Exception as e:
        print("LOG for us:", type(e).__name__, e)
        return 500, {"code": "internal", "detail": "Something went wrong. It isn't your fault."}

def sold_out(): raise OutOfStock("2 are left")
print(handle(lambda: {"id": 1})); print(handle(sold_out)); print(handle(lambda: 1 / 0))
```

The rules throw errors in *their* language. One place translates them into HTTP. No handler needs its own `try`.

## Timeouts everywhere

A call to another service without a **timeout** can hang forever. It keeps a thread and a connection busy, and soon everything stands still, because a foreign service is slow. Every call over a network needs a limit, shorter than the one your caller has with you. Many libraries have none by default.

## Logs that help

```json
{"time":"2026-12-23T09:30:01Z","level":"error","msg":"payment failed","request_id":"req_8Fk2","order_id":42,"provider_status":503,"ms":2003}
```

Fields, not sentences, so that machines can search. A request id that travels through all services. **Never** log passwords, tokens, card numbers or whole personal records.

!!! Parse at the border, list all errors, separate expected from unexpected, and put a timeout on every call.

?? A user sends `{"name": "Bo", "role": "admin"}` to change the profile, and becomes admin. What was wrong?
- The password was too short
+ The code saved every field it was given
- JSON isn't safe
>> Name the fields that may be changed, and ignore or refuse the rest.

@src OWASP: Input validation cheat sheet | https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
@src OWASP: Mass assignment cheat sheet | https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
@src AWS Builders' Library: Timeouts, retries and backoff with jitter | https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/

=== authentication | Who are you? Sessions and tokens | 2 | what-is-a-backend, tls

**Authentication** answers *who are you?* **Authorisation** answers *what may you do?* This lesson is about the first, and about how the server recognises you at the next click.

## Sessions

@diagram session-login | Log in, then come back

After login, the server creates a long random number, stores *who belongs to it*, and sends it as a cookie. At each request, it looks it up.

- Easy to end: delete the entry, and the user is out.
- Needs a lookup for each request. With Redis, that is well under a millisecond.
- The cookie: `HttpOnly; Secure; SameSite=Lax`.
- After login, always give a **new** number, or an attacker can plant one beforehand (session fixation).

## Tokens: JWT

A **JSON Web Token** carries the information itself, with a signature. The server needs no lookup.

```py run Make and check a token
import base64, hashlib, hmac, json
SECRET = b"32 random bytes from a key store"
b64 = lambda b: base64.urlsafe_b64encode(b).rstrip(b"=").decode()
un64 = lambda s: base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
sign = lambda text: b64(hmac.new(SECRET, text.encode(), hashlib.sha256).digest())

def make(claims):
    body = b64(b'{"alg":"HS256"}') + "." + b64(json.dumps(claims).encode())
    return body + "." + sign(body)

def check(token, now):
    body, _, signature = token.rpartition(".")
    if not hmac.compare_digest(sign(body), signature): return "refused: changed"
    claims = json.loads(un64(body.split(".")[1]))
    return claims if claims["exp"] > now else "refused: expired"

token = make({"sub": "user_7", "role": "customer", "exp": 1000})
print(check(token, now=900)); print(check(token, now=2000))
head, claims, sig = token.split(".")
forged = head + "." + b64(json.dumps({"sub": "user_7", "role": "admin", "exp": 1000}).encode()) + "." + sig
print(check(forged, now=900))
print("anyone can read it:", un64(claims).decode())
```

It is **signed, not encrypted**. Everybody can read it, nobody can change it.

The weakness: it is valid until it expires. If you block a user, the token still works. So keep access tokens short (5 to 15 minutes), and use a longer **refresh token**, stored on the server, to get new ones. Then you have a lookup again, only less often.

| | Session | JWT |
|---|---|---|
| Lookup per request | yes | no |
| End immediately | yes | no |
| Fits | a website with its own server | many services, other companies |

For a normal web application, a session cookie is simpler *and* safer.

## Traps with JWT

- Fix the algorithm on the server. Libraries once accepted `"alg": "none"`.
- Check `exp`, the issuer `iss` and the audience `aud`.
- Nothing secret inside.

## More factors

Something you **know** (password), **have** (phone, key) or **are** (fingerprint). A second factor stops nearly all attacks with stolen passwords. Codes by SMS can be intercepted, and codes from an app can be phished. Both are still far better than nothing.

**Passkeys** (WebAuthn) replace the password. The device keeps a private key for each site and signs a random challenge. The server has only the public key. There is nothing to steal from the server, and nothing to type into a false site, because the key belongs to the real address. How to store passwords, if you must, is in [Passwords](#passwords).

!!! A session is a random number with a lookup, a JWT carries signed facts until it expires. Prefer sessions for websites, and offer passkeys.

?? An employee is fired. With 24-hour JWTs and nothing else, what can happen?
- They are logged out at once
+ Their token keeps working for up to a day
- The token deletes itself
>> Nobody asks the server whether it is still valid. That is the price for saving the lookup.

@src OWASP: Session management cheat sheet | https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
@src RFC 8725: JSON Web Token best current practices | https://www.rfc-editor.org/rfc/rfc8725
@src passkeys.dev | https://passkeys.dev/

=== oauth | OAuth and "Sign in with…" | 3 | authentication

You want an app to print photos from your cloud. You could give it your password. OAuth is how you give it only what it needs, for as long as you like.

## Four roles

- **You**, the owner.
- The **app** that wants access (client).
- The **authorisation server**, where you log in.
- The **API** with your data (resource server).

## The authorisation code flow with PKCE

@diagram oauth-flow | Access without a password

1. The app invents a secret (**verifier**) and sends you to the login page with its fingerprint (**challenge**).
2. You log in *there* and agree to "read photos".
3. You come back with a short-lived **code** in the address.
4. The app exchanges the code *and the verifier* for tokens.
5. It calls the API with the access token.

```py run Why a stolen code is useless
import base64, hashlib, secrets
verifier = secrets.token_urlsafe(32)                         # stays in the app
fingerprint = lambda v: base64.urlsafe_b64encode(hashlib.sha256(v.encode()).digest()).rstrip(b"=").decode()
challenge = fingerprint(verifier)                            # travels through the browser

def exchange(code, v): return "tokens" if fingerprint(v) == challenge else "refused"
print("the app:  ", exchange("code123", verifier))
print("the thief:", exchange("code123", "a guess"))
```

The code travels through the browser, where it can be seen in logs or by other apps. Without the verifier, nobody can use it.

Also check the `state` value on return (it proves that *you* started this), and allow only exact return addresses.

## OAuth isn't login. OpenID Connect is

OAuth says "whoever has this token may read photos". It doesn't say *who* is there. **OpenID Connect** (OIDC) adds an **ID token**: a signed statement "this is Ada, she logged in at 9:30, *for your app*". "Sign in with Google" is OIDC. Check the signature, the issuer, the audience and the `nonce`.

## Machine to machine

With no person involved: the **client credentials** flow. A service proves itself and gets a token. In the cloud, use the identity the platform gives you instead of a secret in a file. That also works between clouds and CI systems (**workload identity federation**).

## Old ways, not any more

The *implicit* flow and the *password* flow are dropped in OAuth 2.1. PKCE is for all clients.

## Should you build it?

Building your own authorisation server is a project for experts. Use a proven product (Keycloak, Ory, Auth0, Cognito, Entra ID) or a good library. On your side, keep sessions as usual: the login at Google ends with *your* session cookie.

!!! OAuth gives limited access without a password, OIDC tells who logged in. Use the code flow with PKCE, and don't write the server yourself.

?? An app uses the access token from Google as proof of who the user is. What is wrong with that?
- Nothing
+ The token may have been issued to another app; only an ID token names your app as its audience
- Tokens are too long
>> A bad app could take a token it received and present it to yours. The audience check prevents this.

@src OAuth 2.0 simplified | https://www.oauth.com/
@src RFC 9700: Best current practice for OAuth 2.0 security | https://www.rfc-editor.org/rfc/rfc9700
@src OpenID: How OpenID Connect works | https://openid.net/developers/how-connect-works/

=== authorization | What are you allowed to do? | 2 | authentication

You are logged in as Ada. May you open invoice 1043? The most common serious hole in web applications is that nobody asked.

## The hole

```py
@app.get("/invoices/{id}")
def invoice(id: int, user = Depends(current_user)):
    return db.get_invoice(id)            # logged in, yes. But is it yours?
```

Change 1042 to 1043 in the address, and you read a stranger's invoice. It is called **broken object level authorisation** (or IDOR) and has been number one in the OWASP list for APIs for years. Random ids make guessing harder, but they are no protection.

The most reliable fix is to put the question into the query:

```sql
SELECT * FROM invoices WHERE id = $1 AND customer_id = $2;   -- $2 comes from the session
```

If nothing is found, answer 404. A 403 tells strangers that the invoice exists.

## Models

| | Rule | Example |
|---|---|---|
| **RBAC** roles | role → permissions | editors may publish |
| **ABAC** attributes | conditions on user, thing and situation | only your own department, only during working hours |
| **ReBAC** relations | paths in a graph | may read, because you are in the team that owns the folder |

```py run Permissions through relations
members = {"team:design": {"ada"}, "folder:logos": {"team:design"}}      # who has access to what
inside = {"doc:cube": "folder:logos", "doc:pay": "folder:hr"}

def can_read(user, thing):
    allowed = members.get(thing, set())
    if user in allowed or any(user in members.get(g, set()) for g in allowed): return True
    return can_read(user, inside[thing]) if thing in inside else False

print(can_read("ada", "doc:cube"), can_read("ada", "doc:pay"), can_read("bo", "doc:cube"))
```

Google describes this idea for Drive and others in the **Zanzibar** paper. SpiceDB and OpenFGA are open versions.

Start with roles. Check **permissions** in the code (`can("invoice:refund")`), not roles (`if role == "manager"`). Then you can change who may do what without searching the code.

## Principles

1. **Closed by default.** An endpoint without a rule must refuse, not allow. Best if the framework forces you to state one.
2. **Least privilege:** only what is needed, and only for as long as needed.
3. **Check on the server,** at each request. A hidden button isn't protection.
4. **In one place.** Forty copies of `if user.id == …` contain one mistake.
5. **Test the forbidden.** For each endpoint: another customer, a lower role, nobody.
6. **Write down** who changed what, for sensitive actions.

## Many customers, one database

In SaaS products, one mistake shows customer A's data to customer B. A second line of defence is **row-level security** in PostgreSQL. The database itself adds the condition to every query:

```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_tenant ON invoices USING (tenant_id = current_setting('app.tenant')::bigint);
```

Table owners bypass this, so the application should use its own database user.

!!! Being logged in isn't permission. Ask for each object, on the server, closed by default, and test that strangers are refused.

?? The API uses long random ids, so nobody can guess them. Do you still need to check the owner?
- No
+ Yes: ids appear in links, logs and screenshots
- Only for administrators
>> An id is a name and not a key. Whoever learns it must still be refused if it isn't theirs.

@src OWASP API Security Top 10 | https://owasp.org/API-Security/editions/2023/en/0x11-t10/
@src OWASP: Authorization cheat sheet | https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
@src Zanzibar: Google's consistent, global authorization system | https://research.google/pubs/zanzibar-googles-consistent-global-authorization-system/

=== database-access | Talking to the database | 2 | what-is-a-backend, sql-basics

Between your code and the database lie a connection, a translation and many chances for a slow page.

## Connection pools

Opening a connection costs several round trips, and in PostgreSQL a whole process. So the application keeps some open and lends them out.

How large? Smaller than you think. A database with 8 cores can only do so much at once. A common starting point is *cores × 2 + disks*. If you have 20 servers with 50 connections each, that is a thousand processes for PostgreSQL. Put a pooler such as **PgBouncer** in between.

**Never keep a connection while you wait for something else**, such as a payment provider. Otherwise a slow partner empties your pool, and pages that have nothing to do with it stop as well.

## Three levels of help

| | You write | Good | Watch out |
|---|---|---|---|
| **Driver** | SQL | full control | work by hand |
| **Query builder** | functions that make SQL | composable, typed | |
| **ORM** | objects | quick for the ordinary | hides what it does |

Use an ORM for reading and writing single things, and SQL for reports. Look at the SQL it produces. And learn SQL in any case.

## N + 1

The classic. Load 100 orders (1 query), then for each its customer (100 queries).

```py run Count the queries
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""CREATE TABLE customer(id INTEGER PRIMARY KEY, name TEXT); CREATE TABLE orders(id INTEGER PRIMARY KEY, customer_id INT);""")
db.executemany("INSERT INTO customer VALUES(?,?)", [(i, f"c{i}") for i in range(100)])
db.executemany("INSERT INTO orders VALUES(?,?)", [(i, i % 100) for i in range(100)])
sent = []; db.set_trace_callback(sent.append)

for _, cid in db.execute("SELECT id, customer_id FROM orders").fetchall():
    db.execute("SELECT name FROM customer WHERE id = ?", (cid,)).fetchone()
print("one by one:", len(sent)); sent.clear()

db.execute("SELECT o.id, c.name FROM orders o JOIN customer c ON c.id = o.customer_id").fetchall()
print("with a join:", len(sent))
```

At 1 ms each, 101 queries are a tenth of a second, and nobody sees it in the code: `order.customer.name` in a template is enough. Tell the ORM to load them together (`selectinload`, `include`, `JOIN FETCH`), and count the queries in your tests.

## SQL injection

```py run Never glue text into SQL
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE users(name TEXT, secret TEXT); INSERT INTO users VALUES('ada','A1'),('bo','B2');")
name = "x' OR '1'='1"
print("glued:     ", db.execute(f"SELECT * FROM users WHERE name = '{name}'").fetchall())
print("parameter: ", db.execute("SELECT * FROM users WHERE name = ?", (name,)).fetchall())
```

With a **parameter**, the value travels separately and can never become part of the command. Always. Names of tables and columns can't be parameters: choose them from a fixed list.

## Changing the schema

**Migrations** are numbered scripts in the repository, run once each and in order. While you deploy, old and new code run side by side, so a change needs several steps:

1. **Expand:** add the new column, empty.
2. New code writes both, still reads the old.
3. Fill in old rows, in small portions.
4. New code reads the new column.
5. **Contract:** remove the old, some days later.

@diagram expand-contract | Renaming a column without a break

Dangerous in one step: renaming a column, `NOT NULL` on a large table, an index without `CONCURRENTLY`. More in [databases in production](#database-operations).

!!! Small pools, parameters always, count your queries, and change the schema in steps that old code survives.

?? A page became slow after you showed the author's name next to each of 200 comments. What is the first suspicion?
+ One query for each author
- Too little memory
- The names are too long
>> The template asks for `comment.author.name` 200 times. Load all authors together.

@src PostgreSQL wiki: Number of database connections | https://wiki.postgresql.org/wiki/Number_Of_Database_Connections
@src OWASP: SQL injection prevention cheat sheet | https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
@src Martin Fowler: Parallel change | https://martinfowler.com/bliki/ParallelChange.html

=== caching | Caching | 2 | database-access, memory-hierarchy

A cache keeps an answer you have already worked out. It is the cheapest way to become fast, and one of the easiest ways to be wrong.

## Cache-aside

The usual pattern: look in the cache; if it isn't there, ask the database and put it in.

@diagram cache-aside | Hit and miss

```py run With a time limit
import time
class Cache:
    def __init__(self, clock=time.time): self.data, self.clock, self.hits, self.misses = {}, clock, 0, 0
    def get(self, key, load, ttl):
        value, until = self.data.get(key, (None, 0))
        if until > self.clock(): self.hits += 1; return value
        self.misses += 1
        value = load(); self.data[key] = (value, self.clock() + ttl)
        return value

now = 0
cache = Cache(clock=lambda: now)
for now in range(0, 100, 3): cache.get("product:7", lambda: "from the database", ttl=30)
print(f"{cache.hits} hits, {cache.misses} misses: {cache.hits / (cache.hits + cache.misses):.0%} fewer queries")
```

## What it brings

With hit rate $h$: *average time = h × cache + (1 − h) × (cache + database)*.

@chart cache | Hit rate, speed and load

Look at the load: going from 90% to 99% hits doesn't make pages much faster, but the database gets **ten times** fewer requests. The reverse is the danger. If the cache is emptied, the database suddenly gets everything.

## When is it out of date?

| Way | Freshness | Risk |
|---|---|---|
| **Time limit** (TTL) | up to TTL old | simple, always add one |
| **Delete on change** | fresh | one place forgets it |
| **Write through** | fresh | slower writes |
| **Key with a version** | exact | old ones must expire |

After a change, **delete** the entry, don't update it. Two updates at the same time can arrive in the wrong order. Delete *after* the database has committed. Even then a small gap remains, so set a TTL as well.

## Three accidents

**Stampede.** A popular entry expires, and a thousand requests go to the database together. Help: let one load while the others wait, refresh a little *before* it expires, and add a random amount to each TTL.

```py run Let only one load
import threading
lock, loads, box = threading.Lock(), 0, {}
def get():
    global loads
    if "x" not in box:
        with lock:
            if "x" not in box: loads += 1; box["x"] = "value"
    return box["x"]
ts = [threading.Thread(target=get) for _ in range(50)]
[t.start() for t in ts]; [t.join() for t in ts]
print(loads, "load for 50 requests")
```

**Penetration.** Someone asks for things that don't exist, so nothing is ever cached. Cache "not there" for a short time as well.

**Avalanche.** Thousands of entries expire in the same second. Spread the TTLs.

## Where?

Browser → CDN → memory of the server → Redis or Valkey → the database's own memory. The closer to the user, the faster, and the harder to delete.

## When memory is full

**LRU** throws out what hasn't been used for the longest time. **LFU** throws out what is used rarely. You build an [LRU cache](#lld-lru-cache) later.

## Before you cache

Could an [index](#indexes) make the query fast? Then you don't need a cache. And ask: *what happens if someone sees this value 60 seconds late?* For a product description nothing, for a bank balance a lot.

!!! Read through the cache, always with a time limit, delete on change, and plan for the moment when it is empty.

?? The hit rate falls from 99% to 98%. What does the database notice?
- 1% more load
+ Twice the load
- Nothing
>> Before, 1 in 100 requests reached it, now 2 in 100. Small changes in the hit rate are large changes in load.

@src AWS Builders' Library: Caching challenges and strategies | https://aws.amazon.com/builders-library/caching-challenges-and-strategies/
@src Redis docs: Client-side caching and patterns | https://redis.io/docs/latest/develop/reference/client-side-caching/
@src Scaling Memcache at Facebook | https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala

=== background-jobs | Background jobs | 2 | what-is-a-backend

Nobody should wait for a mail to be sent, a video to be converted or a report to be built. Say "accepted", and do it afterwards.

## The shape

@diagram job-queue | Accept, queue, work

```http
POST /exports            → 202 Accepted   { "id": "exp_9", "status": "queued" }
GET  /exports/exp_9      → 200 OK         { "status": "running", "progress": 0.4 }
GET  /exports/exp_9      → 200 OK         { "status": "done", "url": "…" }
```

A queue between web servers and workers separates them. A flood of orders fills the queue, and workers process it calmly. If a worker dies, the job is still there.

## A queue in your database

For many systems, you need no extra service. PostgreSQL can do it:

```sql Take one job that nobody else has
UPDATE jobs SET status = 'running', started_at = now(), attempts = attempts + 1
WHERE id = (
  SELECT id FROM jobs
  WHERE status = 'queued' AND run_at <= now()
  ORDER BY run_at LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING *;
```

`SKIP LOCKED` lets many workers take different jobs without waiting for each other. A great advantage: the order and the job "send confirmation" are saved in **one transaction**. Either both exist or neither. Libraries such as River, Oban, Solid Queue and pg-boss work like this.

For very many jobs or many services: SQS, RabbitMQ, Redis with Sidekiq, BullMQ or Celery.

## At least once

A worker finishes the job and dies before it can say so. The queue gives the job to somebody else. So **every job may run twice.** Write it so that this does no harm:

```py run The same mail only once
sent, outbox = set(), []
def send_confirmation(order_id):
    key = f"confirmation:{order_id}"
    if key in sent: return "already sent"
    outbox.append(order_id); sent.add(key)
    return "sent"
print(send_confirmation(42), "|", send_confirmation(42), "|", outbox)
```

More on this in [idempotency](#idempotency).

## Failing well

- **Repeat** with growing pauses and some randomness: 10 s, 1 min, 10 min, 1 h.
- After, say, eight attempts, move the job to a **dead letter queue** and tell a person. Otherwise one poisoned job blocks the rest.
- Don't repeat what can't succeed, such as a wrong address.
- Give each job a time limit.

## Watch two numbers

The **age of the oldest job** says more than the length of the queue. And how many go to the dead letter queue. If the oldest job is getting older, you need more workers, or the work is stuck.

## Long processes

An order that is paid, packed and sent takes days, with waiting, repeats and undoing. You can build this with queues and status columns, or with a workflow engine such as [Temporal](https://ai-frameworks.promptuary.in/), Step Functions or Restate, which remembers every finished step.

!!! Accept quickly, work later, expect every job twice, repeat with pauses, and park what keeps failing.

?? A job charges a card. The worker crashes after the charge but before "done". What happens next?
- Nothing
+ The job runs again, and without protection the customer pays twice
- The queue notices that the charge worked
>> The queue only knows that nobody confirmed. Send an idempotency key with the charge.

@src PostgreSQL docs: SELECT … SKIP LOCKED | https://www.postgresql.org/docs/current/sql-select.html
@src Amazon SQS: Visibility timeout and dead-letter queues | https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
@src brandur.org: Transactionally staged job drains | https://brandur.org/job-drain

=== idempotency | Safe to repeat | 2 | http, background-jobs

Networks lose answers. Clients repeat, queues repeat, users press twice. A system is only reliable if doing something twice has the same effect as once.

## The problem

@diagram lost-answer | Did it work?

The client sends "pay 50 euros". The server charges the card. The answer gets lost. The client sees a timeout. It can't know whether to send it again.

## By nature or by design

| Naturally idempotent | Not |
|---|---|
| set the status to "paid" | add 50 to the balance |
| delete order 42 | create an order |
| put 3 in the basket | put *one more* in the basket |

Often you can say it differently: "set the quantity to 3" instead of "plus one".

## Idempotency keys

For the rest, the *client* invents a random key for each action it intends, and sends the same key with each repeat.

```py run A payment API that can be repeated
import json
charges, seen = [], {}

def pay(key, body):
    if key in seen:
        old_body, answer = seen[key]
        return answer if old_body == body else (422, "this key was used for something else")
    charges.append(body["cents"])
    answer = (201, f"charge_{len(charges)}")
    seen[key] = (body, answer)
    return answer

print(pay("k1", {"cents": 5000}))
print(pay("k1", {"cents": 5000}), "again, after a timeout")
print(pay("k1", {"cents": 9900}))
print("charged:", charges)
```

In a real system, two details decide:

1. **The same transaction.** Key, result and change are stored together. Otherwise a crash in between breaks the promise.
2. **Two at the same moment.** A `UNIQUE` index on the key makes one of them fail. It then waits, or answers 409.

```sql
INSERT INTO idempotency (key, request_hash) VALUES ($1, $2)
ON CONFLICT (key) DO NOTHING;       -- 0 rows: someone was here before me
```

Keep keys for a day or more, longer than any client repeats.

## Natural keys

Better still, if the matter itself has an identity: *one* refund per order, *one* reminder per invoice and month. Then a `UNIQUE (order_id)` is enough, and no client can forget the key.

## Calling others

If you call a payment provider, send them a key too, made from *your* order (`order-42-charge`). Then a repeat after a crash uses the same key. If a partner offers nothing of the kind, ask first: "is there already a payment for order 42?"

## Exactly once?

People promise "exactly-once delivery". Over a network that isn't possible: either you may lose something, or you may repeat it. What works is **at least once, plus effects that can be repeated**. The result looks like exactly once.

!!! Whoever wants to repeat sends a key. Whoever acts stores the key together with the effect.

?? Who should create the idempotency key?
- The server, at each request
+ The client, once per intended action, and the same one for every repeat
- The database
>> Only the client knows that the second request means the same action as the first.

@src Stripe: Idempotent requests | https://docs.stripe.com/api/idempotent_requests
@src brandur.org: Implementing Stripe-like idempotency keys in Postgres | https://brandur.org/idempotency-keys
@src AWS Builders' Library: Making retries safe with idempotent APIs | https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/

=== rate-limiting | Limits | 2 | what-is-a-backend, caching

One client with a bug in a loop can take down a service for everybody. Limits keep a system fair and alive.

## Four algorithms

**Fixed window:** 100 per minute, and the counter starts at zero with each new minute. Simple, but someone can send 100 at 11:59:59 and another 100 at 12:00:00.

**Sliding window log:** keep the time of every request. Exact, but needs memory.

**Sliding window counter:** weigh the last window with the current one. Almost exact with two numbers.

**Token bucket:** a bucket fills steadily, and each request takes one token. It allows short bursts and limits the average. This is the usual choice.

```py run A token bucket
class TokenBucket:
    def __init__(self, rate, size): self.rate, self.size, self.tokens, self.last = rate, size, size, 0.0
    def allow(self, now, cost=1):
        self.tokens = min(self.size, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens < cost: return False
        self.tokens -= cost; return True

b = TokenBucket(rate=2, size=5)                     # 2 per second, up to 5 at once
print([b.allow(0) for _ in range(7)])
print([b.allow(1.0) for _ in range(3)], b.allow(10.0))
```

@chart bucket | A burst meets a token bucket

You need no clock that ticks. The tokens are worked out when somebody asks.

## Many servers

If each of ten servers counts for itself, the real limit is ten times as high. So count in one place, usually Redis. Reading and writing must be **one** step, or two servers read the same value. A small Lua script in Redis does this.

What if Redis is down? Then *let requests through* (fail open) for normal limits, and refuse for things such as login attempts.

## A clear answer

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 12
```

A good client waits that long. A bad one repeats at once and makes it worse.

## Limit by what?

By user or API key, by address (careful: a whole company may share one), by endpoint, and by **cost**: a search may cost 10, a simple read 1. For logins, count per account *and* per address, or an attacker tries one password on a million accounts.

## Overload is something else

Rate limits say: *you* are asking too much. **Load shedding** says: *we* have too much. When a server is full, it should refuse some requests at once, cheaply, and the unimportant ones first. Otherwise it takes on everything, everything takes 30 seconds, all clients have given up by then, and it does only useless work.

How many can it take at once? The limit on **concurrent** requests protects better than one on requests per second, because it adapts when things get slow.

!!! A token bucket for fairness, a shared counter for many servers, 429 with `Retry-After`, and refusing early when full.

?? Why does a token bucket allow bursts?
+ Unused tokens collect up to the size of the bucket
- It ignores the limit for a moment
- It counts per hour
>> Someone who was quiet has a full bucket and may use it at once. After that, only the steady rate remains.

@src Cloudflare: Counting things, a lot of different things | https://blog.cloudflare.com/counting-things-a-lot-of-different-things/
@src Stripe: Scaling your API with rate limiters | https://stripe.com/blog/rate-limiters
@src AWS Builders' Library: Using load shedding to avoid overload | https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/

=== graphql-and-grpc | GraphQL and gRPC | 3 | rest-apis

REST isn't the only way. GraphQL lets the client say exactly what it wants. gRPC makes calls between services small, fast and typed.

## GraphQL: ask for what you need

```graphql
query {
  user(id: "7") {
    name
    orders(first: 3) { id totalCents items { product { name } } }
  }
}
```

One request, one answer in exactly this shape. A **schema** describes what exists, and both sides can generate types from it. That is attractive with many different clients: phone, web, partners.

Behind each field stands a **resolver**. And there the price appears:

- **N + 1** is built in: for 3 orders, `product` is asked for each item. A **DataLoader** collects all ids of one round and asks once.

```py run A DataLoader in a few lines
import asyncio
class Loader:
    def __init__(self, fetch): self.fetch, self.waiting = fetch, {}
    async def load(self, key):
        if key not in self.waiting:
            self.waiting[key] = asyncio.get_running_loop().create_future()
            if len(self.waiting) == 1: asyncio.get_running_loop().call_soon(self.flush)
        return await self.waiting[key]
    def flush(self):
        batch, self.waiting = self.waiting, {}
        for key, value in self.fetch(list(batch)).items(): batch[key].set_result(value)

queries = []
def fetch(ids): queries.append(ids); return {i: f"product {i}" for i in ids}
async def main():
    loader = Loader(fetch)
    print(await asyncio.gather(*(loader.load(i) for i in (1, 2, 1, 3))))
    print("queries sent:", queries)
asyncio.run(main())
```

- **Expensive queries:** clients can nest deeply. Limit depth and cost, or allow only stored queries.
- **Caching** by address doesn't work, since everything is a POST to `/graphql`.
- Every field needs its own permission check.

## gRPC: calls between services

```proto shop.proto
syntax = "proto3";
service Stock {
  rpc Reserve (ReserveRequest) returns (ReserveReply);
  rpc Watch (WatchRequest) returns (stream StockChange);
}
message ReserveRequest { string product_id = 1; int32 quantity = 2; }
message ReserveReply { bool ok = 1; int32 left = 2; }
```

From this file, client and server code is generated in a dozen languages. Data travels as **Protocol Buffers**, compact binary, over HTTP/2. Streams in both directions are included, and so are **deadlines** that are passed on from service to service.

The numbers `= 1`, `= 2` identify the fields, not the names. So: never change a number, never use one again, only add fields. Then old and new versions understand each other.

Browsers can't speak it directly; they need gRPC-Web or Connect. And you can't just read it with `curl`.

## Choosing

| | REST | GraphQL | gRPC |
|---|---|---|---|
| Strong at | public APIs, caching, simplicity | many clients with different needs | between your own services |
| Contract | OpenAPI, if you write it | schema, required | proto, required |
| Streaming | SSE | subscriptions | built in |
| Easy to try out | yes | yes | no |

Many companies combine them: gRPC inside, REST or GraphQL outside. If one TypeScript team owns both ends, **tRPC** gives typed calls without any schema file.

!!! REST by default, GraphQL when many clients need different views, gRPC between services. Each moves the difficulty to another place.

?? Why must you never reuse a field number in a proto file?
- Numbers are used up
+ Old programs would read the new content as the old field
- The compiler gets slower
>> On the wire there are only numbers. Mark removed ones as `reserved`.

@src GraphQL: Learn | https://graphql.org/learn/
@src gRPC documentation | https://grpc.io/docs/
@src Protocol Buffers: Best practices | https://protobuf.dev/best-practices/dos-donts/

=== webhooks-and-files | Webhooks and file uploads | 2 | idempotency, authentication

Two everyday tasks that look simple and hide traps: being told by others that something has happened, and taking large files.

## Webhooks: "we'll call you"

Instead of asking the payment provider each minute "paid yet?", you give it an address, and it sends a request when something happens.

**When you receive them:**

1. **Check the signature.** Anyone can call your address.
2. **Answer quickly** with 200, and do the work in a [job](#background-jobs). Senders give up after a few seconds.
3. **Expect repeats** and store the event id.
4. **Expect the wrong order.** "Refunded" may arrive before "paid". Take the message as a hint, and ask the API for the current state.

```py run Check a signature
import hashlib, hmac
SECRET = b"whsec_demo"
def sign(body, at): return hmac.new(SECRET, f"{at}.".encode() + body, hashlib.sha256).hexdigest()

def accept(body, at, signature, now):
    if abs(now - at) > 300: return "refused: too old, maybe recorded and replayed"
    if not hmac.compare_digest(sign(body, at), signature): return "refused: wrong signature"
    return "accepted"

body = b'{"type":"paid","order":42}'
sig = sign(body, 1000)
print(accept(body, 1000, sig, now=1010))
print(accept(b'{"type":"paid","order":43}', 1000, sig, now=1010))
print(accept(body, 1000, sig, now=9000))
```

Calculate over the **raw bytes**, not over JSON that you have read and written again. `compare_digest` always takes the same time, so nobody can learn the signature letter by letter.

**When you send them:** repeat for hours with growing pauses, show your customers a log, and take care with addresses. If a customer enters `http://169.254.169.254/`, your server may read its own cloud's secrets. This is **SSRF**; see [common attacks](#common-attacks).

## Uploads

A video of 2 GB shouldn't flow through your application server. Let the browser send it **directly to object storage** such as S3:

@diagram presigned-upload | Around the server

1. The browser asks: "I'd like to upload `cat.mp4`, 2 GB, video/mp4."
2. Your server checks permission, size and type, and returns a **presigned URL**, valid for ten minutes and for exactly this object.
3. The browser sends the file there, in parts, so that a break doesn't mean starting over.
4. The storage tells you that it's complete. A worker checks and converts it.

## Never trust a file

- The name may be `../../etc/passwd`. Invent your own.
- The type is a claim. Look at the content.
- Small archives can unpack to terabytes.
- An SVG or HTML file can contain scripts. Serve uploads from **another domain**.
- Scan for malware if others download them.
- Re-create pictures: that removes hidden data and the place where they were taken.

Files belong in object storage, and the database keeps only the key, size, type and owner.

!!! Check webhooks by signature, answer at once, expect repeats. Send files straight to storage, and trust nothing about them.

?? A webhook "payment succeeded" arrives twice. What should happen?
- The order is shipped twice
+ The second one is recognised by its event id and answered with 200
- You answer with an error
>> An error would make the sender repeat it again. Store the id, do the work once, and say yes.

@src Standard Webhooks | https://www.standardwebhooks.com/
@src Amazon S3: Uploading objects with presigned URLs | https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html
@src OWASP: File upload cheat sheet | https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
