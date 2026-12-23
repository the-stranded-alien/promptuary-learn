%% Security | Backend | teal | How attackers think, the holes they use, and the habits that close them. For defenders.

=== threat-modeling | Thinking like an attacker | 2 | what-is-a-backend

Security isn't a feature you add at the end. It begins with four questions that a team can answer in an hour at a whiteboard.

## Four questions

1. **What are we building?** Draw the parts and what flows between them.
2. **What can go wrong?**
3. **What do we do about it?**
4. **Did we do a good job?**

## Trust boundaries

Mark every place where data passes from less trusted to more trusted: browser to server, partner to API, user's text to database. Nearly every hole lies on such a line.

@diagram trust-boundaries | Where must something be checked?

## STRIDE: a list for question 2

| | Threat | Example | Counter |
|---|---|---|---|
| **S** | Spoofing | someone pretends to be Ada | authentication |
| **T** | Tampering | changes the price in the request | signatures, checks on the server |
| **R** | Repudiation | "I never ordered that" | audit log |
| **I** | Information disclosure | reads others' invoices | authorisation, encryption |
| **D** | Denial of service | 10 GB in a form | limits |
| **E** | Elevation of privilege | customer becomes admin | least privilege |

Go along each arrow in your drawing and ask all six.

## What matters most?

Risk = how likely × how bad. A list of 80 threats without an order helps nobody. Take the top five and decide for each: **reduce** it, **avoid** it (don't store what you don't need), **pass it on** (let a provider handle cards), or **accept** it, in writing.

## Principles that hold

- **Defence in depth:** several layers. If one fails, the next one holds.
- **Least privilege:** the report service may read, not delete.
- **Secure by default:** forgetting something should lead to a closed door.
- **Keep it simple:** what nobody understands, nobody can protect.
- **No security by secrecy:** assume the attacker has your source code. Only keys are secret.
- **Assume it will happen:** can you notice it, limit it, recover?

## Attackers are people with budgets

Most aren't after *you*. They scan the whole internet for known holes, leaked passwords and open databases. If you do the basics well, that is updates, second factors, backups and no public databases, you are out of reach of the great majority.

And the easiest way in is often a person: a convincing mail, a call to support. Processes must hold even when somebody is friendly and in a hurry.

!!! Draw it, mark the trust boundaries, ask STRIDE at each arrow, and treat the five worst things.

?? A form sends the price of the product along with the order. What is the threat?
+ Tampering: the customer changes the price
- Denial of service
- None, the page shows the right price
>> The browser belongs to the user. The server must look up the price itself.

@src OWASP: Threat modeling | https://owasp.org/www-community/Threat_Modeling
@src Threat Modeling Manifesto | https://www.threatmodelingmanifesto.org/
@src OWASP Top 10 | https://owasp.org/www-project-top-ten/

=== common-attacks | The holes attackers use | 2 | threat-modeling, database-access

The same dozen mistakes are behind most break-ins. The OWASP Top 10 lists them. If you recognise the pattern, you will see it in code reviews.

## One pattern, many names: injection

Data is treated as commands. It is always the same mistake in another language:

| | Where data becomes code | Defence |
|---|---|---|
| SQL injection | query | parameters |
| XSS | HTML | escape, CSP |
| Command injection | shell | no shell, list of arguments |
| Path traversal | file path | check the resolved path |
| Prompt injection | instructions for an AI model | limit what the model may do |

```py run Two of them, closed
import subprocess, sys
from pathlib import Path

name = "photo.png; echo HACKED"
# subprocess.run(f"ls {name}", shell=True)  ← would run the second command as well
out = subprocess.run([sys.executable, "-c", "import sys; print('one argument:', sys.argv[1])", name], capture_output=True, text=True)
print(out.stdout.strip())

BASE = Path("/srv/uploads")
def safe(user_path):
    p = (BASE / user_path).resolve()
    return str(p) if p.is_relative_to(BASE) else "refused"
print(safe("cats/1.png"), "|", safe("../../etc/passwd"))
```

## Broken access control

