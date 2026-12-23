%% System design: worked problems | System design | magenta | Seventeen systems, each from the requirements to the hard parts. Sketch your own answer first, then compare.

=== design-url-shortener | Design a link shortener | 1 | design-method, unique-ids

`https://sho.rt/x7Kp2a` leads to a long address. The classic first task, because it's small enough to be done completely.

## Requirements

- Create a short link, follow it, optionally count clicks.
- 100 million new links per month, 100 times as many clicks.
- A link never changes. Following it must be quick and nearly always work.

## Arithmetic

```py run How much is it?
links, month = 100e6, 30 * 86_400
print(f"create: {links / month:.0f}/s, follow: {100 * links / month:,.0f}/s, in 5 years {links * 60 / 1e9:.0f} billion links, {links * 60 * 500 / 1e12:.0f} TB")
print("codes with 7 characters of 62:", f"{62 ** 7 / 1e12:.1f} trillion")
```

Writing is harmless. **Reading** is the theme, and it's perfect for caching, as nothing changes.

## Design

@diagram url-shortener | Create and follow

```http
POST /links   { "url": "https://…" }     → 201 { "short": "https://sho.rt/x7Kp2a" }
GET  /x7Kp2a                              → 302 Location: https://…
```

One table: `code` (primary key), `url`, `created_at`, `owner`.

## The interesting part: the code

| Way | Good | Bad |
|---|---|---|
| Hash of the address, first 7 characters | same address, same code | clashes; must be checked |
| Random | can't be guessed | clashes; must be checked |
| **Counter in base 62** | no clashes | guessable: +1 is the next one |

```py run A counter that doesn't look like one
A = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
def base62(n):
    out = ""
    while n: n, r = divmod(n, 62); out = A[r] + out
    return out.rjust(7, "0")
M, K = 62 ** 7, 1_580_030_173_111                          # K shares no factor with 62, so nothing repeats
def code(n): return base62(n * K % M)
def number(c): return sum(A.index(x) * 62 ** i for i, x in enumerate(reversed(c))) * pow(K, -1, M) % M
print([base62(n) for n in (1000, 1001, 1002)], "→", [code(n) for n in (1000, 1001, 1002)])
print("and back:", number(code(1001)), "| 100,000 codes, different:", len({code(n) for n in range(100_000)}))
```

This only hides the order. It isn't a secret. Anyone who must not find a link needs a check of permission.

To avoid asking the database for every number, each server fetches a **block** of 1,000. If it crashes, some numbers are lost, which doesn't matter.

## 301 or 302?

- **301** (permanent): the browser remembers it and never asks again. Quick, but you count no clicks and can change nothing.
- **302** (temporary): you see every click. Usually right.

## Growing

