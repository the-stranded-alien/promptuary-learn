%% Networking | Computer science | coral | What happens between typing an address and seeing the page, layer by layer.

=== network-layers | The network in layers | 1 | processes

Billions of devices built by thousands of companies understand each other. That works because the problem is cut into layers, and each does one job.

## Packets

Data is cut into **packets** of about 1,500 bytes. Each travels alone, may take its own way, may arrive late, twice, out of order, or not at all. Everything else is built on this unreliable base.

## Four layers

| Layer | Job | Address | Examples |
|---|---|---|---|
| **Application** | what the messages mean | a name | HTTP, DNS, SSH |
| **Transport** | from program to program | port | TCP, UDP, QUIC |
| **Network** | from machine to machine, worldwide | IP address | IP |
| **Link** | to the next device | MAC address | Ethernet, Wi-Fi |

You will also hear of the **OSI model** with seven layers. "Layer 4" means transport and "layer 7" means application. A layer 7 load balancer understands HTTP, a layer 4 one only sees connections.

## Envelopes in envelopes

Each layer puts its own header in front of what it gets from above, like a letter in an envelope in a mail bag. The receiver opens them in reverse order.

@diagram encapsulation | A message goes down, across, and up

```py run Build an envelope
import struct
message = b"GET / HTTP/1.1\r\n\r\n"
udp = struct.pack("!HHHH", 51000, 53, 8 + len(message), 0) + message     # ports, length, checksum
print(len(message), "bytes of message,", len(udp), "with the UDP header")
source, target, length, _ = struct.unpack("!HHHH", udp[:8])
print(source, "→", target, udp[8:22])
```

A router looks only at the network layer. It doesn't know whether the packet belongs to a video or a mail. So new applications need no change to the network. This is the **end-to-end principle**: keep the middle simple and put the cleverness at the ends.

## Two numbers

- **Bandwidth:** how much fits through per second.
- **Latency:** how long one bit takes to get there.

A lorry full of hard disks has huge bandwidth and terrible latency. Light in a glass fibre covers about 200 km per millisecond, so London to Sydney and back takes at least 170 ms. **You can buy bandwidth, but not latency.** Fast systems therefore make fewer round trips and put data near the user.

!!! Packets are unreliable, layers add what is missing. Each layer has its own address. Round trips cost more than bytes.

?? A page needs 30 small files, one after another, from a server 100 ms away. What helps most?
- A faster internet connection
+ Fewer round trips: ask for them together, or bring them closer
- Smaller packets
>> 30 × 100 ms is three seconds of pure waiting. More bandwidth doesn't change that.

@src Computer Networking: A Top-Down Approach, lectures by the author | https://gaia.cs.umass.edu/kurose_ross/online_lectures.htm
@src Beej's Guide to Network Concepts | https://beej.us/guide/bgnet0/html/split/
@src Stanford CS144: Introduction to Computer Networking | https://cs144.github.io/

=== ip-and-routing | IP addresses and routing | 2 | network-layers

How does a packet find one machine among billions? No device knows the whole way. Each knows only the next step.

## Addresses

An **IPv4** address is 32 bits, written as four numbers: `203.0.113.7`. That gives 4.3 billion, too few for today. **IPv6** has 128 bits: `2001:db8::7`. A large part of the world's traffic uses it, and the two live side by side.

## Networks: CIDR

`10.0.1.0/24` means: the first 24 bits name the network, the remaining 8 the machine. So /24 has 256 addresses, /16 has 65,536. A larger number means a smaller network.

```py run Networks with the standard library
import ipaddress as ip
net = ip.ip_network("10.0.0.0/16")
print(net.num_addresses, ip.ip_address("10.0.200.9") in net, ip.ip_address("10.1.0.1") in net)
print([str(s) for s in list(net.subnets(new_prefix=18))])

routes = {"0.0.0.0/0": "internet", "10.0.0.0/8": "office", "10.0.5.0/24": "lab"}
def next_hop(address):
    fits = [n for r in routes if ip.ip_address(address) in (n := ip.ip_network(r))]
    return routes[str(max(fits, key=lambda n: n.prefixlen))]
print(next_hop("10.0.5.9"), next_hop("10.9.9.9"), next_hop("8.8.8.8"))
```

## Routing