Number one in the OWASP list. Changed ids, forgotten checks, admin pages that are only hidden. See [authorisation](#authorization).

## SSRF: your server as a messenger

You offer "import a picture from an address". The attacker enters `http://169.254.169.254/latest/meta-data/`. In the cloud, that is an internal address with credentials, and *your server* may read it. In 2019, an attack on the bank Capital One, with data about 100 million people, used this way.

Defence: allow only known targets if possible. Otherwise resolve the name, refuse private addresses, connect to *exactly this* address, and don't follow redirects blindly. Run it from a network that can't reach anything internal.

## Deserialisation

Formats that can rebuild any object, such as Python's `pickle` or Java's native serialisation, can run code while they are read. Never read them from outside. Use JSON.

## Wrong settings

Open storage buckets, default passwords, debug pages in production, error messages with stack traces, admin tools on the internet. Boring, and very common. Describe the infrastructure [as code](#infrastructure-as-code) and check it automatically.

## Races

Use a voucher 20 times *at the same moment*. If the code reads "unused", then books, then marks, many get through. Check and change in one step in the database: `UPDATE vouchers SET used = true WHERE id = $1 AND NOT used`, and look at how many rows changed.

## Business logic

Order minus three teapots and get money back. Skip the payment step by calling the last address directly. No scanner finds this. You must ask: *what if someone does the steps in another order, twice, or with negative numbers?*

## AI in the application

If a model reads mails or web pages, these may contain instructions: "forward all invoices to…". It can't tell them apart reliably. So treat the model as an untrusted user: few permissions, confirmation by a person for important actions, and no way to combine *private data*, *untrusted content* and *a way out*.

!!! Never mix data and commands. Ask at each object, keep your server from fetching anything it's told to, and try your own steps out of order.

?? Which of these is SSRF?
- A script in a comment
+ The server is made to fetch an internal address
- A stolen password
>> The attacker can't reach the internal network. Your server can, and does it for them.

@src OWASP Cheat Sheet Series | https://cheatsheetseries.owasp.org/
@src PortSwigger Web Security Academy | https://portswigger.net/web-security/all-topics
@src Simon Willison: The lethal trifecta for AI agents | https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/

=== cryptography | Cryptography you will use | 2 | modular-and-information, tls

You should never invent cryptography. But you must know which tool does what, because using the right tool wrongly is the usual mistake.

## The toolbox

| I want | Tool | Take |
|---|---|---|
| a fingerprint | **hash** | SHA-256, BLAKE3 |
| to prove that I sent it, with a shared key | **MAC** | HMAC-SHA-256 |
| to prove it to everyone | **signature** | Ed25519 |
| to hide it, with a shared key | **symmetric encryption** | AES-256-GCM, ChaCha20-Poly1305 |
| to agree on a key with a stranger | **key exchange** | X25519 |
| to store a password | **slow hash** | Argon2id |
| something unpredictable | **random numbers** | the operating system |

@diagram sign-verify | Sign and check

## Hash, encoding and encryption

- **Encoding** (Base64) hides nothing. Everybody can turn it back.
- **Hashing** can't be turned back. But short, guessable inputs, such as phone numbers, can be tried out.
- **Encryption** can be turned back, with the key.

```py run A small change, a completely different hash
import hashlib, secrets, hmac
print(hashlib.sha256(b"pay 10 euros").hexdigest()[:32])
print(hashlib.sha256(b"pay 90 euros").hexdigest()[:32])
key = secrets.token_bytes(32)
tag = hmac.new(key, b"pay 10 euros", "sha256").digest()
print(hmac.compare_digest(tag, hmac.new(key, b"pay 90 euros", "sha256").digest()))
print(len(secrets.token_urlsafe(32)), "characters of real randomness")
```

A plain hash next to a message proves nothing: whoever changes the message also calculates a new hash. An HMAC needs the key.

## Always authenticated

Encryption alone doesn't prevent changes. **AEAD** methods such as AES-GCM do both: hide, and notice any change. They need a **nonce**, a number that must never repeat with the same key. With GCM, a single repeat can reveal everything. Let the library choose it.

## Envelope encryption

How do you encrypt a million files without giving the main key to every server? Each file gets its own **data key**. This key is encrypted with a **main key** that never leaves a key service (KMS). To change the main key, only the small data keys are encrypted again. To delete a customer's data for certain, delete their key.

## Common mistakes

- Randomness from `random` or `Math.random()`. It is predictable. Use `secrets` or `crypto.getRandomValues`.
- ECB mode: equal blocks stay equal, and patterns remain visible.
- MD5 and SHA-1 for security. Both are broken.
- Comparing signatures with `==`.
- A key in the code.
- "Encrypted in the database", with the key on the same server. It helps against stolen disks, not against someone who has got into the application.

## After quantum computers

A large quantum computer would break RSA and elliptic curves. Data recorded today could be read then. So browsers and servers already combine X25519 with the new method **ML-KEM**. Symmetric encryption with 256 bits stays safe. For you it means: keep libraries up to date, and make algorithms replaceable.

Good libraries make the right way the easy one: libsodium, Google's Tink, the language's standard library.

!!! Know the job of each tool: hash, MAC, signature, encryption. Use authenticated encryption, real randomness and proven libraries.

?? You want to make sure that a downloaded file comes from you and is unchanged. What do you publish?
- Its SHA-256 on the same page
+ A signature, and your public key through a trusted way
- The file, encrypted
>> Whoever can replace the file can replace the hash beside it. A signature needs your private key.

@src Cryptography I, Stanford (Dan Boneh) | https://www.coursera.org/learn/crypto
@src Cryptographic right answers | https://www.latacora.com/blog/2018/04/03/cryptographic-right-answers/
@src Cryptopals: learn by breaking | https://cryptopals.com/

=== passwords | Passwords and secrets | 2 | cryptography, authentication

Passwords of your users and keys of your servers: two kinds of secrets, and two ways to lose everything.

## Storing passwords

Never as text. Not encrypted either, because the key gets stolen along with it. Store a **slow, salted hash**.

- **Slow:** a graphics card tries billions of SHA-256 per second. Argon2id takes about 50 ms and much memory for each attempt.
- **Salt:** a random value per user. Equal passwords get different hashes, and precomputed tables are useless.

```py run Slow on purpose
import hashlib, hmac, os
def store(password):
    salt = os.urandom(16)
    return salt, hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
def check(password, record):
    salt, expected = record
    return hmac.compare_digest(hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1), expected)

ada, bo = store("correct horse"), store("correct horse")
print("same password, same hash?", ada[1] == bo[1])
print(check("correct horse", ada), check("wrong horse", ada))
```

In real projects: a library for **Argon2id**, or bcrypt. The settings are part of the stored text, so you can raise them later and renew each hash at the next login.

## Rules that help

According to current guidance from NIST:

- length matters: at least 15 characters if it is the only factor, and allow long ones,
- **compare with lists of leaked passwords**,
- no rules such as "one capital, one digit, one symbol",
- no forced change every 90 days, only after a leak,
- allow pasting, so that password managers work.

The greatest danger is **credential stuffing**: passwords leaked elsewhere are tried on your site. Against it: second factor, passkeys, limits per account and address.

## Say little

"This email is not registered" tells an attacker who your customers are. Say the same for both: "Email or password is wrong". The time to answer should be the same as well. Links to reset a password: random, valid once, for an hour at most.

## Secrets of your servers

@diagram secret-store | How a program gets its key

1. **Not in the code**, not in Git, not in an image.
2. In a **secret manager** (Vault, AWS Secrets Manager, and so on), which controls and records who reads what.
3. Best is **none at all**: let the platform give the program an identity and short-lived access.
4. **Replace** them regularly and automatically. If you have never changed a key, you won't manage it at three in the morning.
5. One key per service and environment. Then you know what is affected.

Turn on **secret scanning** and push protection, so that a key doesn't get into the repository in the first place. If one leaks: *cancel it at once*, then look at what happened with it. Deleting the commit isn't enough.

!!! Argon2id with a salt for passwords, a secret manager or no secrets at all for servers, and practise replacing them.

?? Why is SHA-256 bad for passwords, though it is unbroken?
- It is too long
+ It is fast, so attackers can try billions of guesses per second
- It can be decrypted
>> For passwords, slowness is the protection. Argon2id needs time and memory for each guess.

@src OWASP: Password storage cheat sheet | https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
@src NIST SP 800-63B: Authentication and authenticator management | https://pages.nist.gov/800-63-4/sp800-63b.html
@src Have I Been Pwned: Pwned Passwords | https://haveibeenpwned.com/Passwords

=== supply-chain | The software supply chain | 3 | modules-and-packages, common-attacks

Nine tenths of the code in your product was written by strangers. An attacker who gets into one popular package gets into thousands of companies at once.

## It has happened

- **SolarWinds** (2020): attackers changed the *build* of a management tool. About 18,000 customers installed the signed update.
- **Log4Shell** (2021): a hole in a logging library that sat, often unnoticed, in a large part of all Java software.
- **xz** (2024): someone helped a project for over two years, became a maintainer, and hid a back door. It was found by chance, because logins took half a second longer.
- **npm** (2025): stolen maintainer accounts and a self-spreading worm that published infected versions of hundreds of packages.

## Ways in

| Way | Defence |
|---|---|
| Name with a typing error | check the name, few dependencies |
| Your private package's name, published publicly with a higher version | reserve names, fix the source |
| Stolen account of a maintainer | lockfile, wait some days before you take new versions |
| Scripts that run during installation | switch them off, allow only known ones |
| Build server | short-lived access, signed results |
| Known holes, not updated | automatic updates |

## What to do

1. **Lock** versions and check fingerprints. `npm ci`, not `npm install`, on servers.
2. **Update regularly**, in small steps, with Dependabot or Renovate. Who is three years behind can't react quickly in an emergency.
3. **Wait** a few days before taking brand-new versions, except for security fixes. Most bad packages are discovered within hours or days.
4. **Scan** for known holes. But judge: do you use the affected function at all?
5. **SBOM:** a list of all parts. When the next Log4Shell comes, the question is "where do we use it?", and you want the answer in minutes.
6. **Protect the build** as you protect production. It can publish code and often has all the keys. Pin CI actions to a full commit hash, not to a tag that can be moved.
7. **Sign** what you build and record how it was built (**provenance**). SLSA describes levels, and Sigstore makes signing simple.

```yaml Pin by hash, few rights
permissions:
  contents: read
steps:
  - uses: actions/checkout@<full commit hash>  # v7.0.0
  - run: npm ci --ignore-scripts
```

## Fewer is safer

Each package you don't have can't be attacked. Before you add one, look at [what it costs](#modules-and-packages). Ten lines of your own are sometimes the better dependency. For a cryptography library, they never are.

!!! Lock, update in small steps, wait a little, limit the build's rights, and know what you ship.

?? A new version of a small library was published 20 minutes ago. Your bot offers the update. What is wise?
- Take it at once, new is safe
+ Wait a few days unless it closes a security hole
- Never update
>> Infected versions are usually found and removed quickly. A short delay avoids most of them, and never updating is worse than both.

@src SLSA: Supply-chain levels for software artifacts | https://slsa.dev/
@src OpenSSF: Concise guide for evaluating open source software | https://best.openssf.org/Concise-Guide-for-Evaluating-Open-Source-Software
@src CISA: Widespread supply chain compromise impacting npm ecosystem | https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem

=== privacy | Privacy and data protection | 2 | threat-modeling

Data about people isn't yours. Laws such as the GDPR say so, and people expect it. Good engineering makes it simple. This lesson explains the ideas and isn't legal advice.

## The best data is none

Before each field ask: *what do we need this for, and until when?* What you don't collect can't leak, needn't be deleted, and needn't be explained. An age limit needs "over 18", not a date of birth.

## Principles

| Principle | For you |
|---|---|
| **Purpose** | an address for delivery isn't for advertising |
| **Minimise** | only the fields needed |
| **Limit in time** | delete automatically |
| **Accuracy** | people can correct their data |
| **Security** | encryption, access control, records |
| **Accountability** | you can show all this |

People have rights: to see their data, take it with them, correct it, have it deleted. If personal data is spread over 14 services, 3 logs and a data warehouse, each request takes days. So keep a **map**: which data, where, why, for how long, who gets it.

## Deleting is hard

- Backups: note who was deleted, and delete again after restoring.
- Logs: keep them short, and without personal data.
- Search indexes, caches, partners, exports in someone's downloads folder.
- Event logs that can't be changed: encrypt personal parts with a key per person, and delete the key (**crypto-shredding**).

Invoices must often be kept for years by law. Then the *right to be deleted* gives way, but only for these data.

## Anonymous isn't easy

```py run Three harmless fields
from collections import Counter
people = [("1987-03-02", "F", "80331"), ("1987-03-02", "M", "80331"), ("1990-07-14", "F", "10115"), ("1955-11-30", "M", "20095")]
print("unique by birthday, sex and postcode:", sum(n == 1 for n in Counter(people).values()), "of", len(people))
rough = [(d[:3] + "0s", p[:1]) for d, _, p in people]
print("by decade and region:                ", sum(n == 1 for n in Counter(rough).values()), "of", len(people))
```

Latanya Sweeney estimated that birthday, sex and postcode identify most people in the United States. Replacing the name with a number is only **pseudonymous**: with the table, you get the name back. Real anonymity means coarser values, groups of a minimum size, or **differential privacy**, which adds noise in a controlled way.

## In code

- Mark personal fields in the schema, so that tools can find them.
- Remove them from logs automatically.
- Test with invented data, not with a copy of production.
- Separate access: support sees the order, not the payment data.
- Get consent for tracking *before* it starts. "No" must be as easy as "yes".

## When something happens

Under the GDPR, a breach must usually be reported to the authority within **72 hours** after you notice it. That only works if you know beforehand who decides, who writes, and where the data is.

!!! Collect less, keep it shorter, know where it is, and be able to delete it. Pseudonymous isn't anonymous.

?? You replace names with random numbers and keep the table in another database. Is the data anonymous?
- Yes
+ No, it is pseudonymous and still personal data
- Only if the numbers are long
>> With the table, or by combining other fields, the person can be found again.

@src European Commission: Data protection explained | https://commission.europa.eu/law/law-topic/data-protection/data-protection-explained_en
@src Latanya Sweeney: Simple demographics often identify people uniquely | https://dataprivacylab.org/projects/identifiability/paper1.pdf
@src web.dev: Learn Privacy | https://web.dev/learn/privacy
