%% Cloud | Cloud and operations | coral | Renting computers by the second: what the services really are, how to connect them, and how not to be surprised by the bill.

=== what-is-cloud | What the cloud is | 1 | what-is-a-backend

The cloud is other people's data centres with an API. What's new isn't the computers but that you can have a thousand of them in a minute and give them back an hour later.

## Who does what?

| | You take care of | Example |
|---|---|---|
| **IaaS** machines | operating system and everything above | EC2, Compute Engine |
| **CaaS** containers | your container | Cloud Run, ECS, Kubernetes |
| **PaaS** platform | your code | Heroku, App Engine, Render |
| **FaaS** functions | single functions | Lambda |
| **SaaS** finished software | settings | Gmail, Slack |

The further down, the less work and the less control. **Shared responsibility:** the provider protects the building, the machines and the network. *You* protect your data, permissions and settings. Most incidents happen on your side.

## Regions and zones

@diagram regions | Regions, zones and your copies

- **Region:** a place such as Frankfurt or Mumbai.
- **Availability zone:** one or several data centres in it, with their own power, a few kilometres apart. Between zones, it takes 1 to 2 ms.
- **Edge:** hundreds of small locations close to users, for [CDN](#cdn-and-proxies) and DNS.

A machine fails now and then. A zone, rarely. A region, very rarely, but it does happen. Spread over **two or three zones** by default. Several regions only if you need it: that is many times more difficult.

## The big three

| | AWS | Google Cloud | Azure |
|---|---|---|---|
| Machines | EC2 | Compute Engine | Virtual Machines |
| Containers | ECS, EKS, Fargate | GKE, Cloud Run | AKS, Container Apps |
| Functions | Lambda | Cloud Run functions | Functions |
| Files | S3 | Cloud Storage | Blob Storage |
| SQL | RDS, Aurora | Cloud SQL, AlloyDB, Spanner | SQL Database |
| NoSQL | DynamoDB | Firestore, Bigtable | Cosmos DB |
| Queue | SQS, SNS | Pub/Sub | Service Bus |
| Analysis | Redshift, Athena | BigQuery | Fabric |
| Permissions | IAM | IAM | Entra ID |

If you know one, you'll find your way in the others: the ideas are the same.

## Why, and why not?

**For:** no purchase, growth within minutes, finished building blocks, worldwide.
**Against:** with a steady, large load often more expensive than your own hardware; dependence on a provider; bills full of surprises.

For a small project, a rented server for a few euros is entirely sufficient. Don't start with fifteen services.

## First steps

1. Turn on a **second factor** for the main account, and then don't use it for daily work.
2. Set a **budget alarm** on the first day.
3. Separate accounts for test and production.
4. Delete what you try out.

!!! The cloud is rented infrastructure with an API. You remain responsible for data and permissions. Two or three zones by default, several regions only with a reason.

?? A storage bucket was public, and customer data leaked. Whose responsibility is it?
- The provider's
+ Yours: access settings are the customer's side
- Nobody's
>> The provider keeps the service safe. Who may read your data is your setting.

@src NIST: The definition of cloud computing | https://csrc.nist.gov/pubs/sp/800/145/final
@src AWS: Shared responsibility model | https://aws.amazon.com/compliance/shared-responsibility-model/
@src Google Cloud: Compare AWS and Azure services | https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison

=== cloud-compute | Machines, containers, functions | 2 | what-is-cloud, containers-inside

Where does your code run? Four answers, from "a computer of my own" to "I only bring a function".

## The choice

| | Start | You pay for | Good for |
|---|---|---|---|
| **Virtual machine** | minute | running time | everything, full control |
| **Container service** | seconds | running time or requests | most web applications |
| **Kubernetes** | seconds | the cluster | many services, own platform |
| **Function** | ms to seconds | calls | occasional events, glue |

A good default: a **container service** without a cluster, such as Cloud Run, Fargate or Container Apps. Your container also runs elsewhere, and there are no servers to maintain.

## Virtual machines

Names such as `m7g.large` say: family (m = general, c = compute, r = memory), generation, processor (g = ARM, often cheaper), size.

Three ways of paying:

- **On demand:** full price, no commitment.
- **Reserved:** one to three years, up to about 70% cheaper. For the base load.
- **Spot:** spare capacity, up to 90% cheaper, may be taken back with two minutes' notice. For work that can be repeated.

## Scaling automatically

@diagram autoscaling | Measure, decide, start

An **autoscaling group** keeps, say, processor load near 60%. New machines need a minute or more, so don't aim for 95%. If the queue is the bottleneck, scale by the age of the oldest job, not by the processor.

The condition is that your servers are [stateless](#what-is-a-backend).

## Functions

You upload code, and it runs when something happens: a request, a file, a message, a time.

- No idle cost, and scales from zero to thousands.
- **Cold start:** if none is waiting, one has to be started. From 100 ms to several seconds.
- Limits: running time (15 minutes for Lambda), memory, no local state.
- **Thousands of functions, one database:** each opens a connection, and the database collapses. Put a pooler in between.

When is it cheaper?

```py run Function or container?
def function(requests, ms=100, gb=0.5): return requests * 0.20 / 1e6 + requests * ms / 1000 * gb * 0.0000166667
container = 2 * 18                                          # two small ones, all month (rounded example price)
for r in (100_000, 10_000_000, 30_000_000, 100_000_000): print(f"{r:>11,} requests: function ${function(r):>7.2f}, containers ${container}")
```

The prices are examples (as listed for Lambda in one US region) and change. The pattern stays: functions win with little or irregular load, and running containers win with steady load.

## ARM, GPUs, edge

- **ARM** processors (Graviton, Axion, Cobalt) often give more for the money. Build your images for both.
- **GPUs** are scarce and expensive. An unused one costs as much as a busy one.
- **Edge functions** (Cloudflare Workers and others) run in hundreds of places with practically no cold start, but with a restricted environment. If your database is in Frankfurt, an edge function in Tokyo doesn't help much.

!!! Start with a container service. Functions for occasional things, machines for control, Kubernetes only with many services.

?? A report runs for ten minutes at night. What's the cheapest?
- A machine that runs all day
+ A function or a job that exists only for these ten minutes
- A Kubernetes cluster
>> You pay for ten minutes, not for 24 hours. If it may be interrupted, spot capacity is cheaper still.

@src AWS Lambda: Quotas | https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
@src Google Cloud Run documentation | https://docs.cloud.google.com/run/docs/overview/what-is-cloud-run
@src AWS: EC2 Spot best practices | https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-best-practices.html

=== cloud-storage | Storage | 2 | what-is-cloud, file-systems

Three kinds of storage, for three kinds of need. Choosing the wrong one costs money or sleep.

## Three kinds

| | Like | Access | For |
|---|---|---|---|
| **Object** (S3) | a giant dictionary of files | HTTP, whole files | pictures, backups, logs, data lakes |
| **Block** (EBS) | a disk in a computer | one machine, blocks | databases |
| **File** (EFS) | a network drive | many machines, folders | old applications, shared folders |

There's also the **local disk** of the machine: very fast, and gone when the machine is gone.

## Object storage

The foundation of the cloud. Practically without limit, cheap, and built for eleven nines of durability (99.999999999%): objects are spread over several zones.

- There are no folders. `photos/2026/cat.jpg` is one long name.
- You replace whole objects. You can't change the middle.
- Since 2020, S3 shows new data at once (strongly consistent).
- With `If-None-Match` and `If-Match`, you write only if nobody was faster. Whole databases are built on this today.

@diagram object-lifecycle | Getting older, getting cheaper

**Lifecycle rules** move old data to cheaper classes. The archive costs a fraction, but reading takes hours and has a price.

## How durable, how available?

**Durability:** is it still there? **Availability:** can I get it right now? Eleven nines of durability don't mean that it always answers. And they don't help if *you* delete it.

```py run What eleven nines mean
objects = 10_000_000
print(f"expected loss: one object every {1 / (objects * 1e-11):,.0f} years")
```

Against your own mistakes: **versioning** (deleting only sets a marker) and **object lock** (nobody can delete before a date).

## Erasure coding

Three copies cost three times the space. **Erasure coding** divides data into, say, 10 parts and calculates 4 more. Any 10 of the 14 are enough. That survives four failures and needs only 1.4 times the space.

```py run The smallest version: XOR
a, b = b"tea for ", b"two cups"
parity = bytes(x ^ y for x, y in zip(a, b))
print("b is lost, rebuilt from a and parity:", bytes(x ^ y for x, y in zip(a, parity)).decode())
```

## Safe settings

- **Block public access** for the whole account. For websites, let only the CDN read the bucket.
- Access for a limited time with [presigned URLs](#webhooks-and-files).
- Encryption is on by default. With your own key, you can also control and record who decrypts.

## Hidden costs

- **Traffic out** to the internet costs, often more than the storage itself. Inside a region it's usually free or cheap. Some providers don't charge for it.
- Millions of tiny files cost through *requests*. Pack them together.
- Interrupted uploads and old versions remain and cost. Clean them up with a rule.

!!! Object storage for files, block storage for databases. Durability doesn't protect against deletion: turn on versioning.

?? Someone deletes all customer pictures by mistake. S3 promises eleven nines. What saves you?
- The eleven nines
+ Versioning, or a protected copy
- A larger bucket
>> The storage did exactly what it was told. Durability is about broken disks and not about commands.

@src Amazon S3: Data durability | https://docs.aws.amazon.com/AmazonS3/latest/userguide/DataDurability.html
@src Building and operating a pretty big storage system called S3 | https://www.allthingsdistributed.com/2023/07/building-and-operating-a-pretty-big-storage-system.html
@src Google Cloud: Storage classes | https://docs.cloud.google.com/storage/docs/storage-classes

=== cloud-networking | Networks in the cloud | 2 | what-is-cloud, ip-and-routing

By default, whatever isn't meant to be public shouldn't be reachable. The network is the first wall.

## VPC

A **virtual private cloud** is your own network with private addresses, such as `10.0.0.0/16`. You divide it into **subnets**, one per zone and purpose.

@diagram vpc | Public in front, private behind

| Subnet | Has | Reachable from the internet |
|---|---|---|
| **Public** | load balancer | yes |
| **Private** | application | no, but may go out through NAT |
| **Data** | database | neither in nor out |

What makes a subnet public is only its **route** to the internet gateway.

## Security groups

A firewall around each resource. Rules can name other **groups** instead of addresses:

- Load balancer: 443 from everywhere.
- Application: 8080 only from the *load balancer group*.
- Database: 5432 only from the *application group*.

If a new application server is added, it belongs to the group and needs no new rule. Security groups are *stateful*: the answer to an allowed request may always return.

If something doesn't connect: timeout means "the firewall swallowed it", "connection refused" means "arrived, but nobody is listening". That saves an hour of searching.

## Out and across

- **NAT gateway:** lets private machines out, nobody in. It costs per hour *and* per gigabyte, and is a well-known surprise on the bill.
- **Private endpoints:** reach S3 and other services without going over the internet. Cheaper and safer.
- **Peering, transit gateway:** connect networks. So plan address ranges that **don't overlap**.
- **VPN, direct line:** to your own offices and data centres.

```py run Plan subnets
import ipaddress
vpc = ipaddress.ip_network("10.0.0.0/16")
subnets = vpc.subnets(new_prefix=20)
for name in ("public-a", "public-b", "private-a", "private-b", "data-a", "data-b"):
    n = next(subnets); print(f"{name:10} {str(n):15} {n.num_addresses:,} addresses")
```

## Load balancers

- **Layer 7** (HTTP): sees path and header, ends TLS, can send `/api` elsewhere.
- **Layer 4** (TCP): only forwards connections, very fast, for everything that isn't HTTP.

They ask each server for its **health** and leave out the sick ones.

## Getting to the machines

No open SSH port to the world. Use the provider's access, such as Session Manager, which checks identities and records everything. No bastion, no key files.

## Don't rely on the wall

**Zero trust:** being inside doesn't prove anything. Services authenticate to each other as well (mTLS), and each request is checked. The network is one layer among several.

!!! Only the load balancer is public. Rules name groups, not addresses. Watch the cost of NAT, and plan ranges without overlap.

?? The application can't reach the database. The connection hangs until the timeout. What do you check first?
- The password
+ The security group: a silent timeout usually means that packets are dropped
- The SQL query
>> With a wrong password, you'd get an answer. Silence means that nothing arrives.

@src AWS: What is Amazon VPC? | https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html
@src Google: BeyondCorp, a new approach to enterprise security | https://research.google/pubs/beyondcorp-a-new-approach-to-enterprise-security/

=== cloud-iam | Identity and permissions | 2 | what-is-cloud, authorization

In the cloud, every click and every program is an API call, and IAM decides on each one. A mistake here opens everything.

## Who may do what with which?

```json An AWS policy
{
  "Effect": "Allow",
  "Action": ["s3:GetObject", "s3:PutObject"],
  "Resource": "arn:aws:s3:::shop-uploads/invoices/*",
  "Condition": { "Bool": { "aws:SecureTransport": "true" } }
}
```

- **Principal:** who? A person, a program, another account.
- **Action:** what? `s3:GetObject`.
- **Resource:** with which?
- **Condition:** under what circumstances?

```py run How the decision is made
from fnmatch import fnmatch
def decide(policies, action, resource):
    hits = [p["effect"] for p in policies if fnmatch(action, p["action"]) and fnmatch(resource, p["resource"])]
    return "denied (explicitly)" if "deny" in hits else "allowed" if "allow" in hits else "denied (nobody allowed it)"
policies = [{"effect": "allow", "action": "s3:*", "resource": "shop/*"}, {"effect": "deny", "action": "s3:Delete*", "resource": "*"}]
for a, r in [("s3:GetObject", "shop/a.pdf"), ("s3:DeleteObject", "shop/a.pdf"), ("s3:GetObject", "bank/x")]: print(f"{a:16} {r:11} {decide(policies, a, r)}")
```

Nothing is allowed by default. An explicit **deny** beats every allow.

## Roles rather than keys

An access key in a file is a password that never expires and turns up in Git. Instead, a program gets a **role**: the platform gives it credentials that change after a few hours by themselves.

- Machine, container, function: a role attached to it.
- CI such as GitHub Actions: through **OIDC**, the pipeline proves who it is and gets a role for this run. No stored key.
- People: single sign-on with a second factor, and roles for a limited time.

@diagram cloud-role | Short-lived access instead of a key

## Least privilege, in practice

1. Start with little and add what is missing, not the other way round.
2. Look at what is really used. The providers have analysers for it.
3. `"Action": "*"` and `"Resource": "*"` together: only for real administrators.
4. Limits from above: organisation rules that even an administrator can't get round, for instance "only in the EU" or "nobody switches off the audit log".
5. **Accounts as walls.** Separate accounts for production, test and logs are the strongest separation. A mistake in one stays there.

Careful with *indirect* rights: whoever may start a machine **with any role** effectively has all roles (`iam:PassRole`).

## Emergency and record

- A **break-glass** access for emergencies, sealed. Every use sets off an alarm.
- **Audit log** (CloudTrail and others) into a separate account where nobody can delete it.

!!! Forbidden by default, roles rather than keys, separate accounts, and an audit log that can't be deleted.

?? How should a GitHub Actions workflow get access to AWS?
- An access key in the repository's secrets
+ Through OIDC, with a role that lasts only for this run
- With the administrator's password
>> What isn't stored can't be stolen. And the role can be limited to one repository and one branch.

@src AWS: Security best practices in IAM | https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
@src GitHub docs: OpenID Connect in cloud providers | https://docs.github.com/en/actions/concepts/security/openid-connect

=== managed-services | Databases, queues and other building blocks | 2 | cloud-compute, choosing-a-database

The greatest advantage of the cloud isn't renting machines but not having to run a database at three in the morning.

## Managed databases

You get backups, updates, failover and monitoring. You still have to do: schema, indexes, queries, connection limits, and the test that a restore works.

- **RDS, Cloud SQL:** ordinary PostgreSQL or MySQL, run by somebody else. The sensible default.
- **Aurora, AlloyDB, Neon:** separate compute from storage. Replicas share the same storage, so they're created quickly and lag very little.
- **DynamoDB, Firestore, Cosmos DB:** no servers visible at all, and the bill goes by access. Excellent if you know your [access patterns](#nosql-families) in advance.

@diagram storage-compute | Compute here, storage there

## Queues and events

| | Pattern | After reading |
|---|---|---|
| **SQS, Pub/Sub** queue | one message, one worker | gone |
| **SNS, EventBridge** topic | one message to all who are interested | gone |
| **Kinesis, managed Kafka** stream | many readers, in order | stays for days |

The typical combination: one **topic**, and behind it a separate **queue** per receiver. If one receiver is down, its queue simply fills up, and the others notice nothing.

## Other blocks

- **API gateway:** login, limits and routing in front of your services.
- **Secrets and keys:** Secrets Manager, KMS.
- **Workflows:** Step Functions, for processes with waiting and repeats.
- **Mail, search, maps, identity:** there's something for everything.

## Buy or build yourself?

```py run A rough calculation
hours_per_month, rate = 12, 80                      # care for your own database: updates, backups, alarms
own = 150 + hours_per_month * rate                  # machine + working time
managed = 400
print(f"your own: about €{own} a month, managed: about €{managed}")
```

The machine is cheaper, the time isn't. This turns around when you have *many* and a team for them.

## Lock-in

Fear of dependence often leads to building everything yourself. Look at it soberly: *what would it cost to leave?*

- PostgreSQL as a service: a day or a few. Low.
- S3: many others speak the same API. Low.
- DynamoDB, Step Functions, a hundred Lambda functions: rewriting. High.

High can be right if the gain is large. Decide on purpose. "Multi-cloud for safety" usually doubles the effort and leaves you with only what both can do.

!!! Leave the running of databases and queues to others as long as you're small. Calculate with working time, and know the price of leaving.

?? One event should inform mail, stock and statistics, and a failure in one mustn't affect the others. What do you build?
- One queue for all three
+ One topic, with a queue of its own for each receiver
- Three direct calls
>> In a shared queue, each message would reach only one. Direct calls hang when one of them hangs.

@src Amazon Aurora: Design considerations for high throughput cloud-native relational databases | https://www.amazon.science/publications/amazon-aurora-design-considerations-for-high-throughput-cloud-native-relational-databases
@src AWS: Fanout to Amazon SQS queues | https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html
@src Gregor Hohpe: Don't get locked up into avoiding lock-in | https://martinfowler.com/articles/oss-lockin.html

=== high-availability | Availability and disasters | 3 | cloud-networking

"How available must it be?" is a question about money. Each further nine costs about ten times as much as the last. First you need to know what it's about.

## Nines

| Availability | Down per year |
|---|---|
| 99% | 3.7 days |
| 99.9% | 8.8 hours |
| 99.99% | 53 minutes |
| 99.999% | 5 minutes |

```py run In a row and side by side
def series(*a):
    p = 1
    for x in a: p *= x
    return p
def parallel(a, n): return 1 - (1 - a) ** n
print(f"five services at 99.9% in a row: {series(*[0.999] * 5):.3%}")
print(f"two servers at 99%, side by side: {parallel(0.99, 2):.3%}")
```

What you *all need* multiplies downwards. What *replaces each other* multiplies upwards, but only if the failures are independent. Two servers on the same power supply aren't.

@chart availability | More parts, more copies

## Remove single points of failure

Go through your drawing and ask at each box: *what if this disappears now?* Load balancer, application in several zones, database with a standby in another zone, NAT per zone, DNS. And: the certificate that expires, the one person who knows the password.

**Static stability:** when a zone fails, the others must manage *without starting anything new first*. If you need six servers, run nine in three zones. In a large failure, everybody wants new machines at the same moment.

## When the region is gone

| Strategy | Back after | Lost | Cost |
|---|---|---|---|
| **Backup and restore** | hours to a day | hours | small |
| **Pilot light:** database runs along, the rest is off | tens of minutes | seconds to minutes | low |
| **Warm standby:** everything runs, small | minutes | seconds | medium |
| **Active-active** | practically none | possibly conflicts | at least double, and complicated |

- **RTO:** how long until it's back?
- **RPO:** how much data may be missing?

Ask the business. "Nothing may ever fail" lasts until somebody sees the price.

@diagram failover | From one region to another

## Practise

A plan that nobody has carried out is fiction. Typical discoveries at the first test: the backup lacks a table, the DNS entry is valid for 24 hours, the login system stood in the region that failed.

**Game day:** on a Tuesday morning, switch off a zone on purpose, with everybody at the table. See [chaos engineering](#chaos-engineering).

## What really fails

It's seldom hardware. Most outages come from **changes**: a deployment, a setting, an expired certificate, a wrong command. So the best investment in availability is often careful [deployment](#deployment-strategies) and not a second region.

!!! Know RTO and RPO, spread over zones, have enough in reserve, and practise the emergency. Most failures come from changes.

?? Your service needs four others, each 99.9% available. What can you reach at most, without precautions?
- 99.9%
+ About 99.6%
- 99.99%
>> 0.999⁴ ≈ 0.996. Only if some of them may be missing (a cache, a fallback) do you get better than that.

@src AWS: Disaster recovery options in the cloud | https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
@src AWS Builders' Library: Static stability using availability zones | https://aws.amazon.com/builders-library/static-stability-using-availability-zones/
@src Google SRE book: Embracing risk | https://sre.google/sre-book/embracing-risk/

=== cloud-cost | What it costs | 2 | cloud-compute, cloud-storage

The cloud bill is a design document. It shows what your architecture really does. Engineers decide on it with every line.

## What you pay for

1. **Compute:** time × size, whether used or not.
2. **Storage:** GB × month.
3. **Traffic:** out to the internet, between regions, *between zones*.
4. **Requests** and managed services.

## Where the money lies

Most find savings in the same places:

- **Things that nobody uses:** forgotten test machines, disks without a computer, old snapshots.
- **Too large:** a machine at 5% load. Look at two weeks of measurements and halve it.
- **Test runs around the clock.** Switched off at night and at the weekend, you save about two thirds.
- **On-demand price for the base load.** Reserve what always runs.
- **Logs.** Many companies pay more for logs and metrics than for the application.
- **NAT and traffic between zones.**

```py run Nights and weekends
hours_week = 168; work = 5 * 12
print(f"running 5 × 12 hours: {1 - work / hours_week:.0%} saved")
on_demand, reserved, spot = 1.00, 0.60, 0.30           # relative prices, rounded
base, day, batch = 10, 6, 8                            # machines
before = (base + day + batch) * on_demand
after = base * reserved + day * on_demand * work / hours_week + batch * spot
print(f"after the change: {after / before:.0%} of the old bill")
```

## Unit cost

"The bill rose by 30%" says nothing. "The cost *per order* fell from 4 to 3 cents" says a lot. Growth may cost something. Costs per customer that rise are a warning.

## FinOps in small

1. **Tags** on everything: team, service, environment. Without them, nobody knows whom to ask.
2. **Alarm** at unusual daily costs, not at the end of the month.
3. Costs visible for those who cause them, next to the performance figures.
4. Estimate the cost in every [design document](#writing-docs).
5. A regular hour for clearing up.

An endless loop between a function and a queue can cost thousands overnight. So set **upper limits** for everything that scales by itself.

## Saving on the wrong side

Two weeks of an engineer's work to save 40 euros a month isn't worth it. And don't save on backups. First the largest items, which are nearly always three or four.

!!! Switch off, make smaller, reserve the base load, watch traffic and logs. Measure cost per customer and set upper limits.

?? Which measure usually saves most in a test environment at once?
- A different language
+ Switching it off at night and at the weekend
- Compressing pictures
>> A week has 168 hours, of which about 60 are working time. The rest is paid for nothing.

@src FinOps Foundation: Framework | https://www.finops.org/framework/
@src AWS Well-Architected: Cost optimization | https://docs.aws.amazon.com/wellarchitected/latest/cost-optimization-pillar/welcome.html

=== well-architected | Checking a cloud design | 2 | high-availability, cloud-cost

All large providers have written down what a good system needs. The lists are alike, and they make an excellent checklist for your own.

## Six pillars

| Pillar | The question |
|---|---|
| **Operation** | Can we change it safely and see what happens? |
| **Security** | Who may do what, and would we notice abuse? |
| **Reliability** | What if a part fails? |
| **Performance** | Do the means fit the load? |
| **Cost** | What do we pay for, and does it bring something? |
| **Sustainability** | How little energy will do? |

They pull against each other. Another region improves reliability and hurts cost and operation. A good design says *which* was preferred and why.

## A reference design

@diagram web-reference | A web application in the cloud

This carries the great majority of products, up to millions of users:

1. **CDN** for files, with protection against attacks.
2. **Load balancer** over three zones.
3. **Containers**, stateless, scaled automatically.
4. **PostgreSQL**, managed, with a standby in another zone and a read replica.
5. **Redis** for cache and sessions.
6. **Object storage** for files.
7. **Queue and workers** for everything slow.
8. **Logs, metrics, traces, alarms.**
9. Everything described [as code](#infrastructure-as-code).

And before that? One server with a database on it, a backup to object storage, and a monitor from outside. For the first hundred customers, it's enough. Grow from there in steps, when a number asks for it.

## A review in one hour

- What happens when each of these boxes disappears?
- When was the last restore?
- Who can delete everything, and with what?
- How do we notice that customers have a problem, before they write?
- How long from commit to production, and how do we get back?
- What was the largest surprise on the last bill?
- What would we do with ten times the load? What would break first?

Each question to which nobody knows the answer is a task.

## The strangest mistakes

- Designing for a million users before there are a hundred.
- A cluster, a service mesh and five databases for three developers.
- Clicking everything together by hand in the console, so that nobody can build it a second time.
- One account for everything.

!!! Check operation, security, reliability, performance, cost and energy. Start with a simple reference design, and ask of each box what happens without it.

?? What is the best first step for a new product with 50 users?
- Three regions, Kubernetes, service mesh
+ A small, simple set-up with backups, monitoring and infrastructure as code
- Its own data centre
>> The simple system can grow. The complicated one costs time every day that the product needs.

@src AWS Well-Architected Framework | https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html
@src Google Cloud: Well-Architected Framework | https://docs.cloud.google.com/architecture/framework
@src Azure: Cloud design patterns | https://learn.microsoft.com/en-us/azure/architecture/patterns/