- Cache in front (Redis or at the CDN's edge): few links get most of the clicks. Also cache "doesn't exist" for a short time.
- The table has a single question, *by code*. It can be sharded by code with no trouble, or live in a key-value database.
- **Counting clicks:** don't add to a row at each click. Send an event to a stream, and add up in the background.

## What's often forgotten

**Abuse.** Short links hide phishing. Check addresses against known lists, allow blocking, limit creation per user. Don't allow links to your own service, or you'll build an endless loop.

!!! Few writes, very many identical reads: a unique code from a counter, a cache in front, counting in the background.

?? Why 302 rather than 301, if you want to count clicks?
- 302 is quicker
+ With a 301, browsers remember the target and skip your server the next time
- 301 is out of date
>> You'd see each person only once. And a target could never be changed for them any more.

@src Hello Interview: Design a URL shortener | https://www.hellointerview.com/learn/system-design/problem-breakdowns/bitly
@src The System Design Primer: Pastebin | https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/pastebin/README.md

=== design-rate-limiter | Design a distributed rate limiter | 2 | rate-limiting, design-method

The algorithms are in [Limits](#rate-limiting). Here the question is how 200 servers count together without slowing everything down.

## Requirements

- "100 requests per minute and API key", different per plan.
- 1 million requests per second altogether.
- At most 1 to 2 ms of additional time.
- If the limiter fails, the API must go on working.
- Slight inaccuracy is all right. (Ask! It decides the design.)

## Where?

At the [gateway](#service-discovery), before a request costs anything.

## Design

@diagram rate-limiter | Decide at the gateway, count together

Per key two numbers in Redis: tokens and time. Reading, calculating and writing must be **one** step, hence a Lua script:

```text
-- KEYS[1] the bucket, ARGV: rate per second, size, cost
local t   = redis.call('TIME');  local now = t[1] + t[2] / 1e6
local b   = redis.call('HMGET', KEYS[1], 'n', 'at')
local n   = math.min(ARGV[2], (tonumber(b[1]) or ARGV[2]) + (now - (tonumber(b[2]) or now)) * ARGV[1])
local ok  = n >= tonumber(ARGV[3]);  if ok then n = n - ARGV[3] end
redis.call('HSET', KEYS[1], 'n', n, 'at', now)
redis.call('EXPIRE', KEYS[1], math.ceil(ARGV[2] / ARGV[1]) * 2)
return { ok and 1 or 0, tostring(n) }
```

It uses the clock of *Redis*, so the clocks of the gateways don't matter. `EXPIRE` clears away keys that nobody uses.

## Growing

One Redis manages about 100,000 per second. So divide by key over ten or twenty: all requests of one API key go to the same one, so it's still exact.

## Faster: count locally

If each gateway asks for each request, that's a million network calls per second. Instead, fetch tokens **in advance**:

```py run Exact or fast
import random
def simulate(batch, limit=1000, gateways=20, requests=5000, seed=1):
    rng = random.Random(seed); left, local, calls, ok = limit, [0] * gateways, 0, 0
    for _ in range(requests):
        g = rng.randrange(gateways)
        if local[g] == 0 and left > 0: take = min(batch, left); left -= take; local[g] = take; calls += 1
        elif local[g] == 0: calls += 1
        if local[g] > 0: local[g] -= 1; ok += 1
    return ok, calls
for b in (1, 10, 50): ok, calls = simulate(b); print(f"batch of {b:>2}: {ok} allowed (limit 1000), {calls:>5,} calls to Redis for the 5,000 requests")
```

After the limit, the gateway should also remember "this key is blocked until…" and answer by itself. Exactly the clients that send too much then cost the least.

## When Redis fails

- **Fail open:** let requests through, with a rough local limit as an emergency brake. Usual for APIs.
- **Fail closed:** refuse. For login attempts and expensive actions.
- And a timeout of a few milliseconds: a *slow* Redis is worse than a dead one.

## Answers

`429` with `Retry-After`. In addition, `RateLimit` headers with what is left, so that good clients slow down by themselves.

!!! One atomic step per key, divided by key, tokens in advance for speed, and decide beforehand what happens on failure.

?? Reading and writing are two separate Redis commands. What happens under load?
- Nothing
+ Two gateways read the same number, and both allow the last request
- Redis refuses
>> Check and change must be one step. In a Lua script, nothing else runs in between.

@src Hello Interview: Design a distributed rate limiter | https://www.hellointerview.com/learn/system-design/problem-breakdowns/distributed-rate-limiter
@src Redis: Scripting with Lua | https://redis.io/docs/latest/develop/programmability/eval-intro/

=== design-news-feed | Design a news feed | 2 | read-and-write-paths, sharding

You follow 300 people. When you open the app, you see their newest posts, in less than half a second. When is the work done: when writing or when reading?

## Requirements

- Post, follow, see the feed (newest first).
- 200 million daily users, each opens the feed ten times and posts once every two days.
- A post may appear after a few seconds.

```py run Reads against writes
day, users = 86_400, 200e6
posts, feeds = users / 2 / day, users * 10 / day
print(f"{posts:,.0f} posts/s, {feeds:,.0f} feeds/s")
print(f"fan-out on write: {posts * 200:,.0f} inserts/s with 200 followers on average")
print(f"fan-out on read:  {feeds * 300:,.0f} lookups/s with 300 followed")
print("one post by someone with 100 million followers = 100 million inserts")
```

## Two ways

@diagram feed-fanout | When is the work done?

**On reading (pull):** collect the newest posts of the 300, merge, sort. Writing costs nothing. Every reading is work.

**On writing (push):** put the post's id into the ready-made list of each follower. Reading is one lookup. But a celebrity's post means 100 million writes.

**Both (hybrid):** push for normal people, and for celebrities the reader fetches the posts and merges them in. That's how Twitter described it, and it's the expected answer.

```py run The hybrid feed
import heapq
from collections import defaultdict
from itertools import islice
followers, following = defaultdict(set), defaultdict(set)
posts, inbox, CELEBRITY = defaultdict(list), defaultdict(list), 3
def follow(a, b): followers[b].add(a); following[a].add(b)
def post(who, t, text):
    posts[who].append((t, who, text))
    if len(followers[who]) < CELEBRITY:
        for f in followers[who]: inbox[f] = sorted(inbox[f] + [(t, who, text)], reverse=True)[:800]
def feed(me, n=4):
    stars = [reversed(posts[s]) for s in following[me] if len(followers[s]) >= CELEBRITY]
    return list(islice(heapq.merge(inbox[me], *stars, key=lambda p: -p[0]), n))
for a, b in [("bo", "ada"), ("cy", "ada"), ("bo", "star"), ("cy", "star"), ("di", "star")]: follow(a, b)
post("ada", 1, "tea time"); post("star", 2, "hello all"); post("ada", 3, "more tea")
print(feed("bo"), "\n", feed("di"))
```

## Design

1. `POST /posts` stores the post (database, sharded by author) and creates an event.
2. **Fan-out workers** read the event and write the id into the feed lists in Redis: at most 800 entries per person, and only for those active in the last weeks.
3. `GET /feed` reads 20 ids, merges in celebrities, and fetches the posts themselves from a cache (**hydration**).
4. Pictures come from the CDN.

Only **ids** are in the lists. If a post is edited or deleted, nothing has to be changed in a million lists. At reading time, it's simply missing.

Someone who comes back after months has no list. Build it by pulling, once.

## Sorting by relevance

Not newest first but "most interesting first":

1. **Candidates:** some 1,000 posts from various sources.
2. **Rate** with a model: how likely are a like, a comment, a long look?
3. **Rules:** not three in a row from the same person, nothing already seen.

## Going deeper

- **Scrolling:** with a [cursor](#pagination), not with page numbers. While you read, new posts are added at the top.
- **Order:** time-sorted ids are enough.
- **Following and unfollowing:** adding old posts afterwards isn't needed; filter out the unfollowed when reading.
- **Failure:** the feed lists are only a cache. They can be rebuilt.

!!! Push for the many, pull for the famous, only ids in the lists, and posts from a cache.

?? Why isn't a celebrity's post pushed into every list?
- They pay for it
+ A hundred million writes for one post take too long, though most never look
- Lists are limited to 800
>> Fetching it when reading costs one additional lookup, which is nearly always answered by a cache.

@src Hello Interview: Design a news feed | https://www.hellointerview.com/learn/system-design/problem-breakdowns/fb-news-feed
@src Raffi Krikorian: Timelines at scale | https://www.infoq.com/presentations/Twitter-Timeline-Scalability/

=== design-chat | Design a chat | 2 | realtime-protocols, nosql-families

Messages in under a second, on all devices, in the right order, and none may get lost, even if the phone is in a tunnel.

## Requirements

- Conversations between two and in groups (up to 1,000).
- Delivered and read. Online status.
- Offline: deliver when the device is back.
- 500 million users per day, 40 messages each: 230,000 per second, 100 TB per year and more.

## Design

@diagram chat | From phone to phone

- Each device holds a **WebSocket** to one of many *connection servers*. A server holds 100,000 and more.
- A **directory** (Redis) knows: *Ada's phone is on server 17*. With an expiry time, extended by heartbeats.
- The **chat service** stores and distributes.

## A message on its way

1. The phone sends `{client_id: "uuid", chat: 9, text}`.
2. The service gives it the next **number in this chat** and stores it.
3. Confirmation to the sender: ✓ (stored, not yet delivered).
4. For each device of the receivers: online? To its server. Offline? A push notification.
5. The receiver confirms: ✓✓.

**Store first, then deliver.** If delivery fails, the message is there and gets fetched.

## Nothing twice, nothing missing

```py run Numbers show the gaps
class Chat:
    def __init__(self): self.log, self.by_client = [], {}
    def send(self, client_id, text):
        if client_id not in self.by_client:                         # repeated after a lost confirmation
            self.log.append(text); self.by_client[client_id] = len(self.log)
        return self.by_client[client_id]
    def since(self, n): return list(enumerate(self.log[n:], start=n + 1))
class Phone:
    def __init__(self, chat): self.chat, self.last, self.screen = chat, 0, []
    def push(self, n, text):
        if n == self.last + 1: self.last, self.screen = n, self.screen + [text]
        elif n > self.last + 1: self.sync()                          # a gap: fetch what's missing
    def sync(self):
        for n, text in self.chat.since(self.last): self.last = n; self.screen.append(text)
chat = Chat(); phone = Phone(chat)
for i, t in enumerate(["hi", "tea?", "at four", "ok"]):
    n = chat.send(f"id{i}", t); chat.send(f"id{i}", t)              # the sender repeats every message
    if t != "tea?": phone.push(n, t)                                # one push gets lost
print(phone.screen)
```

The device knows its last number. When it comes back, it asks: "everything after 1,204". That one question solves offline, gaps and new devices.

The order holds **per chat**, given by *one* place. A common order for all chats isn't needed.

## Storing

The question is always: *the last 50 of chat 9*. So a wide-column database (Cassandra, ScyllaDB): partition `(chat_id, month)`, sorted by number. Discord describes exactly this.

## Groups

- Small: one entry per receiver, as in the [feed](#design-news-feed).
- Large channels with 100,000 people: store the message *once*, and everyone fetches with their own reading position.

## Online status

Surprisingly expensive: each change interests all your contacts. So only tell those who are *looking at the chat right now*, and wait 30 seconds before "offline", or it flickers in the underground.

## Encryption

With **end-to-end encryption** (Signal protocol), the server sees only sealed letters. Consequences: no search on the server, every device needs its own copy, and a new phone needs a way to get at the old messages.

!!! Hold the connection, store first, number per chat, and the device asks for everything after its last number.

?? The confirmation to the sender gets lost, and the app sends again. Why does the message not appear twice?
- TCP prevents it
+ It carries an id from the client, and the server recognises it
- The receiver deletes it
>> The app can't know what happened. With the same id, repeating is harmless.

@src Discord: How Discord stores trillions of messages | https://discord.com/blog/how-discord-stores-trillions-of-messages
@src Hello Interview: Design WhatsApp | https://www.hellointerview.com/learn/system-design/problem-breakdowns/whatsapp
@src Signal: Technical documentation | https://signal.org/docs/

=== design-notifications | Design a notification system | 2 | message-queues, idempotency

"Your parcel is on its way", by push, mail or SMS. A service that everybody in the company uses, and that must neither forget anybody nor annoy them.

## Requirements

- Channels: push, mail, SMS, in the app.
- 10 million per day, with campaigns of a million within minutes.
- Important ones (codes for login) in seconds, whatever else is going on.
- Users choose what they want. Nothing twice.

## Design

@diagram notifications | One entrance, many exits

1. **API:** `POST /notifications {user, type, data, key}`. Services name a *type*, not a channel.
2. **Decide:** preferences, quiet hours, limits, language, template.
3. A **queue per channel and priority**.
4. **Workers** per channel send through providers (APNs, FCM, a mail and an SMS service).
5. **Status** comes back through webhooks: delivered, opened, address doesn't exist.

## Why separate queues?

```py run A login code behind a campaign
def wait(ahead, per_second): return ahead / per_second
print(f"one queue:       the code waits {wait(1_000_000, 2000) / 60:.0f} minutes behind the campaign")
print(f"its own queue:   {wait(20, 200):.1f} seconds")
```

And if the SMS provider is down, mail goes on.

## Not twice

- The caller sends a key: `order-42-shipped`. Unique in the table of notifications.
- The worker notes "sending" *before* and "sent" *after*. If it crashes in between, nobody knows. For a parcel, send again: rather twice than not at all. For a campaign: rather not. Decide per type.
- Providers often accept a key of their own.

## Not too much

- **Bundle:** "Ada and 5 others like your picture" instead of six messages. Wait a minute and collect.
- An upper limit per person and day, except for important ones.
- Quiet hours in *their* time zone.
- Unsubscribing with one click. For bulk mail, Gmail and Yahoo require it.
- If somebody has read it in the app, the mail is no longer needed. So wait a little, then check again.

## Campaigns

A million receivers in portions of 1,000 as jobs, with an adjustable speed. Mail providers slow down new senders, so warm up new addresses. And a **stop button** that takes effect at once, including for everything already in the queue: the worker asks right before sending whether the campaign still runs.

## Clean up

If APNs says "this device doesn't exist any more", delete the token. Anyone who keeps mailing dead addresses ends up in spam.

!!! Services report types, one place decides, each channel and priority has its own queue, and keys prevent repeats.

?? Why ask for the user's preferences only just before sending, rather than at the entrance?
- It's faster
+ Something may have changed while the message waited, for example an unsubscribe
- The queue needs it
>> Checking at both places is best: at the entrance, to save work, and right before sending, to be correct.

@src System Design Interview, vol. 1, Alex Xu: notification system | https://bytebytego.com/
@src Google: Email sender guidelines | https://support.google.com/a/answer/81126
@src Firebase Cloud Messaging: Architectural overview | https://firebase.google.com/docs/cloud-messaging/fcm-architecture

=== design-video | Design a video platform | 3 | cloud-storage, cdn-and-proxies

One minute of video in 4K is several hundred megabytes. How does it reach a phone in the underground without stopping?

## Requirements

- Upload, convert, watch, on every device and at every speed.
- 5 million uploads a day, 1 billion views.
- Start in under a second, no stuttering.

```py run It's a traffic problem
views, minutes, mbit = 1e9, 5, 3
print(f"traffic: {views * minutes * 60 * mbit / 86_400 / 1e6:,.0f} Tbit/s on average")
print(f"uploads: {5e6 * 100e6 / 1e12:,.0f} TB per day at 100 MB each, before all the versions")
```

No data centre delivers ten terabits per second. The **CDN** isn't an addition here but the centre.

## Uploading

@diagram video | From upload to screen

1. In parts, [straight to object storage](#webhooks-and-files), can be continued after a break.
2. An event starts the **conversion**.
3. Cut the video into pieces of a few seconds and convert them *in parallel*: 360p to 4K, several codecs (H.264 for all, AV1 smaller but laborious).
4. In parallel: preview pictures, subtitles, checks for forbidden content.
5. All done? Mark as ready.

These steps form a graph with dependencies: a [workflow](#background-jobs). A one-hour film as 900 pieces on 900 machines is done in minutes. They are ideal for cheap spot machines, since a lost piece is simply calculated again.

Save effort: at first, convert only the common versions. Many videos are hardly ever watched. AV1 comes only when one becomes popular.

## Watching: adaptive streaming

**HLS** and **DASH** aren't a stream but many small files and a list. The *player* measures and chooses the quality for each piece.

```py run The player decides
QUALITIES = {"360p": 0.8, "720p": 2.5, "1080p": 5.0, "4K": 16.0}        # Mbit/s
def choose(mbit, buffer_s):
    safety = 0.5 if buffer_s < 5 else 0.8 if buffer_s < 15 else 1.0      # little in reserve: be careful
    return max((q for q, need in QUALITIES.items() if need <= mbit * safety), key=QUALITIES.get, default="360p")
buffer = 0.0
for mbit in (6, 6, 7, 30, 30, 1.2, 1.2, 6):
    q = choose(mbit, buffer); took = QUALITIES[q] * 4 / mbit; buffer = max(0, buffer - took) + 4
    print(f"{mbit:>4} Mbit/s → {q:5} loaded in {took:3.1f} s, {buffer:4.1f} s in reserve")
```

As they are ordinary files with HTTP, any CDN can store them.

## Delivering

A few videos make up most of the traffic. They lie at the edge, near the user. Rare ones come from further inside. Netflix even places its own machines (**Open Connect**) with internet providers and fills them at night.

## The rest

- **Metadata** (title, channel, counts): a normal database with a cache.
- **View counts:** [events and streams](#stream-processing), not one row that everybody changes.
- **Live:** pieces of one or two seconds, plus low-latency HLS. For conversations, WebRTC.
- **Protection:** signed addresses with an expiry time, DRM for films.

!!! Pieces of a few seconds, converted in parallel, delivered as files by a CDN, and the player chooses the quality.

?? Why is a video cut into pieces of a few seconds?
- Files have a maximum size
+ They can be converted in parallel, stored in caches, and the quality can change from piece to piece
- To make copying harder
>> One decision solves three problems at once.

@src Netflix Open Connect | https://openconnect.netflix.com/en/
@src Apple: HTTP Live Streaming | https://developer.apple.com/streaming/
@src Hello Interview: Design YouTube | https://www.hellointerview.com/learn/system-design/problem-breakdowns/youtube

=== design-ride-hailing | Design a ride-hailing service | 3 | geo-systems, lld-booking

Press a button, and three minutes later a car stands in front of you. Behind it: a million moving points, a match in seconds, and no driver may get two rides at once.

## Requirements

- Estimate the price, order a ride, find a driver, follow it on the map, pay.
- 1 million drivers online, position every 4 seconds: 250,000 per second.
- Never two rides for one driver.
- Found within a minute, or a clear no.

## Design

@diagram ride-hailing | Positions, matching, ride

- **Position service:** only in memory (Redis with geo index, or its own by [H3 cell](#geo-systems)), with an expiry time. The course goes to a stream for later.
- **Ride service:** PostgreSQL, a state machine: `requested → matched → arriving → riding → done`.
- **Matching:** looks for candidates, offers the ride.
- **Connection servers** with WebSockets to all phones, as in [the chat](#design-chat).

Everything can be divided by **city**. Nobody in Paris needs a driver in Tokyo. If one city fails, the others go on.

## Matching

1. The closest 20 free drivers by straight line, from the cell and its neighbours.
2. For these, the real driving time.
3. Offer to the best, **reserved for 10 seconds**.
4. Refused or silent? The next.

```py run Never two rides for one driver
class Drivers:
    def __init__(self, eta): self.eta, self.held = eta, {}
    def reserve(self, d, ride, now, seconds=10):                 # one atomic step: SET driver:d ride NX EX 10
        if d in self.held and self.held[d][1] > now: return False
        self.held[d] = (ride, now + seconds); return True
def match(drivers, ride, now, accepts):
    for d in sorted(drivers.eta, key=drivers.eta.get):
        if not drivers.reserve(d, ride, now): print(f"  {ride}: {d} is being asked by someone else"); continue
        if accepts(d): return d
        print(f"  {ride}: {d} says no"); now += 3
drivers = Drivers({"ana": 2, "ben": 3, "cem": 5})
print("ride 1 →", match(drivers, "ride 1", 0, lambda d: d != "ana"))
print("ride 2 →", match(drivers, "ride 2", 1, lambda d: True))
```

And at last, the database decides: `UPDATE drivers SET ride = $1 WHERE id = $2 AND ride IS NULL`. The reservation is only for politeness. The rule holds here.

**Better than one after the other:** collect requests for two seconds, and assign all at once so that the *sum* of waiting times gets small. The nearest driver for me may be the only one for you.

## The price

Supply and demand per cell and minute, from a stream. More demand: higher price, so that more drivers come. The price quoted is stored and holds for some minutes, though the situation changes.

## When something fails

- The driver's phone loses the connection: 30 seconds of patience, then assign anew.
- The positions are gone (Redis restarts): after four seconds, all have reported again. *That's why* they needn't be stored safely.
- A ride may never get lost. It's in PostgreSQL, and a process (workflow) watches over it.

Notice the two worlds: **volatile, large, inaccurate** (positions) and **durable, small, exact** (rides, money). Separate them.

!!! Positions in memory with an expiry time, rides in a safe database. Reserve for a short time, and let a condition in the database decide.

?? Why don't you write all positions into PostgreSQL?
- It can't store places
+ 250,000 writes per second for values that are worthless after four seconds
- It's too accurate
>> Only the last position matters for matching. The history can go into a stream and from there to cheap storage.

@src Uber: H3 | https://www.uber.com/blog/h3/
@src Hello Interview: Design Uber | https://www.hellointerview.com/learn/system-design/problem-breakdowns/uber

=== design-file-sync | Design file sync | 3 | cloud-storage, crdts

You save on the laptop, and a second later it's on the phone. You've changed one word in a 1 GB file. Surely the whole file isn't sent again?

## Requirements

- Files on all devices, also offline, with older versions, sharing.
- 100 million users, 10 GB on average: an exabyte.
- Never lose data. Conflicts must be visible.

## Blocks

Cut files into blocks of about 4 MB and name each by its **hash**.

@diagram file-sync | Files are lists of blocks

- Changed? Only the new blocks are sent.
- The same block twice, even with different users? Stored once (**deduplication**).
- Interrupted? Go on with the next block.
- Damaged? The hash shows it.

But if you insert *one byte at the beginning*, all fixed blocks shift. The solution: let the **content** decide where to cut.

```py run Cut by content
import hashlib, random
rng = random.Random(1); data = bytes(rng.randrange(256) for _ in range(200_000))
T = [rng.getrandbits(32) for _ in range(256)]
fixed = lambda d, n=1024: [d[i:i + n] for i in range(0, len(d), n)]
def by_content(d, mask=1023, low=256):
    out, start, h = [], 0, 0
    for i, b in enumerate(d):
        h = ((h << 1) + T[b]) & 0xFFFFFFFF                       # depends on the last 32 bytes only
        if i - start >= low and h & mask == 0: out.append(d[start:i + 1]); start = i + 1
    return out + [d[start:]]
names = lambda blocks: {hashlib.sha256(b).digest() for b in blocks}
changed = b"X" + data                                            # one byte at the front
for name, cut in (("fixed size", fixed), ("by content", by_content)):
    a, b = names(cut(data)), names(cut(changed)); print(f"{name}: {len(b - a)} of {len(b)} blocks are new")
```

## Design

- **Metadata** in a relational database: `file(id, folder, name, version)`, `version(id, blocks[])`, sharded by user or team. Transactions matter here.
- **Blocks** in object storage, with the hash as the name. They never change.
- **Notifying:** "something is new for you", through a long-lived connection. It carries no content. The device then asks: *everything after my position 8,812*, just like [the chat](#design-chat).

**The order when uploading:** first all blocks, *then* the new version in the metadata, in one transaction. So nobody ever sees a file whose blocks are missing.

## Conflicts

Laptop and phone change the same file offline. Each says when uploading: "my change is based on version 7".

```py run Based on which version?
class Server:
    def __init__(self): self.files = {"notes.txt": (7, "tea")}
    def upload(self, name, based_on, text, device):
        v, _ = self.files[name]
        if based_on == v: self.files[name] = (v + 1, text); return f"version {v + 1}"
        copy = f"notes (conflicted copy, {device}).txt"; self.files[copy] = (1, text)
        return f"conflict: kept as “{copy}”"
s = Server(); print(s.upload("notes.txt", 7, "tea, milk", "laptop")); print(s.upload("notes.txt", 7, "tea, jam", "phone"))
```

A file sync doesn't understand the content, so it keeps **both** and lets the person decide. Merging inside a document needs [CRDTs](#crdts) or something similar.

## The hard part is the client

It watches the file system, which behaves differently on every system: upper and lower case, forbidden characters, files that are being written at this moment, a folder moved while its content changes. Dropbox rewrote its sync engine from the ground up and tested it with millions of random sequences, in which any failure can be repeated exactly.

## Clearing up

A block may only be deleted when *no* version refers to it any more. Count references, or mark and sweep, with a waiting period of some days. Mistakes here are irreversible.

!!! Content-defined blocks named by hash, first the blocks and then the metadata, a position per device, and conflicts are kept rather than swallowed.

?? Why are the blocks uploaded before the metadata?
- They're larger
+ Otherwise another device might see a version whose content doesn't exist yet
- The order doesn't matter
>> If something breaks off, only unused blocks remain, and those can be cleared away. The reverse would be a broken file.

@src Dropbox: Rewriting the heart of our sync engine | https://dropbox.tech/infrastructure/rewriting-the-heart-of-our-sync-engine
@src Hello Interview: Design Dropbox | https://www.hellointerview.com/learn/system-design/problem-breakdowns/dropbox

=== design-web-crawler | Design a web crawler | 2 | graphs, probabilistic-structures

Follow links, load pages, remember which you've had. In principle a [breadth-first search](#graphs). In practice, the web is endless, full of traps, and belongs to other people.

## Requirements

- 1 billion pages per month, store the text.
- **Polite:** not overload any site, respect `robots.txt`.
- Continue after failures. Visit changing pages again.

```py run How much is that?
pages = 1e9; s = 30 * 86_400
print(f"{pages / s:.0f} pages/s, {pages * 100e3 * 8 / s / 1e9:.1f} Gbit/s, {pages * 20e3 / 1e12:.0f} TB of compressed text a month")
print(f"at 2 s per page: {pages / s * 2:.0f} downloads at the same time")
```

A few machines with [asynchronous input and output](#io-models) are enough.

## Design

@diagram crawler | A circle

1. **Frontier:** which addresses come next?
2. **Fetch** (with DNS cache, timeout, maximum size).
3. **Store** the raw page in object storage.
4. **Read:** text and links.
5. **Filter:** seen already? Allowed? Back to 1.

Separate fetching from reading. If reading has a bug, you repeat it with the stored pages and don't bother any site again.

## The frontier: politeness

The core. Not one queue but one **per host**, and each has a time at which it may be asked again.

```py run One queue per host
import heapq
from collections import deque
from urllib.parse import urlsplit
class Frontier:
    def __init__(self, delay=2): self.q, self.ready, self.delay = {}, [], delay
    def add(self, url):
        host = urlsplit(url).netloc
        if host not in self.q: self.q[host] = deque(); heapq.heappush(self.ready, (0, host))
        self.q[host].append(url)
    def next(self, now):
        if not self.ready or self.ready[0][0] > now: return None
        _, host = heapq.heappop(self.ready); url = self.q[host].popleft()
        if self.q[host]: heapq.heappush(self.ready, (now + self.delay, host))
        else: del self.q[host]
        return url
f = Frontier()
for u in ("https://a.org/1", "https://a.org/2", "https://a.org/3", "https://b.org/1"): f.add(u)
for now in range(5): print(now, f.next(now))
```

(A real one also remembers the waiting time of hosts whose queue is empty.) Assign hosts to machines by [consistent hashing](#consistent-hashing). Then *one* machine is responsible for the politeness towards a host, and nothing needs to be agreed on.

## Seen already?

- **Addresses:** first normalise (`HTTP://A.org:80/x#y` → `http://a.org/x`). Then a [Bloom filter](#probabilistic-structures): 10 billion addresses in about 12 GB with 1% error. A false "seen" costs one page. That's all right.
- **Contents:** the same page under ten addresses. A hash finds identical ones, **SimHash** similar ones.

## Traps

- Calendars with "next month" without end. So limits on depth and pages per host.
- Session ids in addresses.
- Pages of 10 GB, or that send one byte per second.
- Addresses that lead into your own network ([SSRF](#common-attacks)).
- Pages that only JavaScript fills. A real browser costs a hundred times as much. Only where it's needed.

## Again?

Visit news hourly and an old article once a year. Measure how often a page *has* changed and adapt the interval. `If-Modified-Since` and sitemaps save work.

And say who you are: a user agent with a contact address. Respect prohibitions, terms and copyright.

!!! A queue per host keeps you polite, a Bloom filter remembers, raw pages are stored first, and everything has limits.

?? Why assign each host to exactly one machine?
- Because of the DNS cache
+ Then that machine alone can keep the pause between requests, without agreeing with others
- Hosts are small
>> If twenty machines each waited two seconds, the site would still get ten requests per second.

@src Introduction to Information Retrieval: Web crawling | https://nlp.stanford.edu/IR-book/html/htmledition/web-crawling-and-indexes-1.html
@src RFC 9309: Robots exclusion protocol | https://www.rfc-editor.org/rfc/rfc9309
@src Hello Interview: Design a web crawler | https://www.hellointerview.com/learn/system-design/problem-breakdowns/web-crawler

=== design-typeahead | Design search suggestions | 2 | tries-and-union-find, search-engines

You type "tea", and before your finger is up, there's "teapot, tea towel, team". There are 100 milliseconds for it, network included.

## Requirements

- The ten most popular completions for each beginning.
- 5 billion searches a day, about four requests each: 230,000 per second, peak twice that.
- New trends within an hour.

## The idea: do everything beforehand

At request time, there's no time to think. So for each beginning, the finished list already exists.

@diagram typeahead | Count now, answer later

```py run A trie that knows its best
from collections import Counter
class Suggest:
    def __init__(self, counts, k=3):
        self.top = {}
        for text, n in sorted(counts.items(), key=lambda x: (-x[1], x[0])):      # most popular first
            for i in range(1, len(text) + 1):
                best = self.top.setdefault(text[:i], [])
                if len(best) < k: best.append(text)
    def ask(self, prefix): return self.top.get(" ".join(prefix.lower().split()), [])
counts = Counter({"teapot": 900, "tea towel": 300, "team": 700, "teapot glass": 400, "coffee": 1000})
s = Suggest(counts)
for p in ("te", "Tea ", "teap", "x"): print(repr(p), s.ask(p))
print(len(s.top), "beginnings for", len(counts), "searches")
```

A lookup is *one* step. A [trie](#tries-and-union-find) with the best at each node saves space, and a key-value store with the beginning as key does it as well.

## Two halves

**Collecting (slow, large):** searches into a stream, count per hour, let old ones fade (*yesterday counts half*), leave out rare and forbidden ones, build the table, distribute. If something goes wrong, the old table is still there.

**Answering (fast, simple):** the table in memory on many machines, only read. In front of that a CDN: the answers for "t", "te", "a" are the same for all and good for an hour. That takes away most requests.

## In the browser

- Wait 100 to 150 ms after the last key ([debounce](#js-functions)).
- Remember answers: going back a letter costs nothing.
- Drop late answers ([example](#frontend-system-design)).
- If "teap" gave no results, "teapx" won't either.

## Fresh trends

Rebuild the large table daily, plus a small one for the last hour. Merge both when answering.

## Going further

- **Typing errors:** "taepot". Allow a distance of one, or note frequent misspellings.
- **Personal:** your own last searches, from the device, before all others.
- **Languages:** a table for each. In Japanese, people type sounds and look for characters.
- **Responsibility:** suggestions influence. Filters for insults, private persons and dangerous advice are a must, with a list that takes effect *at once*, without rebuilding.

## Large tables

Divide by the beginning? "s" is much larger than "x". So by hash of the beginning, or by *measured* load.

!!! Work out all answers beforehand, only look them up when asked, caches in front, and a second, small table for what's new.

?? Why isn't `WHERE text LIKE 'tea%' ORDER BY count DESC LIMIT 10` enough?
- It gives wrong results
+ For short beginnings, it has to sort millions of rows, 200,000 times a second
- LIKE is forbidden
>> With an index, it's a good start for a small shop. At this size, the sorting must be done before.

@src Hello Interview: Design search autocomplete | https://www.hellointerview.com/learn/system-design/problem-breakdowns/overview
@src Elastic: Completion suggester | https://www.elastic.co/docs/reference/elasticsearch/rest-apis/search-suggesters

=== design-ticketing | Design ticket sales for a stadium | 3 | lld-booking, rate-limiting

50,000 seats, two million people, 10 o'clock sharp. The question isn't how to serve everybody. It's how to say no to most of them, kindly and quickly, and to sell each seat exactly once.

## Requirements

- Never sell a seat twice.
- Fair: who's early gets a chance, and bots don't.
- The site must not go down.
- Normal events alongside must be unaffected.

```py run How many need to get through?
people, seats = 2_000_000, 50_000
buy_seconds, at_once = 240, 5_000
print(f"requests in the first minute: {people * 10 / 60:,.0f}/s if each loads 10 things")
print(f"with {at_once:,} inside at a time: {at_once / buy_seconds:.0f} let in per second, sold out after about {seats / 2 / (at_once / buy_seconds) / 60:.0f} minutes")
```

(Two tickets each, and everybody who gets in buys.) A normal database handles 21 purchases a second easily. The two million *outside* are the problem.

## Design

@diagram ticketing | A waiting room in front

1. **Static pages from the CDN.** The countdown too. None of this reaches your servers.
2. **Waiting room.** Everyone gets a place. It runs separately and is very simple.
3. **Admission** in exactly the amount the shop can handle: a signed ticket, valid for ten minutes.
4. **Shop:** choose a seat, [hold it](#lld-booking) for five minutes, pay.
5. **PostgreSQL** decides about each seat.

## The waiting room

Whoever comes *before* 10 o'clock gets a **random** place when it begins. Whoever comes later, behind them. This takes away the advantage of loading the page at 9:59:59.999, and the need to press "reload".

```py run Places and admission
import hashlib, hmac, random
rng = random.Random(1)
early, late = [f"early{i}" for i in range(5)], ["late0", "late1"]
rng.shuffle(early); place = {u: n for n, u in enumerate(early + late, 1)}
KEY, admitted = b"demo", 0
def let_in(n): global admitted; admitted += n
def ticket(user, now): return hmac.new(KEY, f"{user}|{now + 600}".encode(), "sha256").hexdigest()[:12] if place[user] <= admitted else f"{place[user] - admitted} ahead of you"
let_in(3); print({u: ticket(u, 0) for u in place})
```

The display only needs *one number for all*: "admitted up to 14,300". It can come from the CDN and be five seconds old. Everybody calculates their own position from it. So two million people waiting cost almost nothing.

Never promise a time, only show the number. And say honestly when it's sold out.

## The seats

- `UPDATE … WHERE held_until < now()` decides, one row per seat.
- The plan with free seats is only a *view*, one second old. If somebody chooses a seat that's gone: "just taken, here's the next one".
- "Best available seat" instead of choosing by yourself saves many collisions. `SKIP LOCKED` gives each a different one.

## Against bots

Accounts with a confirmed phone number, a limit per card and account, admission bound to the account, checks when joining the queue. Perfect it won't be. Personalised tickets take away the profit from resale.

## The rest

- **Payment provider:** ask beforehand if it can handle the peak. A second one in reserve.
- **Separate** the large event: its own machines, so that the theatre next door can still sell.
- **Practise** with a load test, and turn off everything unnecessary on the day.
- Double click on "buy": an [idempotency key](#idempotency).

!!! A waiting room protects the shop, one number is enough for everybody waiting, and the database guards every single seat.

?? What makes it possible for two million people waiting to cost almost nothing?
- A large database
+ Everybody asks for the same, cacheable number and works out their position from it
- WebSockets for all
>> A personal answer for each would be two million calculations. A common one comes from the CDN.

@src Cloudflare: Building Waiting Room | https://blog.cloudflare.com/building-waiting-room-on-workers-and-durable-objects/
@src Hello Interview: Design Ticketmaster | https://www.hellointerview.com/learn/system-design/problem-breakdowns/ticketmaster

=== design-payments | Design a payment system | 3 | idempotency, outbox-and-sagas

Money must not be created, must not disappear, and must not move twice. Here correctness counts for more than speed.

## Requirements

- Customers pay, sellers get paid out, refunds.
- 1 million payments a day. That's 12 per second! Load isn't the problem.
- Every cent must be explainable, years later.
- Card data shouldn't touch your systems.

## Card data: not with you

The payment provider's form collects the number and gives you a **token**. So you only fall under the smallest part of the PCI DSS rules.

## Design

@diagram payments | Intent, attempt, ledger

- **Payment:** a state machine: `created → processing → succeeded | failed`. Every change noted with time and reason.
- **Provider adapter:** one per provider, behind the same [interface](#structural-patterns).
- **Ledger:** the truth about money.
- **Reconciliation:** compares with the provider every day.

## The dangerous moment

```text
1. store the payment as "processing", with a key      ← first, always
2. call the provider with the same key
3. store the result
```

If the program dies between 2 and 3, the money has moved and you don't know it. So a job looks for everything that's been "processing" for longer than a minute and *asks the provider* with the key. In addition, the provider reports by [webhook](#webhooks-and-files). Both ways may arrive, in any order. The state machine takes each step only once.

A timeout is **not** a "failed". Never show "payment failed" unless you know it for certain.

## Double-entry bookkeeping

For 500 years, the best protection against errors: money never appears, it *moves*. Every booking has several lines, and their sum is **zero**.

```py run A ledger that can't lose money
from collections import defaultdict
class Ledger:
    def __init__(self): self.entries, self.seen = [], set()
    def post(self, key, *lines):
        if key in self.seen: return "already booked"
        if sum(c for _, c in lines) != 0: raise ValueError("doesn't add up to zero")
        self.seen.add(key); self.entries += [(key, a, c) for a, c in lines]; return "booked"
    def balances(self):
        b = defaultdict(int)
        for _, a, c in self.entries: b[a] += c
        return dict(b)
l = Ledger()
print(l.post("pay-42", ("provider", 10_000), ("seller:ada", -9_500), ("our fee", -500)))
print(l.post("pay-42", ("provider", 10_000), ("seller:ada", -9_500), ("our fee", -500)))
print(l.post("refund-42", ("provider", -2_000), ("seller:ada", 1_900), ("our fee", 100)))
print(l.balances(), "sum:", sum(l.balances().values()))
try: l.post("oops", ("provider", 100), ("seller:ada", -90))
except ValueError as e: print("refused:", e)
```

(Negative here means: we owe it.) Entries are **never changed**. A mistake is corrected with a counter-entry. So the history remains complete, and every balance can be worked out for any day.

## Reconciliation

Every night, the provider sends a list. Compare: is everything there that we have, and the reverse? Do the amounts match? There *will* be differences. They go onto a list that a person works through. A system without reconciliation has errors as well. It just doesn't know them.

## Paying out

To strangers' accounts, and irreversible. So a waiting period, limits, and a second approval for large sums. Accumulate and pay daily instead of singly.

## Details that hurt

- Whole cents. But watch out: the yen has no cents, the Kuwaiti dinar has three decimals. Store amount *and* currency.
- Round once, in a fixed place, and book the rest somewhere.
- A refund can fail too.
- **Chargebacks** come up to months later.

!!! First store the intention, then act with a key, then record. A ledger whose lines add up to zero, and a daily comparison with the outside world.

?? The provider doesn't answer in time. What do you show the customer?
- "Payment failed, please try again"
+ "We're checking your payment", and ask the provider with the same key
- Nothing
>> The money may have moved. Asking them to try again, with a new key, could charge them twice.

@src Modern Treasury: Accounting for developers | https://www.moderntreasury.com/journal/accounting-for-developers-part-i
@src Stripe: Ledger, tracking and validating money movement | https://stripe.dev/blog/ledger-stripe-system-for-tracking-and-validating-money-movement
@src Airbnb: Avoiding double payments in a distributed payments system | https://medium.com/airbnb-engineering/avoiding-double-payments-in-a-distributed-payments-system-2981f6b070bb

=== design-key-value-store | Design a distributed key-value store | 3 | quorums, consistent-hashing, btree-and-lsm

`get(key)` and `put(key, value)` over a hundred machines, some of which are always broken. This design brings together the whole module on distributed systems.

## Requirements

- Values up to 1 MB, petabytes altogether.
- Always writable, even during failures. (So AP. For a CP store, you'd choose [Raft](#raft) per section.)
- Consistency adjustable per request.
- Add machines during operation.

## The building blocks

@diagram kv-store | Where each idea fits

| Question | Answer |
|---|---|
| Who has which key? | [consistent hashing](#consistent-hashing) with virtual nodes |
| What if one fails? | N = 3 copies in three zones |
| How many must answer? | [quorum](#quorums), R and W per request |
| Which version is newer? | [vector clocks](#time-and-clocks) or time stamps |
| Who's alive? | [gossip](#gossip) |
| A copy was away for a short time? | hinted handoff |
| It was away for long? | Merkle trees |
| How is it stored on the disk? | [LSM tree](#btree-and-lsm) |

## All together

```py run A small Dynamo
import hashlib
h = lambda s: int(hashlib.md5(s.encode()).hexdigest(), 16)
class Node:
    def __init__(self, name): self.name, self.data, self.hints, self.up = name, {}, [], True
class Store:
    def __init__(self, names, n=3): self.nodes, self.n, self.clock = [Node(x) for x in names], n, 0
    def order(self, key): return sorted(self.nodes, key=lambda x: h(f"{x.name}|{key}"))      # rendezvous
    def put(self, key, value, w=2):
        self.clock += 1; order = self.order(key); home, spare = order[:self.n], iter(order[self.n:]); acks = 0
        for node in home:
            if node.up: node.data[key] = (self.clock, value); acks += 1
            elif helper := next((s for s in spare if s.up), None):
                helper.hints.append((node, key, (self.clock, value))); acks += 1                 # keep it for the neighbour
        return acks >= w
    def get(self, key, r=2):
        found = [(node.data.get(key, (0, None)), node) for node in self.order(key)[:self.n] if node.up]
        if len(found) < r: return "not enough answers"
        newest = max(v for v, _ in found)
        stale = [node.name for v, node in found if v < newest]
        for v, node in found: node.data[key] = newest                                            # read repair
        return newest[1], f"repaired {stale}" if stale else "all agree"
    def recover(self, node):
        node.up = True
        for other in self.nodes:
            for target, key, v in [x for x in other.hints if x[0] is node]: node.data[key] = max(v, node.data.get(key, (0, None)))
            other.hints = [x for x in other.hints if x[0] is not node]
s = Store("ABCDE"); s.put("cart:7", ["tea"])
gone = s.order("cart:7")[0]; gone.up = False
print("write with one down:", s.put("cart:7", ["tea", "pot"]), "| read:", s.get("cart:7"))
s.recover(gone); print("after its return:   ", s.get("cart:7"))
gone.data["cart:7"] = (1, ["tea"]); print("an old copy:        ", s.get("cart:7"))
```

## Two writes at the same moment

- **Last one wins:** simple, loses one of them. Cassandra does this.
- **Keep both** and let the reader merge: Dynamo in the original.
- **CRDTs:** merged automatically, for suitable types.

Ask what *losing* costs. For a view count nothing, for a basket a sale.

## Hot keys

One key with 100,000 requests per second hits three machines. Help: a cache in front, more copies for exactly this key, or divide the value.

## Deleting

You can't simply remove it: a copy that was away would bring it back. So write a **tombstone** and clear it away only when every copy has certainly seen it (Cassandra waits ten days by default). If a node is away for longer than that, deleted data rises from the dead. So replace it, don't bring it back.

## Compare with a strict one

If a user name must exist only once, this store is the wrong choice. Then a Raft group per section, as in etcd, TiKV or CockroachDB. For the same number of machines, you get strictness, and lose writability if the majority is missing.

!!! Hash decides the place, quorums the safety, versions the order, gossip the membership, and hints and repairs heal it.

?? A node returns after a month. Why shouldn't you simply put it back?
- It's too slow
+ Tombstones have been cleared away, so its old data would bring deleted things back
- Its address has changed
>> For the others, the deletion is long forgotten. They'd take the old value for a new one.

@src Dynamo: Amazon's highly available key-value store | https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
@src Amazon DynamoDB: A scalable, predictably performant, and fully managed NoSQL database service | https://www.usenix.org/conference/atc22/presentation/elhemali

=== design-metrics | Design a monitoring system | 3 | observability, olap-and-columns

Ten thousand servers, each with a thousand measurements, every ten seconds. And it has to work precisely when everything else is failing.

## Requirements

- 1 million values per second in.
- Draw charts of the last hour in under a second, up to a year back.
- Alarms within a minute.
- Losing a few values is all right. Being down isn't.

```py run A million per second, but tiny
rate = 1e6
for bytes_per in (16, 1.4): print(f"{bytes_per:>4} bytes per value: {rate * 86_400 * bytes_per / 1e9:>5,.0f} GB per day")
rows = {"raw, 15 days": 15 * 86_400 / 10, "5 minutes, 90 days": 90 * 288, "1 hour, 2 years": 730 * 24}
for k, n in rows.items(): print(f"{k:20} {n:>8,.0f} points per series")
```

## Design

@diagram metrics | From the server to the alarm

1. **Collect:** *pull* (Prometheus fetches from every server; so it notices at once if one is missing) or *push* (servers send; good for short-lived jobs).
2. **Buffer** (Kafka), if it gets large.
3. **Store** for time series.
4. **Queries** for charts.
5. **Alarms:** a query every 30 seconds.

## Storing

A **series** is a name plus labels: `http_requests{service="shop", status="500"}`. Neighbouring values are alike. Facebook's **Gorilla** showed that 16 bytes shrink to 1.37:

```py run Compress like Gorilla
import struct
times = [1000 + 10 * i + (i % 7 == 0) for i in range(120)]; values = [21.0] * 60 + [21.5] * 60
bits = 64 + 64
delta = times[1] - times[0]
for a, b in zip(times[1:], times[2:]): d2 = (b - a) - delta; delta = b - a; bits += 1 if d2 == 0 else 9          # change of the change
raw = [struct.unpack(">Q", struct.pack(">d", v))[0] for v in values]
for a, b in zip(raw, raw[1:]):
    x = a ^ b; bits += 1 if x == 0 else 14 + x.bit_length() - (x & -x).bit_length() + 1                             # only the bits that differ
print(f"{120 * 16} bytes → {bits / 8:.0f} bytes, {bits / 8 / 120:.1f} per value")
```

The newest two hours stay in memory (plus a log against a crash), since nearly all questions concern them. Then blocks go to disk and, older still, to object storage.

**Thin out:** an average over 5 minutes also needs minimum, maximum and number, or peaks disappear and later calculations go wrong.

## The enemy: cardinality

Each combination of labels is a series. `user_id` as a label: a million series, and the system is dead. So **limits per team**, and a warning *before* it's full.

## Finding

An [inverted index](#search-engines) as in a search engine: `service="shop"` → list of series, `status="500"` → list; intersect.

Dashboards that 50 people have open calculate the same thing 50 times. So cache, and **calculate frequent queries in advance** (*recording rules*).

## Alarms

- Rule: *error rate over 2% for 5 minutes*. The "for" prevents alarms at every blip.
- **Group:** if a data centre fails, *one* message, not 4,000.
- **Silence** during maintenance.
- Whoever watches must be watched: a constant "I'm alive" to an *external* service that wakes someone when it stops (**dead man's switch**).

And it must not depend on what it monitors. If your monitoring runs in the same cluster with the same login, you're blind in an emergency. Facebook experienced something of that kind in October 2021: the outage took their own tools with it.

!!! Compress neighbours, newest in memory, thin out the old, limit cardinality, and run it independently of what it watches.

?? Why does an average over five minutes have to be stored together with minimum, maximum and count?
- For decoration
+ Otherwise peaks disappear, and averages of averages come out wrong
- To save space
>> With sum and count, larger periods can be calculated correctly, and with the maximum, the peak stays visible.

@src Gorilla: A fast, scalable, in-memory time series database | https://www.vldb.org/pvldb/vol8/p1816-teller.pdf
@src Prometheus: Storage | https://prometheus.io/docs/prometheus/latest/storage/
@src Meta: More details about the October 4 outage | https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/

=== design-job-scheduler | Design a job scheduler for a company | 3 | lld-task-scheduler, leases-and-locks

"Every night at two", "in 15 minutes", "after this one": ten million jobs a day on a thousand machines. None may be forgotten, and none should run twice.

## Requirements

- Once, repeated (cron), with dependencies.
- 10 million a day, at midnight 100,000 in the same minute.
- Start at most a few seconds late.
- Survive the failure of any machine.
- "At least once" and no more than one at the same time.

## Design

@diagram job-scheduler | Plan, distribute, carry out

Three separate roles:

1. **Planner:** what is due? Creates *runs*.
2. **Queue:** what's waiting to be done?
3. **Workers:** do it.

```sql The two tables
CREATE TABLE job (id bigint PRIMARY KEY, owner text, cron text, payload jsonb, next_run timestamptz, enabled bool);
CREATE INDEX ON job (next_run) WHERE enabled;
CREATE TABLE run (job_id bigint, scheduled_for timestamptz, state text, attempt int, worker text, lease_until timestamptz,
                  PRIMARY KEY (job_id, scheduled_for));
```

**The primary key does the main work:** for each job and point in time, there can be only one run. Two planners that wake up at the same time can't do any damage.

## The planner

```py run Two planners, one run
import sqlite3
db = sqlite3.connect(":memory:", isolation_level=None)
db.executescript("CREATE TABLE job(id INTEGER PRIMARY KEY, every INT, next_run INT); CREATE TABLE run(job_id INT, at INT, state TEXT DEFAULT 'waiting', worker TEXT, lease INT, PRIMARY KEY(job_id, at)); INSERT INTO job VALUES(1,60,100),(2,3600,100);")
def plan(now):
    made = 0
    for id_, every, at in db.execute("SELECT * FROM job WHERE next_run <= ?", (now,)).fetchall():
        db.execute("BEGIN IMMEDIATE")
        made += db.execute("INSERT INTO run(job_id, at) VALUES(?,?) ON CONFLICT DO NOTHING", (id_, at)).rowcount
        db.execute("UPDATE job SET next_run = ? WHERE id = ? AND next_run = ?", (at + every * ((now - at) // every + 1), id_, at))
        db.execute("COMMIT")
    return made
def claim(worker, now):
    r = db.execute("""UPDATE run SET state='running', worker=?, lease=? WHERE rowid = (SELECT rowid FROM run WHERE state='waiting'
        OR (state='running' AND lease < ?) ORDER BY at LIMIT 1) RETURNING job_id, at""", (worker, now + 30, now)).fetchone()
    return r
print("planner A made", plan(100), "| planner B made", plan(100))
print("w1 takes", claim("w1", 101), "| w2 takes", claim("w2", 101), "| w3 finds", claim("w3", 101))
print("w1 dies; 40 s later w3 takes over", claim("w3", 141))
```

## The worker

It holds a **lease** and extends it while it works. If it dies, the lease runs out and another takes over. If it was only slow, *two* run for a moment. So a [fencing number](#leases-and-locks) for writes, or idempotent jobs.

## Midnight

Everybody writes `0 0 * * *`. Remedies:

- Spread out: a fixed, random offset per job within some minutes, if the owner allows it.
- Start machines *before* midnight.
- Limits per team, so that one with 50,000 jobs doesn't block the others ([fair queues](#multi-tenancy)).
- Priorities.

## Time is difficult

- "Every day at 2:30": on one day in spring there's no 2:30, and in autumn there are two. Store the time zone and decide what applies. Or use UTC.
- The system was down for three hours. Catch up on everything, only the last, or nothing? Let the owner decide per job.

## Growing

One PostgreSQL manages 10 million runs a day (120 per second) without trouble. Partition `run` by day, so that old ones can be dropped. Beyond that: divide jobs by hash over several databases, each with its own planner.

## Dependencies

A workflow is a [directed graph without circles](#graph-algorithms). When a run ends, look: which successors now have no open predecessors? Airflow, Dagster and Temporal have this ready-made.

## For the users

What people really want: *why didn't my job run?* So a history, logs, a button "run again", and an alarm if it failed **or didn't start at all**.

!!! Planning, waiting and doing are separate. A unique key per job and time prevents repeats, leases catch dead workers.

?? Two planners start at the same moment. What prevents double runs?
- A pause between them
+ The primary key of job and planned time
- The queue notices it
>> The second insert finds the row already there and does nothing. No election of a leader is needed for it.

@src Google SRE book: Distributed periodic scheduling with cron | https://sre.google/sre-book/distributed-periodic-scheduling/
@src Hello Interview: Design a job scheduler | https://www.hellointerview.com/learn/system-design/problem-breakdowns/job-scheduler
@src Apache Airflow: Architecture overview | https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/overview.html

=== design-collaborative-editor | Design a collaborative editor | 3 | crdts, realtime-protocols

Five people type in the same paragraph, and everyone sees the others' cursors. No lock, no "please reload", and in the end the same text everywhere.

## Requirements

- Own input at once (0 ms), that of others in under 200 ms.
- Up to 100 at the same time in one document.
- Offline typing, history, undo.
- All end up with the same.

## Why it isn't simple

The text is "cat". Ada inserts "s" at position 3. At the same moment, Bo deletes position 0. If each simply carries out the other's change, position 3 no longer fits.

```py run Transform the other's change
def apply(s, op):
    kind, at, ch = op
    return s[:at] + ch + s[at:] if kind == "ins" else s[:at] + s[at + 1:]
def transform(op, other):                                   # op, as it should be after "other"
    kind, at, ch = op; k2, a2, _ = other
    if k2 == "ins" and a2 <= at: return kind, at + 1, ch
    if k2 == "del" and a2 < at: return kind, at - 1, ch
    return op
ada, bo, text = ("ins", 3, "s"), ("del", 0, ""), "cat"
naive_a, naive_b = apply(apply(text, ada), bo), apply(apply(text, bo), ada)
print("Ada sees:", apply(apply(text, ada), transform(bo, ada)), "| Bo sees:", apply(apply(text, bo), transform(ada, bo)))
naive = ("ins", 1, "X"); print("without transforming, X lands differently:", apply(apply(text, naive), bo), "vs", apply(apply(text, bo), naive))
```

(A complete version also needs rules for the same position and for deleting the same letter twice.)

## Two schools

| | **OT,** operational transformation | **CRDT** |
|---|---|---|
| Idea | adapt positions | each letter has a fixed id |
| Server | sets the order | only passes on |
| Offline for long | laborious | natural |
| Memory | small | more |
| Used by | Google Docs | Yjs, Automerge, many newer ones |

For a new project: a finished CRDT library such as **Yjs**. Don't write it yourself.

Figma chose a simpler third way: for each property of each object, *the last one wins*, decided by the server. For drawings, that's enough, as two people rarely change the same colour at the same moment.

## Design

@diagram collab-editor | One place per document

- **All connections of one document go to the same process** (by [consistent hashing](#consistent-hashing)). It has the document in memory, orders changes and distributes them. No coordination between servers.
- Changes go into a **log**, and a **snapshot** is saved now and then. Opening: snapshot plus the rest.
- If the process dies, another loads snapshot and log. Clients send what hasn't been confirmed again, recognisable by its id.

## In the client

1. Carry out your own change at once and send it.
2. Until the confirmation comes: it's *pending*.
3. Foreign changes are applied beneath the pending ones.

**Undo** takes back *my* last change, even though others have continued to write. So create an opposite change and don't restore an old state.

## Cursors and presence

Volatile. Never store, send at most 20 times a second, and forget after 30 seconds without a sign of life. Bind the cursor to a *letter's id*, not to a position, or it wanders when somebody types in front of it.

## Going deeper

- **Permissions** can change while someone is typing. The server checks each change.
- **100 people** type: bundle changes every 50 ms. 10,000 *watch*: a delayed stream for reading only.
- **History:** snapshots with names. Not every single letter.
- **Structure** instead of plain text: headings, tables, comments. Libraries such as ProseMirror ensure that the result stays valid.

!!! Own input at once, one place per document gives order, changes in a log with snapshots, cursors only in memory.

?? Why should all connections of a document lead to the same process?
- To save memory
+ Then one place can set the order, without servers having to agree with each other
- WebSockets require it
>> A document is a natural unit: nobody needs an order across documents.

@src Figma: How Figma's multiplayer technology works | https://www.figma.com/blog/how-figmas-multiplayer-technology-works/
@src Yjs documentation | https://docs.yjs.dev/
@src Joseph Gentle: CRDTs go brrr | https://josephg.com/blog/crdts-go-brrr/

=== design-llm-serving | Design an AI chat service | 3 | design-chat, rate-limiting

A chat with a language model. It looks like any other backend, until you notice that a single answer takes 20 seconds, occupies a graphics card and costs real money. This lesson is about the system around the model. How models work is part of Promptuary's AI course.

## Requirements

- Conversations with history, answers appear word by word.
- 1 million users a day, ten questions each.
- First word in under a second. Stop at any time.
- Costs under control.

```py run Everything is counted in tokens
questions = 1e6 * 10; tokens_in, tokens_out = 1500, 400
per_s = questions / 86_400 * 3                                 # peak
print(f"peak: {per_s:.0f} questions/s, {per_s * tokens_out:,.0f} tokens/s out")
print(f"at 40 tokens/s per answer: each takes {tokens_out / 40:.0f} s → {per_s * tokens_out / 40:,.0f} answers at the same time")
price_in, price_out = 1.0, 5.0                                 # example prices in $ per million tokens
print(f"per day: ${questions * (tokens_in * price_in + tokens_out * price_out) / 1e6:,.0f}")
```

## Design

@diagram llm-serving | A chat with an expensive middle

1. The browser opens a stream ([SSE](#realtime-protocols)).
2. The **chat service** checks login, limit and budget, loads the history and builds the prompt.
3. The **model gateway** chooses model and provider, repeats, counts tokens.
4. Tokens flow back. At the end, the answer is stored.

## Own graphics cards or an API?

At the start, an API. With steady, large load or strict data rules, your own.

If you run it yourself, **batching** is everything. A card can work on many answers at the same time.

```py run Wait for the longest, or fill the gaps
import random
rng = random.Random(1); jobs = [rng.choice([20, 50, 100, 800]) for _ in range(400)]; SLOTS = 16
static = sum(max(jobs[i:i + SLOTS]) for i in range(0, len(jobs), SLOTS))
def continuous():
    todo, running, steps = list(jobs), [], 0
    while todo or running:
        while todo and len(running) < SLOTS: running.append(todo.pop(0))
        n = min(running); steps += n; running = [r - n for r in running if r > n]
    return steps
c = continuous(); print(f"fixed batches: {static:,} steps, continuous: {c:,} steps → {static / c:.1f}× the throughput")
```

**Continuous batching:** as soon as an answer is finished, the next takes its place. vLLM and others do this. In addition, they keep the calculated beginning of a prompt (**KV cache**). So send the same user to the same card, if possible, and put what never changes at the front of the prompt.

## Limits by tokens, not requests

One question with 200,000 tokens costs as much as a thousand small ones. So count tokens per user and minute, plus a daily budget. *Reserve* the expected amount beforehand and correct it afterwards.

## Long conversations

The history grows and costs again with every question. Options: only the last *n* messages, summarise older ones, fetch what fits from a search. Prompt caching at the provider makes repeated beginnings much cheaper.

## When it fails

- Provider overloaded: a second one or a smaller model. The gateway decides.
- The stream breaks in the middle: the answer continues on the server and gets stored. The browser fetches it after reconnecting.
- The user presses *stop*: really stop the model as well, or you go on paying.
- Time limits: on the *first* token and *between* tokens, not on the whole.

## Safety

Texts from the web and from files can contain instructions ([prompt injection](#common-attacks)). The model's tools run with the **user's** rights, never with those of the server. The output is foreign text: don't insert it as HTML.

## Is it good?

Response time and errors aren't enough. Collect real questions with good answers and check every change to the prompt or model against them (**evals**), as with [tests](#testing). Record which version of the prompt created which answer.

!!! Stream answers, count and limit tokens, fill the cards continuously, stop when the user stops, and measure quality, not only time.

?? Why limit by tokens instead of by requests?
- Tokens are easier to count
+ One request can cost a thousand times as much as another
- Providers require it
>> Ten requests a minute say nothing about cost if one of them contains a whole book.

@src vLLM: Easy, fast, and cheap LLM serving with PagedAttention | https://blog.vllm.ai/2023/06/20/vllm.html
@src Hello Interview: Design ChatGPT | https://www.hellointerview.com/learn/system-design/problem-breakdowns/chatgpt
@src Anthropic: Prompt caching | https://platform.claude.com/docs/en/build-with-claude/prompt-caching