A router has a table: *for this network, send to that neighbour*. If several entries fit, the **longest** (most precise) wins. `0.0.0.0/0` fits everything and is the default route.

The internet is about 75,000 independent networks, called autonomous systems. They tell each other which addresses they can reach with **BGP**. It is built on trust. In October 2021 a mistaken change made Facebook announce that its networks were gone, and for hours they were.

## Private addresses and NAT

`10.x`, `172.16` to `172.31` and `192.168.x` are **private** and don't exist on the internet. Your router at home shares one public address among all devices. It replaces the sender's address and port and remembers the pair. This is **NAT**. A side effect: nobody outside can start a connection to you.

## The local network

Within your own network, devices use MAC addresses. **ARP** asks everybody: *who has 192.168.1.1?* The owner replies. **DHCP** gives a new device its address, the router's address and a DNS server.

## Look for yourself

```sh
ip addr                  # my addresses (ifconfig on a Mac)
ping -c 3 example.com    # is it there, how far?
traceroute example.com   # which routers are on the way?
ss -tlnp                 # which programs listen on which ports? (lsof -i on a Mac)
```

When you design a [cloud network](#cloud-networking), all of this returns: subnets, route tables, NAT gateways.

!!! `/24` counts the bits that name the network. Routers send packets one step on, by the most precise match.

?? How many addresses does `10.0.0.0/26` have?
- 26
+ 64
- 256
>> 32 − 26 leaves 6 bits, and 2 to the power of 6 is 64.

@src Cloudflare Learning: What is routing? | https://www.cloudflare.com/learning/network-layer/what-is-routing/
@src RFC 1918: Address allocation for private internets | https://www.rfc-editor.org/rfc/rfc1918
@src Cloudflare: Understanding how Facebook disappeared from the internet | https://blog.cloudflare.com/october-2021-facebook-outage/

=== tcp | TCP: reliable from unreliable | 2 | network-layers

TCP turns packets that get lost and mixed up into a clean stream of bytes. It does so with numbering, confirmations and patience.

## Three steps to say hello

@diagram tcp-handshake | Opening a connection

The client sends **SYN** with a starting number. The server answers **SYN-ACK** with its own number. The client confirms with **ACK**. One round trip, before any data flows. That is why programs keep connections open and use them again.

## Numbers and confirmations

Every byte has a number. The receiver says: *I have everything up to 5,000*. If no confirmation comes in time, or the receiver repeats the same number three times, the sender sends the missing part again. The receiver puts the pieces in order and drops duplicates.

## Two brakes

**Flow control** protects the *receiver*. It announces how much room it has. A slow reader slows the sender down.

**Congestion control** protects the *network*. Nobody tells the sender how much the network can take, so it must find out. It starts small and doubles each round trip (**slow start**). When packets get lost, it cuts back sharply, then grows slowly again.

```py run Slow start, then careful
window, threshold, history = 1, 32, []
for trip in range(1, 20):
    history.append(window)
    if trip == 9: threshold = window // 2; window = threshold      # a packet was lost
    elif window < threshold: window *= 2                           # slow start
    else: window += 1                                              # careful growth
print(history)
print("packets sent in the first 5 round trips:", sum(history[:5]))
```

New connections are slow. A small page can be finished before the connection reaches full speed. Real systems start with about 10 packets. The newer algorithm **BBR** measures speed and delay and doesn't wait for losses. **CUBIC** is the default on most systems.

## The most data in flight

Speed is limited by *window ÷ round trip*. With a window of 64 KB and 100 ms, that is 5 Mbit/s, on any line. Far connections need large windows (window scaling, which systems adjust by themselves today).

## Saying goodbye

Each side closes its own direction. Afterwards, the side that closed first keeps the pair of addresses in **TIME_WAIT** for a minute or so, in case old packets arrive. A program that opens thousands of short connections per second can run out of ports. The cure is to reuse connections: a [connection pool](#database-access).

## A stream has no messages

```py run Two sends, one receive
import socket
a, b = socket.socketpair()
a.sendall(b"hello"); a.sendall(b"world")
print(b.recv(100))
```

TCP delivers bytes, not messages. The receiver must know where one ends: by a length in front, or a mark such as a new line. Forgetting this is the most common beginner's error in network programming.

!!! One round trip to connect, numbered bytes, repeats for losses, and a speed that must be discovered. Reuse connections.

?? Your program sends two messages, and the receiver gets them stuck together. Is TCP broken?
- Yes, it should keep messages apart
+ No, TCP is a stream of bytes, and you must mark the ends of messages yourself
- Yes, use a longer pause between them
>> Pauses only hide it. Put the length before each message, or a separator after it.

@src RFC 9293: Transmission Control Protocol | https://www.rfc-editor.org/rfc/rfc9293
@src High Performance Browser Networking: Building blocks of TCP | https://hpbn.co/building-blocks-of-tcp/
@src Beej's Guide to Network Programming | https://beej.us/guide/bgnet/html/split/

=== udp-and-quic | UDP and QUIC | 2 | tcp

Sometimes a late packet is worse than a lost one. And sometimes TCP's guarantees get in the way. Then programs start from UDP.

## UDP: a postcard

Address, port, content, done. No connection, no confirmation, no order. The header has 8 bytes.

```py run Send a postcard
import socket
inbox = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); inbox.bind(("127.0.0.1", 0))
sender = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sender.sendto(b"one", inbox.getsockname()); sender.sendto(b"two", inbox.getsockname())
print(inbox.recvfrom(100)[0], inbox.recvfrom(100)[0], "two messages stay two messages")
```

| Use | Why UDP |
|---|---|
| Video calls, games | the picture from half a second ago is useless |
| DNS | one short question, one short answer. Ask again if nothing comes |
| Discovery in the local network | can go to everybody at once |

Whoever needs reliability on top of UDP must build it.

## What is wrong with TCP for the web?

**1. Too many greetings.** One round trip for TCP, one more for encryption, then the request.

**2. Head-of-line blocking.** HTTP/2 sends many files through one connection. TCP doesn't know that they are separate. If one packet is lost, *everything* behind it waits, including parts of other files that have arrived.

**3. Bound to addresses.** When your phone changes from Wi-Fi to mobile, its address changes and all connections break.

**4. Frozen.** TCP is in the kernels of billions of devices, and in boxes on the way that block what they don't know. Changes take decades.

## QUIC

QUIC runs on UDP, usually inside the browser and the web server, and rebuilds what is needed:

- **Encryption is built in.** Transport and TLS shake hands together, in one round trip. With a server you know, data can travel with the first packet (0-RTT).
- **Independent streams.** A loss holds up only the stream it belongs to.
- **Connection ids.** A connection survives a change of network.

@diagram quic-streams | A lost packet in HTTP/2 and in HTTP/3

**HTTP/3** is HTTP over QUIC. Large sites and all major browsers use it. Data sent with 0-RTT can be recorded and sent again by an attacker, so servers should accept only harmless requests that way.

!!! UDP sends single messages without promises. QUIC builds encrypted, independent streams on it, and HTTP/3 runs on QUIC.

?? Why does one lost packet slow all files down in HTTP/2, but not in HTTP/3?
- HTTP/3 packets are smaller
+ TCP delivers one ordered stream, while QUIC orders each stream by itself
- HTTP/3 never loses packets
>> TCP holds back everything behind the gap. QUIC knows which stream the missing packet belongs to.

@src RFC 9000: QUIC | https://www.rfc-editor.org/rfc/rfc9000
@src Cloudflare Learning: What is HTTP/3? | https://www.cloudflare.com/learning/performance/what-is-http3/
@src Daniel Stenberg: HTTP/3 explained | https://http3-explained.haxx.se/

=== dns | DNS: names to addresses | 1 | network-layers

People remember names, machines need addresses. DNS is the phone book of the internet: spread over the world, cached everywhere, and involved in a surprising number of outages.

## The journey of a question

@diagram dns-lookup | Who knows www.example.com?

1. The browser and the system look in their own caches.
2. They ask a **resolver**: your provider's, or a public one such as `1.1.1.1` or `8.8.8.8`.
3. The resolver asks a **root server**, which knows who is responsible for `.com`.
4. That server knows who is responsible for `example.com`.
5. The **authoritative server** there gives the answer.
6. Everybody on the way back keeps it for a while.

## Records

| Type | Says | Example |
|---|---|---|
| A, AAAA | the IPv4 or IPv6 address | `93.184.215.14` |
| CNAME | this name is another name | `shop` → `shops.provider.com` |
| MX | who takes mail for this domain | |
| TXT | free text: proof of ownership, mail rules | SPF, DKIM |
| NS | which servers are responsible | |
| CAA | who may issue certificates | |

```sh Ask yourself
dig +short example.com
dig example.com MX
dig +trace example.com       # the whole journey, from the root
```

## Time to live

Each answer has a **TTL**, the number of seconds it may be kept. That is why a change isn't seen everywhere at once. To move a service, lower the TTL to 60 a day *before*, change the address, and keep the old server running for a while. Some programs ignore the TTL and keep the address until they are restarted.

## More than a phone book

- **Sharing load:** several addresses for one name.
- **Nearness:** different answers in different parts of the world. [CDNs](#cdn-and-proxies) use this.
- **Failover:** give out only addresses of healthy servers. It is only as quick as the TTL.
- **Inside a cluster:** Kubernetes finds services by DNS names.

Classic DNS is neither encrypted nor signed. **DNS over HTTPS** hides your questions from the network. **DNSSEC** signs answers, so that nobody can forge them.

## "It's always DNS"

If a site is gone for some and works for others, think of DNS caches. If a service "can't connect", first see whether the name can be resolved. If DNS is slow, everything is.

!!! A chain of servers, each responsible for one part, and caches everywhere. TTL decides how quickly changes arrive.

?? You changed the address of your site an hour ago. Some visitors still land on the old server. Why?
- They have to clear their cookies
+ Resolvers and devices still keep the old answer until its TTL ends
- The change was not saved
>> Wait for the TTL and keep the old server alive that long. Next time, lower the TTL the day before.

@src Cloudflare Learning: What is DNS? | https://www.cloudflare.com/learning/dns/what-is-dns/
@src RFC 1034: Domain names, concepts and facilities | https://www.rfc-editor.org/rfc/rfc1034
@src Julia Evans: Mess with DNS, a playground | https://messwithdns.net/

=== http | HTTP | 1 | tcp, dns

HTTP is the language of the web: a client asks, a server answers. It is plain enough to read, and nearly every API speaks it.

## A question and an answer

```http Request
GET /products/42 HTTP/1.1
Host: shop.example.com
Accept: application/json
Authorization: Bearer eyJhbGciOi…
```

```http Response
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: max-age=60
ETag: "a1b2c3"

{"id": 42, "name": "Teapot", "cents": 2900}
```

A first line, headers, an empty line, a body. Try it: `curl -v https://example.com`.

## Methods

| Method | Meaning | Safe | Can be repeated |
|---|---|---|---|
| GET | read | yes | yes |
| HEAD | only the headers | yes | yes |
| POST | create, or do something | no | **no** |
| PUT | replace completely | no | yes |
| PATCH | change a part | no | not by itself |
| DELETE | remove | no | yes |

**Safe** means it changes nothing. A GET that deletes something will be triggered one day by a crawler or a preview. **Idempotent** means that doing it twice has the same effect as once. After a timeout, a client can repeat a PUT without worry, but not a POST. See [idempotency](#idempotency).

## Status codes

| | Meaning | Know these |
|---|---|---|
| 2xx | it worked | 200 OK, 201 Created, 204 No Content |
| 3xx | look elsewhere | 301 for good, 302 and 307 for now, 304 Not Modified |
| 4xx | **you** did something wrong | 400, 401 who are you?, 403 not allowed, 404, 409 conflict, 422, 429 too many |
| 5xx | **I** did something wrong | 500, 502 bad gateway, 503 not available, 504 timeout |

The first digit decides who has to act. Don't answer 200 with `{"error": …}` inside: caches, monitors and clients believe the number.

## No memory

HTTP is **stateless**. Each request stands alone, so any server can answer it. To recognise a user, the server sends a **cookie**, and the browser sends it back each time.

```http
Set-Cookie: session=x7f…; HttpOnly; Secure; SameSite=Lax; Max-Age=86400
```

`HttpOnly` hides it from JavaScript, `Secure` sends it only over HTTPS, `SameSite` limits requests that start at other sites.

## Caching

- `Cache-Control: max-age=31536000, immutable`: keep it for a year. For files with a fingerprint in the name.
- `Cache-Control: no-cache`: you may keep it, but ask me before you use it.
- `Cache-Control: no-store`: don't keep it. For private data.
- `ETag`: a fingerprint of the content. The browser asks "still a1b2c3?" and gets 304 without a body.

## Versions

| | New | Weakness |
|---|---|---|
| HTTP/1.1 (1997) | connections stay open | one answer after another, so browsers open about 6 connections |
| HTTP/2 (2015) | many streams in one connection, small headers | one lost packet stops all |
| HTTP/3 (2022) | runs on [QUIC](#udp-and-quic) | newer, some networks block UDP |

The meaning, that is methods, codes and headers, is the same in all three.

!!! Method, path, headers, body. 4xx is the client's fault, 5xx the server's. Safe and idempotent decide what may be repeated.

?? A payment request with POST ends in a timeout. What is true?
- The payment didn't happen
- The payment happened
+ You can't know, and sending it again could charge twice
>> The request or the answer may have been lost. This is why payment APIs ask for an idempotency key.

@src MDN: HTTP | https://developer.mozilla.org/en-US/docs/Web/HTTP
@src RFC 9110: HTTP semantics | https://www.rfc-editor.org/rfc/rfc9110
@src High Performance Browser Networking: Brief history of HTTP | https://hpbn.co/brief-history-of-http/

=== tls | TLS: the lock in the address bar | 2 | http, modular-and-information

Your packets cross networks owned by strangers. TLS makes sure that nobody can read them, change them, or pretend to be your bank.

## Three promises

1. **Secrecy:** others see only noise.
2. **Integrity:** any change is noticed.
3. **Identity:** the other side really is `bank.example`.

The third is the one people forget. A secret talk with an impostor is worthless.

## Two kinds of cryptography

- **Symmetric:** one key for both sides. Very fast (AES, ChaCha20). But how do two strangers agree on a key?
- **Asymmetric:** a public key and a private one. Slow, but anybody may know the public part. It is used to agree on a key and to sign.

TLS uses the slow kind for a moment at the start, and the fast kind for all the data.

## The handshake (TLS 1.3)

@diagram tls-handshake | One round trip to a secret

Both sides make a throwaway key pair for this one connection and exchange the public halves, as in the [Diffie–Hellman example](#modular-and-information). Because the keys are thrown away afterwards, someone who steals the server's private key next year still can't read what was recorded today. This is **forward secrecy**.

## Certificates

A certificate says: *this public key belongs to shop.example.com*, signed by a **certificate authority** (CA). Your system trusts about 150 of them. The browser checks:

- Is the chain of signatures complete, up to one I trust?
- Does the name match?
- Is it still valid?

**Let's Encrypt** gives certificates for free, automatically, after checking that you control the domain. Lifetimes are getting shorter: today at most 200 days, and by 2029 only 47. Renewing by hand is no longer realistic. An expired certificate is one of the most embarrassing and most common outages.

```sh Look at a certificate
openssl s_client -connect example.com:443 -servername example.com </dev/null | openssl x509 -noout -subject -issuer -dates
```

## What it doesn't do

- It says nothing about honesty. A fraud site can have a valid certificate.
- Others still see *which* server you talk to, from the address and usually the name.
- It ends where it is decrypted, often at the load balancer. Behind it, traffic may be open.

**Mutual TLS** (mTLS) also asks the *client* for a certificate. Services inside a company identify each other like this. See [service mesh](#service-discovery).

!!! Agree on a key in public, check the identity with a certificate, then encrypt quickly. Automate renewal.

?? A page shows the lock and a valid certificate. What do you know for sure?
- The company behind it is trustworthy
+ You are talking to the real owner of that domain name, and nobody can listen in
- The page has no viruses
>> `paypa1.example` can have a perfect certificate too. The name is what you must check.

@src The illustrated TLS 1.3 connection | https://tls13.xargs.org/
@src RFC 8446: TLS 1.3 | https://www.rfc-editor.org/rfc/rfc8446
@src Let's Encrypt: How it works | https://letsencrypt.org/how-it-works/
@src CA/Browser Forum: Ballot SC-081v3, shorter certificate lifetimes | https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/

=== realtime-protocols | WebSockets, SSE and friends | 2 | http

HTTP waits to be asked. A chat, a live score or a shared document needs the server to speak first.

## Four ways

**Polling.** Ask every few seconds: "anything new?" Simple, works everywhere, mostly wasted. Fine when a delay of 30 seconds is acceptable.

**Long polling.** The server holds the request until there is news, then answers. The client asks again at once. Nearly immediate, and it goes through every proxy.

**Server-sent events (SSE).** One HTTP answer that never ends. The server keeps adding lines:

```http
HTTP/1.1 200 OK
Content-Type: text/event-stream

id: 81
data: {"price": 1204}

id: 82
data: {"price": 1207}
```

In the browser: `new EventSource("/prices").onmessage = (e) => …`. It reconnects by itself and sends the last id, so the server can fill the gap. One direction only. The answers of AI chat services are streamed like this.

**WebSocket.** Starts as an HTTP request and turns into a connection where both sides send messages at any time. For chats, games and shared editing. You must take care of reconnecting, missed messages and signs of life yourself.

| | Direction | Reconnects | Through proxies | For |
|---|---|---|---|---|
| Polling | client asks | not needed | always | rare changes |
| SSE | server → client | built in | nearly always | feeds, progress, AI answers |
| WebSocket | both | do it yourself | mostly | chat, games, editing |
| WebRTC | browser ↔ browser | complicated | needs helpers | voice and video |

## Open connections change the server

With normal requests, any server can answer. With open connections, a user is attached to *one* server. If Ada is on server 1 and Bo on server 2, how does a message get across? The servers need something in between, such as Redis or a message broker. And a deployment cuts all connections at once: a hundred thousand clients then return at the same moment. Let them wait a random time. The [chat system](#design-chat) design works this out.

!!! Take the simplest that fits: polling, then SSE, then WebSocket. Open connections make servers stateful.

?? A page shows the progress of a long export. What fits best?
+ Server-sent events
- WebSocket
- WebRTC
>> Only the server has something to say. SSE is plain HTTP and reconnects by itself.

@src MDN: Server-sent events | https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events
@src MDN: The WebSocket API | https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
@src RFC 6455: The WebSocket protocol | https://www.rfc-editor.org/rfc/rfc6455

=== cdn-and-proxies | Proxies, load balancers and CDNs | 2 | http, dns

Between a user and your code there is nearly always somebody else: something that hands on requests, spreads them, or answers them itself.

## Proxy and reverse proxy

A **proxy** acts for the *client*, such as a company's gateway. A **reverse proxy** acts for the *server*: users talk to it and don't see what is behind. nginx, Envoy, HAProxy, Caddy and cloud load balancers do this job:

- end TLS,
- spread requests over servers,
- compress, cache, limit,
- hold slow clients, so that your application isn't kept busy,
- send `/api` here and `/images` there.

```nginx A small reverse proxy
upstream app { least_conn; server 10.0.1.11:8000; server 10.0.1.12:8000; }

server {
  listen 443 ssl;
  location /static/ { root /var/www; }
  location / {
    proxy_pass http://app;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```

Your app now sees the proxy's address as the sender. The real one is in `X-Forwarded-For`, which anybody can forge. Trust only what your own proxy added.

## How to spread

| Method | Idea | Weakness |
|---|---|---|
| Round robin | one after another | ignores that some requests are heavy |
| Least connections | who has the fewest open | needs to know the state |
| Two random choices | pick two, take the less busy | nearly as good, no central knowledge |
| Hash of user or key | always the same server | uneven, and trouble when servers change |

```py run The power of two choices
import random
random.seed(4)
def fullest(choices, servers=100, jobs=10_000):
    load = [0] * servers
    for _ in range(jobs):
        load[min(random.sample(range(servers), choices), key=load.__getitem__)] += 1
    return max(load)
print("average 100 jobs each. The fullest server with 1 choice:", fullest(1), "and with 2:", fullest(2))
```

**Health checks** ask each server regularly and take sick ones out. Check something real, but be careful: if every check also tests the shared database, a short database problem takes *all* servers out at once.

**Layer 4** balancers pass on connections, quickly and blindly. **Layer 7** balancers read each HTTP request and can decide by path or cookie.

## CDN

A **content delivery network** has servers in hundreds of cities. Users reach the nearest. If it has a copy, it answers in a few milliseconds. If not, it fetches one from your **origin** and keeps it.

@diagram cdn | The first visitor and the second

For files, use names with a fingerprint (`app.3f9a.js`) and let them be kept for a year. For pages, a short time plus `stale-while-revalidate`: show the old copy, get a new one in the background. A CDN also absorbs attacks, ends TLS near the user, and can run small programs at the edge.

The danger is caching something private. If a page with Ada's name is stored under a public address, the next visitor sees it. Mark personal answers `private` or `no-store`.

!!! A reverse proxy hides and protects servers, a balancer spreads load over healthy ones, a CDN brings copies near people.

?? Users see each other's account pages after you added a CDN. What happened?
- The database is broken
+ Personal pages were cached under an address that is the same for everybody
- Two users have the same password
>> `/account` is one address with a different answer for each user. Such answers must not go into a shared cache.

@src Cloudflare Learning: What is a CDN? | https://www.cloudflare.com/learning/cdn/what-is-a-cdn/
@src nginx docs: HTTP load balancing | https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/
@src Mitzenmacher: The power of two choices in randomized load balancing | https://www.eecs.harvard.edu/~michaelm/postscripts/tpds2001.pdf

=== url-to-page | From address to page, the whole story | 2 | tls, cdn-and-proxies

"What happens when you type an address and press Enter?" is a famous interview question because the answer touches everything. Here is a complete, medium-sized one.

@diagram url-to-page | The journey of a page

## The steps

1. **The browser reads the text.** Is it an address or a search? It adds `https://`. If the site has asked for it earlier (**HSTS**), it never even tries plain HTTP.
2. **Caches.** Maybe a service worker or the browser's cache has the page already.
3. **DNS** turns the name into an address, mostly from a cache.
4. **The connection.** TCP and TLS 1.3 take two round trips, QUIC one. The packets go from your device to the router, through your provider, across several networks, to the nearest CDN location.
5. **The request.** `GET /` with headers and cookies.
6. **At the edge.** The CDN looks for a copy. If it has none, it asks the origin.
7. **At the origin.** A load balancer picks a server. The application checks who you are, asks a cache, asks the database, and builds HTML or JSON.
8. **The answer** comes back, compressed, in packets. TCP starts slowly, so the first 14 KB matter most.
9. **The browser builds the page.** It reads HTML into a tree, finds stylesheets and scripts, fetches them, computes styles, works out positions, paints. [How browsers work](#how-browsers-work) has the details.
10. **JavaScript runs**, and often fetches more.

## Where the time goes

An example for a visitor 50 ms away, without any cache:

| Step | Time |
|---|---|
| DNS | 20 ms |
| TCP | 50 ms |
| TLS | 50 ms |
| Request, work on the server (80 ms), first byte | 130 ms |
| HTML, CSS and fonts | 100 to 200 ms |
| **Something to see** | **about 400 ms** |

Only 80 ms of it are "the server". Someone who makes that code twice as fast wins 40 ms. A CDN at 10 ms distance wins more than 150.

## Debug along the path

If a page doesn't load, go along the same way and find the first step that fails:

```sh
dig +short shop.example.com                    # is there an address?
nc -zv shop.example.com 443                    # can I connect?
curl -vI https://shop.example.com              # TLS, status, headers
curl -so /dev/null -w "dns %{time_namelookup}  tcp %{time_connect}  tls %{time_appconnect}  first byte %{time_starttransfer}  all %{time_total}\n" https://shop.example.com
```

"Connection refused" means that the machine is there but nobody listens on that port. A **timeout** means that nobody answers: a firewall, a wrong route, or a dead machine. A **502** means that the proxy works and the app behind it doesn't.

!!! Name, connection, encryption, request, work, answer, drawing. When something fails, find the first step that doesn't work.

?? `curl` says "connection timed out", not "connection refused". What does that suggest?
- The app has a bug
+ Something on the way drops the packets, such as a firewall rule
- The password is wrong
>> "Refused" is an answer from the machine. Silence means that the packets didn't arrive, or the reply didn't come back.

@src MDN: How browsers load websites | https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Web_standards/How_browsers_load_websites
@src What happens when…: a long, collaborative answer | https://github.com/alex/what-happens-when
@src High Performance Browser Networking (free) | https://hpbn.co/
