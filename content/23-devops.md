%% DevOps and reliability | Cloud and operations | coral | From a commit to a running service: containers, pipelines, deployments, monitoring, and what to do when it breaks.

=== linux-servers | Running a Linux server | 1 | terminal, processes

Under every container and every function lies a Linux machine. Whoever can find their way around one is calm when something goes wrong.

## Looking around

```sh The first five minutes on an unknown server
uptime                      # how long running, load over 1, 5, 15 minutes
free -h                     # memory: look at "available"
df -h; df -i                # disk space, and number of files
ps aux --sort=-%mem | head  # who needs the most
ss -tlnp                    # who listens on which port
journalctl -u shop --since "10 min ago"   # the service's log
dmesg -T | tail             # what the kernel says, such as "Out of memory: Killed process"
```

**Load** is the number of processes that are running or waiting. On 8 cores, 8 is full and 30 is a traffic jam.

## Services with systemd

```text /etc/systemd/system/shop.service
[Unit]
Description=Shop
After=network-online.target

[Service]
User=shop
ExecStart=/opt/shop/bin/server
Restart=on-failure
EnvironmentFile=/etc/shop/env
MemoryMax=1G
NoNewPrivileges=true
ProtectSystem=strict

[Install]
WantedBy=multi-user.target
```

`systemctl enable --now shop` starts it now and after every reboot. If it crashes, it comes back by itself.

## Permissions

`-rw-r-----  1 shop www  config` means: the owner may read and write, the group may read, others nothing. In numbers: `640`. `chmod 777` is never the solution. Find out who needs access.

## Making it safe

1. Log in only with keys, not with passwords, and never as `root`.
2. Firewall: only the ports you need.
3. Security updates automatically (`unattended-upgrades`).
4. Every service under its own user with few rights.
5. Logs go to another machine as well. An attacker wipes the local ones.

## Three classics

- **Disk full.** `du -xh / | sort -h | tail`. Usually logs. If you delete a file that is still open, no space is freed until the program restarts: `lsof +L1` shows such files.
- **"Too many open files".** Each connection is a file descriptor. Raise `LimitNOFILE`, and look for a leak.
- **Service won't start.** `systemctl status`, then `journalctl -xeu`. The reason is nearly always in the last ten lines.

## Cattle, not pets

A server that somebody has lovingly set up by hand can't be replaced. Describe it [as code](#infrastructure-as-code), build an image, and replace instead of repairing.

!!! `uptime`, `free`, `df`, `ss`, `journalctl`: load, memory, disk, network, log. Services through systemd, with few rights.

?? You deleted a 20 GB log file, but `df` shows no more space. Why?
- `df` is wrong
+ A process still has the file open, so the space remains used
- The file is in the trash
>> The name is gone, but the content lives until the last program closes it. Restart the service or make it reopen its logs.

@src Linux Journey | https://linuxjourney.com/
@src Brendan Gregg: Linux performance analysis in 60 seconds | https://www.brendangregg.com/Articles/Netflix_Linux_Perf_Analysis_60s.pdf
@src systemd.service manual | https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html

=== containers | Containers | 1 | containers-inside, linux-servers

"It works on my machine" was the most expensive sentence in software. A container packs your program with everything it needs. Then it runs the same everywhere.

## Image and container

- **Image:** a finished, unchangeable package: files plus "start this".
- **Container:** a running copy of it. You can start ten.
- **Registry:** where images lie (Docker Hub, GHCR, ECR).

How isolation works, with namespaces and cgroups, is in [Inside containers](#containers-inside).

## A good Dockerfile

```dockerfile Two stages: build, then only what's needed
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "dist/server.js"]
```

@diagram image-layers | Layers, and which are built again

- **Order:** what changes rarely goes at the top. Each line is a layer. If only your code changes, `npm ci` is taken from the cache.
- **Several stages:** compilers and tests stay out of the final image.
- **Not as root:** `USER node`.
- **`CMD` as a list,** so that the program is process 1 and receives the stop signal. With the text form, a shell sits in between and swallows it.
- `.dockerignore` with `node_modules`, `.git`, `.env`.
- **Never secrets** in the image. Even if a later layer deletes them, they are in the earlier one.
- Fix the version, best by digest (`@sha256:…`). `latest` is something else tomorrow.

## Several together

```yaml compose.yaml for development
services:
  web:
    build: .
    ports: ["8080:8080"]
    environment: { DATABASE_URL: postgres://app:dev@db/app }
    depends_on: { db: { condition: service_healthy } }
  db:
    image: postgres:18
    environment: { POSTGRES_USER: app, POSTGRES_PASSWORD: dev }
    volumes: [data:/var/lib/postgresql]
    healthcheck: { test: ["CMD", "pg_isready", "-U", "app"], interval: 2s }
volumes: { data: {} }
```

`docker compose up`, and a new colleague has everything in two minutes. Containers find each other by name (`db`).

## Behaving well

- **Data** doesn't belong in the container. When it's deleted, they're gone. Volumes or a real database.
- **Logs** to standard output, not to files.
- **Settings** through environment variables: the same image for test and production.
- **Stopping:** at SIGTERM, accept nothing new, finish what's running, then exit. After some seconds, SIGKILL follows.

```py run Stop politely
import os, signal, threading, time
stopping = threading.Event()
signal.signal(signal.SIGTERM, lambda *_: stopping.set())
threading.Timer(0.03, lambda: os.kill(os.getpid(), signal.SIGTERM)).start()      # what the platform does
done = 0
while not stopping.is_set(): time.sleep(0.01); done += 1                          # one request after another
print("signal received, last request finished, connections closed")
```

## Small images

Smaller images start faster and have fewer holes. `slim` variants or *distroless* contain almost nothing but your program. Scan them with Trivy or Grype, and build them again regularly, because the base gets security updates too.

!!! An image is a package, a container a running copy. Rarely changed layers first, no root, no secrets, and react to SIGTERM.

?? Why is `package.json` copied before the rest of the code?
- npm needs it
+ So that installing is taken from the cache as long as the dependencies don't change
- It is smaller
>> When a layer changes, everything after it is built again. Your code changes daily, the dependencies seldom.

@src Docker docs: Building best practices | https://docs.docker.com/build/building/best-practices/
@src Compose file reference | https://docs.docker.com/reference/compose-file/

=== kubernetes | Kubernetes | 2 | containers

You have 40 containers on 12 machines. One machine dies at night. Who starts its containers elsewhere, and who tells the others? Kubernetes does.

## The idea: desired state

You don't say "start a container". You say "there should be **three**". Controllers compare what should be with what is, forever, and make up the difference.

```py run A controller in ten lines
def reconcile(desired, running):
    if len(running) < desired: return running + [f"pod-{i}" for i in range(max([int(p[4:]) for p in running], default=0) + 1, max([int(p[4:]) for p in running], default=0) + 1 + desired - len(running))]
    return running[:desired]
running = []
for event, desired in [("start", 3), ("nothing changed", 3), ("pod-2 dies", 3), ("scale down", 1)]:
    if "dies" in event: running.remove("pod-2")
    running = reconcile(desired, running); print(f"{event:16} {running}")
```

This loop is the heart of everything in Kubernetes.

## The building blocks

@diagram k8s-parts | From the ingress to the container

| | What it is |
|---|---|
| **Pod** | one or more containers that belong together; mortal |
| **Deployment** | "three of these, and change them one by one" |
| **Service** | a fixed name and address for changing pods |
| **Ingress / Gateway** | the way in from outside, by host and path |
| **ConfigMap, Secret** | settings |
| **StatefulSet** | pods with a fixed name and their own disk, for databases |
| **Job, CronJob** | runs to the end, or by the clock |
| **Namespace** | rooms for teams |

```yaml A web service
apiVersion: apps/v1
kind: Deployment
metadata: { name: shop }
spec:
  replicas: 3
  selector: { matchLabels: { app: shop } }
  template:
    metadata: { labels: { app: shop } }
    spec:
      containers:
        - name: web
          image: registry.example.com/shop:1.8.2
          ports: [{ containerPort: 8080 }]
          resources: { requests: { cpu: 200m, memory: 256Mi }, limits: { memory: 256Mi } }
          readinessProbe: { httpGet: { path: /ready, port: 8080 } }
          livenessProbe: { httpGet: { path: /alive, port: 8080 }, periodSeconds: 10 }
---
apiVersion: v1
kind: Service
metadata: { name: shop }
spec: { selector: { app: shop }, ports: [{ port: 80, targetPort: 8080 }] }
```

## Two checks, two meanings

- **Readiness:** may I get requests? If not, it's taken out of the service, but goes on living.
- **Liveness:** am I hopelessly stuck? If so, it's *restarted*.

A liveness check that also tests the database is a classic mistake. If the database is slow, *all* pods restart together, and a small problem becomes an outage.

## Requests and limits

- **Request:** what is reserved. By this, the scheduler decides where there's room.
- **Limit:** the upper bound. Too much memory: killed (`OOMKilled`). Too much processor: slowed down.

Set memory request = limit. For the processor, many leave out the limit, so that free capacity can be used.

## When something hangs

```sh
kubectl get pods                       # Pending? CrashLoopBackOff? ImagePullBackOff?
kubectl describe pod shop-7d9f         # the events at the bottom say why
kubectl logs shop-7d9f --previous      # what did it say before it died?
kubectl get events --sort-by=.lastTimestamp
```

- `Pending`: no node has room for the request.
- `ImagePullBackOff`: wrong name or no permission.
- `CrashLoopBackOff`: the program ends again and again. Read its log.

## Do you need it?

Kubernetes solves problems of *many* services and teams. It brings its own: updates several times a year, network, permissions, hundreds of settings. For a few services, a managed [container service](#cloud-compute) is far less work.

!!! You describe what should be, and controllers make it so. Pods are mortal, services give them a fixed name, readiness decides on traffic.

?? The database is briefly slow, and all your pods restart at once. What is the likely cause?
- Too few pods
+ The liveness check also tests the database
- The service has the wrong name
>> Liveness should only ask whether *this process* is stuck. A dependency belongs in readiness at most.

@src Kubernetes documentation: Concepts | https://kubernetes.io/docs/concepts/
@src Kubernetes the hard way | https://github.com/kelseyhightower/kubernetes-the-hard-way
@src Google: Large-scale cluster management with Borg | https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/

=== kubernetes-deeper | Kubernetes, one level deeper | 3 | kubernetes

What happens between `kubectl apply` and a running container? If you know the way, you'll find any fault along it.

## The way of a deployment

@diagram k8s-control | Who does what

1. **API server:** checks who you are and whether you may, validates, and stores in **etcd**. The only one that speaks to etcd.
2. **Controller manager:** the deployment controller sees a new deployment and creates a ReplicaSet, which creates pods. So far only entries.
3. **Scheduler:** finds a node for each pod: first filter (room? right labels?), then rate.
4. **Kubelet** on the node sees "this pod is mine", fetches the image and starts it through containerd.
5. **kube-proxy** or eBPF programs (Cilium) set up the way from the service to the pods.

Nobody gives orders to anybody. All *watch* the API server and do their part. That's why it carries on after a failure of any part.

**etcd** uses [Raft](#raft) and needs a majority: three or five. If it's gone, everything running goes on, but nothing can be changed.

## Networks

Every pod has its own address, and any pod can reach any other. That's convenient and open. **Network policies** restrict it: begin with "deny everything", then allow single paths.

DNS: `shop.team-a.svc.cluster.local`, or simply `shop` in the same namespace.

## Growing

| | Scales | By |
|---|---|---|
| **HPA** | number of pods | processor, memory, own numbers |
| **VPA** | size of a pod | actual use |
| **KEDA** | even to zero | length of a queue |
| **Cluster autoscaler, Karpenter** | nodes | pods without room |

## Rolling out without a gap

During an update, new pods start and old ones end. For no request to be lost:

1. **Readiness** must be true only when the program can really work.
2. When a pod ends, two things happen *at the same time*: it receives SIGTERM, and it's removed from the service. For a moment, requests still arrive. A short `preStop` pause of some seconds bridges this.
3. **PodDisruptionBudget:** "at least two must always run", even while nodes are being updated.
4. **Topology spread:** not all on the same node or zone.

## Extending it

**Custom resources** add your own kinds, such as `kind: PostgresCluster`. An **operator** is a controller for them that knows how to do a failover and a backup. CloudNativePG, cert-manager and Argo CD work this way.

Writing one yourself is worth it if you run *many* of the same thing.

## Safety

- Containers without root, a read-only file system, all capabilities dropped (Pod Security: *restricted*).
- RBAC: nobody has `cluster-admin` for everyday work.
- `Secret` is only Base64. Turn on encryption in etcd, or take secrets from outside with the External Secrets Operator.
- Allow only signed images (Kyverno, Gatekeeper).

## Packages

**Helm** fills templates with values, **Kustomize** puts changes on top of a base. Helm for software that others install, Kustomize for your own environments. And always through [GitOps](#gitops-and-platforms), not by hand.

!!! Everybody watches the API server, and etcd stores the truth. For updates without a gap: readiness, a pause before the end, disruption budgets.

?? etcd has lost its majority. What happens to your running website?
- It stops at once
+ It goes on running, but nothing can be changed or replaced
- It starts elsewhere
>> Nodes and pods work without the control plane. But if a pod dies now, nobody will start another.

@src Kubernetes documentation: Cluster architecture | https://kubernetes.io/docs/concepts/architecture/
@src Kubernetes documentation: Operator pattern | https://kubernetes.io/docs/concepts/extend-kubernetes/operator/
@src Learnk8s: Graceful shutdown | https://learnkube.com/graceful-shutdown

=== ci-cd | CI/CD pipelines | 2 | git-together, testing, containers

**Continuous integration:** every change is built and tested with everybody else's, several times a day. **Continuous delivery:** what is green can go out at any time. Together, they turn a release from an event into a non-event.

## A pipeline

@diagram pipeline | From commit to production

```yaml .github/workflows/ci.yml
name: CI
on: { pull_request: {}, push: { branches: [main] } }
permissions: { contents: read }
concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    services:
      postgres:
        image: postgres:18
        env: { POSTGRES_PASSWORD: test }
        ports: ["5432:5432"]
        options: --health-cmd pg_isready --health-interval 2s
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run lint && npm run typecheck
      - run: npm test
```

In real projects, pin the actions to a full commit hash ([supply chain](#supply-chain)).

## Fast

If it takes more than ten minutes, people do something else in between and lose the thread.

- The cheap things first: format, types, then unit tests.
- Cache dependencies.
- Run tests in parallel.
- Only what is affected, in a [monorepo](#build-systems).

```py run Where does the time go?
steps = {"install": (60, []), "lint": (20, ["install"]), "types": (40, ["install"]), "unit": (90, ["install"]), "e2e": (240, ["install"]), "image": (80, ["lint", "types", "unit"])}
end = {}
def finish(s): 
    if s not in end: end[s] = steps[s][0] + max((finish(d) for d in steps[s][1]), default=0)
    return end[s]
print("one after another:", sum(t for t, _ in steps.values()), "s")
print("in parallel:      ", max(map(finish, steps)), "s")
```

The longest chain decides ([critical path](#graph-algorithms)). Here it's worth looking only at the end-to-end tests: divide them over four machines.

## Build once

The same **image** goes through test, staging and production. If you build again for each environment, you test one thing and ship another. What differs is only the settings.

## Trunk-based

Everybody merges small changes to `main` every day. Unfinished work hides behind a [flag](#deployment-strategies). Branches that live for weeks lead to large, painful merges. The DORA research finds this habit in teams that deliver well.

## Rules

- `main` is always green. If it's red, repairing it comes before everything else, or revert.
- What isn't in the pipeline isn't checked.
- Protect the way to production: whoever can change the pipeline can change production.
- The same commands must run on your own computer.

!!! Every change is built and tested automatically, in under ten minutes. One image for all environments, and small changes to `main` every day.

?? Why should the image be built only once?
- To save electricity
+ So that exactly what was tested goes to production
- Registries are expensive
>> A second build could pull in another version of a library. Then you'd have tested something else.

@src Google Cloud: DevOps tech, continuous integration | https://dora.dev/capabilities/continuous-integration/
@src GitHub Actions documentation | https://docs.github.com/en/actions
@src Trunk Based Development | https://trunkbaseddevelopment.com/

=== infrastructure-as-code | Infrastructure as code | 2 | what-is-cloud, git-basics

Whoever clicks a system together in a console can't build it a second time, can't review it and can't undo it. So you write down what should exist, and a tool creates it.

## Declare

```hcl OpenTofu or Terraform
resource "aws_s3_bucket" "uploads" {
  bucket = "shop-uploads-${var.environment}"
  tags   = { team = "shop", environment = var.environment }
}
resource "aws_s3_bucket_versioning" "uploads" {
  bucket = aws_s3_bucket.uploads.id
  versioning_configuration { status = "Enabled" }
}
```

You don't say *how*. The tool compares three things: your code, its memory (**state**), and reality.

@diagram terraform | Plan, then apply

```py run What "plan" does
def plan(want, have):
    out = [("+ create", k) for k in want if k not in have] + [("- destroy", k) for k in have if k not in want]
    return out + [("~ change", k) for k in want if k in have and want[k] != have[k]]
have = {"bucket": {"versioning": False}, "queue": {"wait": 30}, "old-server": {}}
want = {"bucket": {"versioning": True}, "queue": {"wait": 30}, "cache": {"size": "small"}}
for action, name in plan(want, have): print(action, name)
```

**Read the plan.** Especially lines with `destroy` and `must be replaced`. A harmless-looking change of a name can mean "delete the database and create a new one".

## State

The state file links names in code to real things. It belongs in shared storage with a **lock**, so that two people don't change at once. It contains secrets, so protect it. Never edit it by hand.

## Drift

Someone "just quickly" changed something in the console. Now code and reality differ, and the next `apply` turns it back. So: write access in the console only for emergencies, and a nightly `plan` that reports differences.

## Structure

- **Modules** for what repeats: "a service with database, queue and alarms".
- **Separate states** for network, data and applications. Then a mistake with one application can't touch the network.
- The same code for test and production, with other values.
- `prevent_destroy` for databases.
- Changes through pull requests, with the plan as a comment.

## Tools

| | Language | |
|---|---|---|
| **Terraform, OpenTofu** | HCL | all providers; OpenTofu is the open fork |
| **Pulumi, AWS CDK** | TypeScript, Python… | loops and tests as usual |
| **CloudFormation, Bicep** | YAML, own | one provider |
| **Ansible** | YAML | sets up what's *inside* machines |
| **Crossplane** | Kubernetes resources | controller instead of `apply` |

Check automatically for open buckets and rights that are too wide: Checkov or Trivy.

!!! Write down what should exist, read the plan before you apply it, protect the state, and don't change anything by hand.

?? The plan says "database must be replaced" because you renamed it. What do you do?
- Apply it, it'll be fine
+ Stop: "replace" means delete and create anew, so find a way without it
- Edit the state file by hand
>> Data would be lost. For a mere renaming in code, there's a `moved` block that tells the tool it is the same thing.

@src OpenTofu documentation | https://opentofu.org/docs/
@src Terraform: Recommended practices | https://developer.hashicorp.com/terraform/cloud-docs/recommended-practices

=== deployment-strategies | Deploying without fear | 2 | ci-cd

Most outages come from changes. You can't avoid changing things. But you can make sure that a mistake affects few people for a short time.

## Four ways

@diagram deployments | Old and new, side by side

| | How | Back | Cost |
|---|---|---|---|
| **Recreate** | stop the old, start the new | slow, with an interruption | none |
| **Rolling** | replace one after another | minutes | small |
| **Blue-green** | the new one completely beside it, then switch | seconds | double, for a while |
| **Canary** | 1%, 10%, 50%, 100%, measuring each time | seconds | small, needs good measurements |

## Canary: let numbers decide

```py run Is the new version worse, or is it chance?
from math import sqrt
def worse(old_err, old_n, new_err, new_n, limit=3):
    p = (old_err + new_err) / (old_n + new_n)
    z = (new_err / new_n - old_err / old_n) / sqrt(p * (1 - p) * (1 / old_n + 1 / new_n))
    return f"{old_err / old_n:.2%} → {new_err / new_n:.2%}, z = {z:4.1f}: {'STOP' if z > limit else 'continue'}"
print(worse(100, 100_000, 2, 1_000))
print(worse(100, 100_000, 12, 1_000))
```

Two errors in a thousand can be chance. Twelve can't. Compare with *old pods of the same age*, not with last week. And look beyond errors: response times, and business numbers such as orders per minute.

## Deploying isn't releasing

A **feature flag** separates the two. The code is in production, but switched off. Then you turn it on for your team, 5%, everybody. If something is wrong, you switch it off within a second, without a deployment.

```py run The same users always get the same answer
import hashlib
def enabled(flag, user, percent): return int(hashlib.sha256(f"{flag}:{user}".encode()).hexdigest(), 16) % 100 < percent
users = range(10_000)
at5, at20 = ({u for u in users if enabled("new-checkout", u, p)} for p in (5, 20))
print(len(at5), len(at20), "everyone at 5% is still in at 20%:", at5 <= at20)
```

**Remove flags** when they've done their job. Old flags double the paths through your code. In 2012, the trading firm Knight Capital reused an old flag, and one server still had the old code. The company lost more than 460 million dollars in 45 minutes.

## Old and new at the same time

In each of these methods but the first, both versions run side by side for a while. So:

- the database must fit both: [expand and contract](#database-access),
- messages in queues must be understood by both,
- pages already open in browsers still ask the old API.

The test: *can I go back at any time?* If the new version has written data that the old can't read, no.

## Small and often

One change a day: if something breaks, you know what it was. A hundred changes a quarter: good luck. And don't deploy when nobody will look for the next hour.

!!! Expose few people first, measure, then continue. Deploying and releasing are separate. Always keep the way back open.

?? A deployment made things worse. What do you do first?
- Look for the cause
+ Go back to the last version, then look for the cause
- Quickly write a fix
>> First help the users. The way back is known and quick, and a fix written in haste isn't.

@src Google SRE workbook: Canarying releases | https://sre.google/workbook/canarying-releases/
@src Martin Fowler: Feature toggles | https://martinfowler.com/articles/feature-toggles.html
@src SEC: Knight Capital, administrative proceeding | https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf

=== observability | Logs, metrics and traces | 2 | linux-servers, validation-and-errors

"The site is slow." For whom? Since when? Which part? A system is **observable** if you can answer such questions without shipping new code.

## Three signals

| | Answers | Cost |
|---|---|---|
| **Metrics** | how much, how often, how fast? | low, constant |
| **Traces** | where in the chain was the time lost? | medium, take samples |
| **Logs** | what exactly happened with this one? | grows with traffic |

The typical path: a *metric* raises the alarm, a *trace* shows the place, a *log* explains it. All three carry the same **trace id**.

## What to measure

For services, **RED**: *rate* (requests per second), *errors*, *duration*.
For resources, **USE**: *utilisation*, *saturation* (what is waiting?), *errors*.
Google's four golden signals are nearly the same: latency, traffic, errors, saturation.

## Never the average

```py run What the average hides
import random
rng = random.Random(2)
ms = sorted([rng.gauss(80, 10) for _ in range(970)] + [rng.uniform(2000, 4000) for _ in range(30)])
q = lambda p: ms[int(len(ms) * p)]
print(f"average {sum(ms) / len(ms):.0f} ms | p50 {q(.5):.0f} | p95 {q(.95):.0f} | p99 {q(.99):.0f}")
print(f"a page with 40 such calls hits a slow one in {1 - 0.97 ** 40:.0%} of cases")
```

Use **percentiles**: p99 = "99% were faster". And you can't average percentiles of several servers. Therefore, histograms are stored, which can be added up.

@chart percentiles | Average and percentiles

## Traces

@diagram trace | One request through four services

Each step is a **span** with start, duration and parent. At a glance, you see 40 database queries in a row, or that somebody waits for a slow partner.

The trace id travels in the header `traceparent`. **OpenTelemetry** is the open standard for all three signals: instrument once, and send it to Grafana, Datadog, Honeycomb or others.

## Cardinality

Each combination of labels is its own time series. `method × status × route` is a few hundred. Add `user_id`, and it's millions, and your metrics system falls over. Things with many values belong in traces and logs.

## Alarms that nobody hates

- Alert on what **users feel** (errors, slowness), not on "processor at 90%".
- Every alarm at night requires action *now*. Otherwise it's a ticket for tomorrow.
- Every alarm links to a **runbook**: what does it mean, what do I check, what can I do?
- If the same one comes three times without consequences, delete it. People who get too many alarms overlook the real one.

And ask from outside too: a small check from another place, "can one buy something?", notices what your own systems don't.

!!! Metrics raise the alarm, traces show where, logs explain. Percentiles rather than averages, and alarms only for what users feel.

?? p50 is 80 ms, p99 is 3 seconds. What do you say?
- All is well, the average is low
+ One request in a hundred is very slow, and as pages make many requests, many visitors feel it
- The measurement is wrong
>> With 40 requests per page, about a third of pages hit at least one from the slowest hundredth.

@src Google SRE book: Monitoring distributed systems | https://sre.google/sre-book/monitoring-distributed-systems/
@src OpenTelemetry: Concepts | https://opentelemetry.io/docs/concepts/
@src Prometheus: Histograms and summaries | https://prometheus.io/docs/practices/histograms/
@src Brendan Gregg: The USE method | https://www.brendangregg.com/usemethod.html

=== slos | Service levels and error budgets | 2 | observability

100% is the wrong target. Nobody notices the difference between 99.99% and 100% because their phone loses the network more often than that. But the last hundredth would cost you all new features.

## Three letters

- **SLI,** indicator: what we measure. *Share of requests that succeed in under 300 ms.*
- **SLO,** objective: what we want. *99.9% over 28 days.*
- **SLA,** agreement: a contract with consequences. Always weaker than the SLO.

Measure as close to the user as possible, and measure what matters: "can order", not "server is running".

## The error budget

If 99.9% is good enough, 0.1% may fail. That is a **budget** you can spend: on risk, experiments, speed.

```py run How much may go wrong?
requests = 30_000_000
for slo in (0.99, 0.999, 0.9999):
    print(f"{slo:.2%}: {requests * (1 - slo):>9,.0f} failed requests, or {28 * 24 * 60 * (1 - slo):>6.1f} minutes in 28 days")
```

@diagram error-budget | Full budget, empty budget

- Budget left: deliver quickly, try things.
- Budget used up: stability first, risky changes wait.

It ends the eternal argument between "faster!" and "more stable!", because both sides look at the same number.

## Alert by burn rate

"Error rate over 1%" either wakes you for nothing or too late. Better: *how quickly is the budget burning?*

```py run Burn rate
slo, window = 0.999, 28 * 24
def burn(error_rate): return error_rate / (1 - slo)
for e in (0.0005, 0.002, 0.0144, 0.10):
    b = burn(e); print(f"errors {e:6.2%}: burn rate {b:5.1f}, budget gone in {window / b:6.1f} hours", "→ wake someone" if b >= 14 else "→ ticket" if b > 1 else "")
```

A rate of 1 uses exactly the whole budget by the end of the period. Google recommends waking somebody from about 14.4: then 2% of a monthly budget is gone within one hour.

## Toil

**Toil** is work by hand that repeats, could be automated and leaves nothing behind: restarting servers, creating accounts. Google's SRE teams limit it to half their time. The rest goes into making it disappear.

## Starting

1. Choose **one** important journey, such as the order.
2. Measure four weeks: how good are we today?
3. Set the target slightly below, not at a wish.
4. Agree *beforehand* what happens when the budget is used up. Without this agreement, it's only a number on a dashboard.

!!! Measure what users feel, set a target below 100%, and use the rest as a budget for speed and risk.

?? The error budget for this month is used up. What does that mean?
- Someone will be fired
+ Reliability now goes before new features until the budget recovers
- The target must be lowered
>> It is an agreement and not a punishment. If the target is wrong again and again, talk about it, but not in the middle of a bad month.

@src Google SRE book: Service level objectives | https://sre.google/sre-book/service-level-objectives/
@src Google SRE workbook: Alerting on SLOs | https://sre.google/workbook/alerting-on-slos/

=== incidents | When it breaks | 2 | observability

It will break. Good teams are recognised not by never having outages but by how calmly they deal with them and how much they learn.

## The first minutes

1. **Is it real, and how bad?** Who's affected, how many, since when?
2. **Say so.** Open a channel, declare an incident. Rather one too many.
3. **Stop the damage before you look for the cause.** Roll back, switch off the flag, redirect traffic, add capacity.
4. **Then** understand.

The most useful question of all: **what has changed?** Deployment, setting, certificate, traffic, provider.

@diagram incident | From alarm to learning

## Roles

- **Incident commander:** keeps an overview, decides, *doesn't* repair.
- **Working group:** investigates and changes, one thing at a time, and says aloud what they do.
- **Communication:** informs customers and colleagues every 30 minutes, even if nothing is new.

In a small team, one person has several roles. But say who the commander is.

## Telling customers

```text Good
14:10  Payments are failing for some customers since 13:55. Orders are saved.
       We've found the cause and are undoing a change. Next update at 14:40.
```

What's affected, what isn't, what are we doing, when will you hear more. No "some users may experience", if it's half of them.

## Afterwards: blameless

A **postmortem** within a few days: timeline, impact, what helped, what hindered, measures with an owner and a date.

*Blameless* doesn't mean "no consequences". It means: everybody acted sensibly with what they knew. If a person was able to delete the database with one wrong command, the question isn't "why did you type that?" but "**why was it possible, and why did it look right?**" Whoever is blamed says nothing next time, and the company learns nothing.

There's hardly ever one root cause. Usually several things came together. Ask for each: how would we have noticed sooner, how would it have hurt less?

## On call

- One week at a time, at least six to eight people in the rotation.
- More than two disturbances a night on average: something needs repairing, not enduring.
- Time off afterwards, and pay.
- New people come along first.
- **Runbooks** for the known things. After the third time, automate it.

## Learning from others

Many companies publish their reports: Cloudflare, GitHub, GitLab, AWS. Reading one a week teaches more about real systems than most books.

!!! Stop the damage first, then understand. One person coordinates, inform regularly, and afterwards ask why it was possible, not who it was.

?? Errors have been rising since 14:02. There was a deployment at 14:00. What do you do?
- Read the changes line by line
+ Roll back at once, and then investigate
- Wait to see if it passes
>> The coincidence is strong enough, and going back is cheap. If it doesn't help, you've ruled something out in two minutes.

@src Google SRE book: Postmortem culture | https://sre.google/sre-book/postmortem-culture/
@src PagerDuty: Incident response documentation | https://response.pagerduty.com/
@src A list of public postmortems | https://github.com/danluu/post-mortems
@src Cloudflare: Outage on November 18, 2025 | https://blog.cloudflare.com/18-november-2025-outage/

=== gitops-and-platforms | GitOps and platforms | 3 | infrastructure-as-code, kubernetes

With five teams, everybody can take care of everything. With fifty, each team would build its own pipeline, its own monitoring, its own mistakes. Then you need common paths.

## GitOps

The desired state of all environments lies in **Git**. A program in the cluster (**Argo CD**, **Flux**) compares and adjusts.

@diagram gitops | Git says what should be

- **What's running?** Look in Git.
- **Who changed it?** `git log`.
- **Back?** `git revert`.
- **Somebody changed something by hand?** It's turned back.
- The pipeline needs *no access* to the cluster. The cluster fetches. One dangerous key less.

Secrets don't belong in Git in plain text. Either encrypted (SOPS) or only a reference to the secret manager.

## Platform engineering

"You build it, you run it" is right, but if it means that each team has to learn Kubernetes, Terraform, Prometheus and IAM, nobody writes software any more. A **platform team** builds the paved road:

```text
$ platform new service checkout --kind web --database postgres
✓ repository with pipeline      ✓ database with backups
✓ deployment with canary        ✓ dashboards and alarms
✓ address and certificate       ✓ entry in the catalogue
```

A **golden path** is an offer, not a duty: well built, documented, maintained. Whoever leaves it may do so, but then takes care of it themselves.

## A platform is a product

- The teams are **customers**. Ask them, watch them, measure whether they use it voluntarily.
- Start with the largest pain, not with a portal.
- Start *thin*: a good template and a page of documentation already are a platform.
- Measure: how long until a new service is live? Until a new colleague's first commit is in production?

**Backstage** is a well-known open portal: a catalogue of who owns what. The question "who's responsible for this service?" alone justifies a list.

## Team topologies

Four kinds of teams, after Skelton and Pais:

- **Stream-aligned:** along the product. Most of them.
- **Platform:** takes load off the others.
- **Enabling:** teaches for some weeks, then moves on.
- **Complicated subsystem:** for something that needs special knowledge, such as a video codec.

**Conway's law:** systems resemble the communication of the organisations that build them. Three teams build a compiler in three passes. So shape the teams in the way the architecture should be.

!!! The desired state is in Git, and the cluster fetches it. A platform is a product with voluntary customers and one good, paved road.

?? Someone changes the number of replicas by hand in a cluster with GitOps. What happens?
- It stays that way
+ It's turned back to the state in Git
- The cluster stops
>> Git is the truth. Whoever wants something else changes it there, with a review.

@src OpenGitOps: Principles | https://opengitops.dev/
@src Team Topologies: Key concepts | https://teamtopologies.com/key-concepts
@src CNCF: Platforms white paper | https://tag-app-delivery.cncf.io/whitepapers/platforms/

=== chaos-engineering | Testing for failure | 3 | slos, high-availability

You have built in retries, a standby and a fallback. Do they work? You'll find out either on a Tuesday at eleven, with coffee and colleagues, or on a Sunday at three.

## An experiment, not mischief

1. **Steady state:** which number shows that all is well? *Orders per minute.*
2. **Hypothesis:** "if a cache node fails, orders stay the same".
3. **Smallest attempt:** one node, in test, then 1% in production.
4. **Stop condition** and an off switch, tested beforehand.
5. Compare. If you were wrong, you've found a hole cheaply.

@diagram chaos | Guess, break, compare

If you already *know* that it'll break, repair it first. That isn't an experiment.

## What to try

| Fault | What it often reveals |
|---|---|
| End a process | long start, lost jobs |
| **Slow** dependency (+3 s) | missing timeouts, full thread pools |
| Dependency answers 500 | no fallback, retry storms |
| Zone gone | everything lay in one after all |
| Disk full | logs stop everything |
| Clock off by minutes | tokens invalid, certificates |
| DNS doesn't answer | everything is affected |

**Slow is worse than dead.** A dead service refuses at once. A slow one holds on to connections until everybody is stuck. So start with that.

```py run Why a timeout saves the rest
def capacity(threads, slow_share, slow_s, fast_s=0.05): return threads / (slow_share * slow_s + (1 - slow_share) * fast_s)
print(f"healthy:                    {capacity(50, 0, 0):>5.0f} requests/s")
print(f"10% hang for 30 s:          {capacity(50, 0.1, 30):>5.0f} requests/s")
print(f"10% hang, timeout after 1 s:{capacity(50, 0.1, 1):>5.0f} requests/s")
```

One part in ten being slow takes away 98% of your capacity. With a timeout of one second, the system handles about twenty times as much again. Not healthy, but alive.

## Load tests

The other half: what happens with *more*?

- **Load:** the expected peak. Do the targets hold?
- **Stress:** beyond it, until something breaks. *What* breaks first, and does it recover by itself afterwards?
- **Soak:** hours at normal load. Finds leaks.
- **Spike:** ten times as much within a minute.

Tools: k6, Gatling, Locust. Use realistic data: if all test users look at the same product, you only test the cache. And send at a *fixed rate*. A tool that waits for each answer before sending the next goes easy on a slow system without your noticing (**coordinated omission**).

## Tabletop exercise

It costs nothing: an hour, all at one table. "It's Friday, 17:00. The database answers with *read-only*. What do you do?" Within ten minutes you'll find that nobody knows who has the access.

!!! State a hypothesis, break something small, compare. Slow is worse than dead. And first practise at a table.

?? Which fault should you simulate first?
- An earthquake
+ A dependency that becomes slow
- Two regions failing at once
>> It happens most often, hurts most, and quickly shows missing timeouts.

@src Principles of chaos engineering | https://principlesofchaos.org/
@src Gil Tene: How not to measure latency | https://www.youtube.com/watch?v=lJ8ydIuPFeU
@src Grafana k6 documentation | https://grafana.com/docs/k6/latest/testing-guides/test-types/
