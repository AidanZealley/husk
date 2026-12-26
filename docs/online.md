# Two players online

Status: works between two browsers over our own server, behind `?online`. Nobody has played it across a real distance yet. The rules of fighting side by side are in [partner.md](partner.md) and do not change.

What it should be: "Play with a friend" gives a link. The friend opens it in a browser and they dive together. No accounts. Each keeps their own profile on their own machine. If one leaves or drops, the other plays on.

## The model

Problem class: a fixed-step simulation shared by two machines that cannot trust their arithmetic to agree. Pattern: **one authority, with prediction and replay on the other side** (Source and Overwatch call it client-side prediction with reconciliation). Here the friend predicts the whole run and not only their own hero, because a whole run is small and `step` is fast.

- One page **leads**. It calls `step` and never waits for the other. Its run is the truth.
- The other **follows**. It calls the same `step`, a little ahead of the leader, so that its inputs arrive just before the leader needs them. Twelve times a second it is sent the whole truth. It plays its own inputs since then again on top of that, over a few frames if there is much of it, and puts the result in place of its guess.
- A wrong guess, a browser that rounds `Math.sin` differently, a lost message and coming back after a minute away are all put right by the same thing: the next truth. There is no other repair, so there is nothing else to get wrong.
- **A seat with nobody at it is played by the bot.** That is one rule for a friend who has not come yet, has dropped, has left, is loading, has paused, or has the inventory open.

Each page sends one kind of message, which says everything that page owns. Nothing depends on an earlier message having arrived, so messages may be lost, late or out of order.

## Why not the others

"Between players" is there and back. A stated delay is what comes on top of the page's own.

| | 40 ms | 80 ms | 150 ms | Rounding | Recovery |
| --- | --- | --- | --- | --- | --- |
| **Lockstep** with a small input delay | Every press of both players is 45 ms late | 65 ms | 100 ms, and any hiccup stops both games | Drifts apart, so states must be compared and sent whole anyway | Stop, send everything, start again |
| **The friend predicts only their hero.** Enemies are shown as they were | The dash is instant, but red warnings are 70 ms old | 110 ms | 180 ms. A dash that looked in time was not, or the friend's page must be believed about who was hit | Harmless | The next state |
| **Rollback** on both pages | Instant. Enemies jump by 20 ms now and then | 40 ms | 75 ms, on both pages | Must agree exactly, or there must be an authority | Needs one of its own |
| **Chosen:** the leader never waits, the friend predicts everything | Leader: nothing at all. Friend: instant, and what the other player just did is up to 60 ms late | 100 ms | 170 ms | Harmless | The next truth |

These are sums, not measurements: half the round trip for each way, 25 ms of safety against uneven delivery, and in the second row 25 ms between states. What was measured is under "What bots measured".

**A friend dashing out of a red warning.** On their screen the enemy stands at the moment at which their input will reach the leader. So a dash that is in time on their screen is in time in the truth, at any delay. What they guess wrong is what the *other* player did in the last moments: an enemy the leader just struck keeps coming for a tenth of a second, then jumps back. A warning that begins because of something the leader did shows up that much late, already partly full. The shortest ordinary warning is a mite's, about 0.32 s, and most are 0.45 s or longer. So at 150 ms a few warnings are half gone when they appear, and the rest are whole. If a message arrives after its moment, the leader uses it at the next step, so a press is late but never lost.

Lockstep and rollback also need our own `sin` and `atan2` in some fifty places, or one browser for both.

## State

| State | Only writer | Readers |
| --- | --- | --- |
| The truth: a run and its tick | `step`, on the page that leads | Its own screen, and the page that follows |
| The guess: the follower's run | `Session` in `src/net/session.ts`: the truth with its own inputs played again, then `step` | `Session` |
| A truth being brought up to date, `Session.fresh` | `Session`. One at a time: the next is only taken up when this one has replaced the guess | `Session` |
| What the follower draws, `Session.run` | `Session`, from the guess, sliding over small jumps. One object for as long as an area lasts, because the renderer remembers bodies by it | Renderer, interface, sound |
| Which page leads | Nobody. It is worked out, see below | Both |
| Who is at a seat | Nobody. Worked out from whether their messages are recent and say they are there | The leader, which has the bot play the other seats |
| The dive, the sliders, the finds already taken | The leader. They travel with every truth | `enter`, `step` on both |
| Inputs, gear, strength and looks | Each page for its own hero. They travel with every message | `step`, renderer |
| How early the friend's inputs come | The leader measures it and sends it back | `Session` on the other side, which runs a little faster or slower |
| Which finds I have been given | Each page's own profile, through `apply`. It remembers the last 20 dives after they are over, so going home and coming back by the same link gives nothing twice | |
| Who is in a room | The relay | |

At the same time there run: two pages, each with its own clock, and a relay that knows nothing about the game.

**Who leads.** Seat 0 is whoever made the link. A page in seat 1 follows while seat 0 has sent a truth in the last few seconds, and otherwise leads with what it has. A page in seat 0 always leads. If it has no run, because it was reloaded, it takes over the one seat 1 is sending. So if the line breaks both play on with a bot, and when it mends seat 0's run counts.

What must always hold:

1. Only `step` changes a run, on either page. A truth replaces one whole.
2. The leader never waits for the network. The follower stops 0.6 seconds after the last truth it had.
3. Nothing is won or lost because of a guess. The follower takes finds, new areas and endings only from the truth, and finds as soon as it is heard. If the leader goes silent, the guess becomes the truth, and what was found in it counts. How far a dive has got, which is kept for carrying on alone, may be a moment ahead. A region counts as beaten for the follower when they are on their way home, because the fall of the last enemy may only be a guess.
4. Doing anything in a message twice is the same as doing it once.
5. An event is shown once, when it is first guessed or, if it was not, when the truth has it.
6. Nothing from the other side is used before it is checked: size, shape, known names, finite numbers in range. A message that fails is dropped whole.

## Decisions

- **Both get everything that is found**, once each, whoever picks it up. There is nothing to argue over and dropping out costs nothing that was won. The message holds only the ids. Each page looks up what they are in its own copy of the dive, so nobody can be handed something that is not in it. Someone who joins half way gets what the dive has found so far.
- **The sliders are the leader's.** So are the grade and the seed.
- **Pausing, the inventory, another tab.** The game goes on, and the bot plays the hero meanwhile. With nobody at either seat it stands still. A page out of sight still leads: a worker keeps its time, because browsers stop a hidden page's own.
- **The way on.** Either player walking through an open door takes both, as now. So does holding to go down.
- **The region is the leader's** too, even one the friend has not opened. What is found there is theirs all the same.
- **After a dive** each is on their own. Each has their own camp, and whoever made the link starts the next one, which brings the friend along.
- **Leaving**, or going home early, closes the line. The other plays on with the bot. Both can carry the dive on alone later, like any dive.
- **A second tab.** The save is already locked to one tab, so a second one waits. A newer connection for the same seat replaces the older, which is what makes a reload quick.
- **Different builds** may not play together. The friend's page says to reload.

## How bytes travel

```ts
type Link = { send(bytes: Uint8Array): void; close(): void }
connect({ heard(bytes), changed(state) }): Link
```

A link may lose, delay and reorder messages. It never alters them. It may throw away a message rather than queue it, since the next one says everything again. A relay and a direct connection between browsers (WebRTC) both fit behind this, and so does the one in the tests that is slow and loses things on purpose.

The relay is part of `tools/server.mjs`, at `/play/<room>/<seat>`. It passes messages between two seats and never reads them. It limits their size and rate and the number of rooms, and keeps nothing. The room is a long random name, so the link is the key: whoever has it can take either seat. That could spoil a dive, and nothing more.

WebRTC would save the trip through the relay, and one late packet would not hold up the ones behind it. It needs the relay anyway to introduce the two. It is not built.

## Where it is

| File | What it does |
| --- | --- |
| `src/net/session.ts` | The model above. No sockets or page, and time is handed to it, so tests run two of them side by side |
| `src/net/wire.ts` | What a message says, how it is checked and how it is packed. **A new field of `Run`, `Dive`, `Hero` or `Foe` does not compile until it is named here** |
| `src/net/read.ts` | The checks it is made of |
| `src/net/shown.ts` | Which events have been shown already |
| `src/net/link.ts`, `tools/relay.mjs` | The line, and our server's side of it |
| `src/app/friend.ts` | The button, the link and what is said about the other side |

`?lag=80,20,0.01` makes a page hear everything 40 ms late (80 there and back if both have it), up to 20 ms uneven, with one message in a hundred lost. `pnpm online` plays with two real browsers, and `pnpm lag` measures what a friend sees.

## What bots measured

December 2026, `pnpm lag 45 4` and `pnpm lag 30 4` together: up to five minutes of fighting for each row, two sessions that round differently, uneven delivery and up to one message in twenty lost.

| There and back | The friend's own hero is moved by | The other hero is moved by | An enemy is moved by | Warnings the friend sees from their start | Half gone when they appear |
| --- | --- | --- | --- | --- | --- |
| 40 ms | 0 | 54 cm | 0 | 96% | 1% |
| 80 ms | 1 cm | 102 cm | 1 cm | 94% | 2% |
| 150 ms | 0 | 144 cm | 5 cm | 90% | 5% |
| 300 ms | 7 cm | 292 cm | 32 cm | 83% | 6% |

19 in 20 corrections are smaller than this, and more than half are nothing at all. Bots turn about more than people do. Corrections are eased over about a tenth of a second, so the other hero seems to swerve and not to jump.

Of 65 blows that landed on the friend, 60 were on their screen before the truth came. They also saw 18 that did not count in the end, because the guess about the other player was wrong. The screen flashes red, and no health is gone.

**What it costs.** Measured on the VM in dives for two.

- **The truth**: 13 to 53 KB as text, 2.5 to 9 KB compressed, 10 KB at worst with 262 enemies. At twelve a second that is at most 1 Mbit/s up from the leader.
- **Following**, with the optimising compilers off, as Aidan's MacBook seems to be. What keeping the run costs the friend in one frame, at 150 ms between players, in two busy fights:

| | Before | Now |
| --- | --- | --- |
| On average | 1.4 and 2.0 ms | 1.2 and 1.8 ms |
| The worst 1 in 100 | 12.0 and 12.4 ms | 4.7 and 4.4 ms |
| The worst of all | 12.7 and 16.3 ms | 6.8 and 5.1 ms |
| 24 steps replayed in the fullest moments of a dive (80 to 92 enemies awake) | 41, 36 and 49 ms, all in one frame | 28, 24 and 24 ms, spread over about eight frames |

A frame has 16.7 ms, and everything else in it takes about 5 of them. Two things changed. Each step costs about a third less, which helps everyone, alone or together. And a truth is brought up to date a little in every frame (`catchUp` in `session.ts`): as much as fits in 3 ms, but always at least two steps more than the game moves on, so it always gets there. The guess stays on screen until then. A slow machine takes fewer truths, not longer frames, and nothing has to know which machines are slow. A quick one still catches up within one frame.

The table is from the same sessions run in Node. `pnpm online <folder> 150 slow` measures it in a real browser with its optimiser off, once each on the quiet VM, though not in the same fight:

| | Before, 40 enemies | Now, 123 enemies |
| --- | --- | --- |
| Keeping the run, the worst 1 in 100 frames | 47.7 ms | 6.2 ms |
| All script in a frame, median and worst 1 in 20 | 7.6 and 26.6 ms | 9.3 and 12.9 ms |
| Time between frames, the worst 1 in 100 | 61.6 ms | 16.8 ms, so nothing is dropped |

The MacBook itself has not been tried.

**Still weak, measured in December 2026.** Two things the tests hold are not true of every fight. Their seeds were in use before, and pass.

- *A friend too slow to catch up within a frame can fall behind for a moment.* The test of that name allows 0.05 s behind the leader. In 7 of 48 seeds (60 to 107) it was 0.05 to 0.083 s, once. Begin with 65, 67 and 73.
- *Something can be shown twice.* A wrong guess shows a few kills, or a drop, that the truth then shows again: 12 of 180 runs before drops were things of their own, 16 of 180 since. Nothing is won or saved because of it.

The two pages do agree. Compared at the same moment of the run, a hero stood more than 10 cm from where the leader had them in 1 of 192 such meetings. Compared at the same instant on the wall it looks far worse, about one in five, because the friend is ahead and an enemy can shove a hero half a metre in between. The tests did that until this was found, so use `settle` in `test/two.ts`.

## Letting a friend in

A plan for Aidan to approve. Nothing has been signed up for, published or opened.

**In short:** put the page and the relay in one place, a free Cloudflare Worker. The friend opens a link, and installs nothing. It costs nothing a month. This machine takes no part in it.

### What it would be

| | Where | Cost |
| --- | --- | --- |
| The page | The Worker's static files | Free, however many visits |
| The relay | A Durable Object of the same Worker, one for each room | Free up to about 7 hours of play for two a day |

- **When a day's free share is used up**, the relay stops until midnight UTC. Both players carry on alone with the bot. The free plan has no bill to run up.
- **How the 7 hours come about:** two players send about 72 messages a second. Cloudflare counts 20 of them as one request and gives 100,000 requests a day. What it sends on is not counted.
- **Aidan keeps playing at the usual private address, with the same save.** A save belongs to an address, so on the public one Aidan would begin with a new character. Only the relay and the friend's link are public. Both addresses have to hold the same build, so a release would update both.

### What Aidan has to do

1. Sign up at Cloudflare with an email address. I could not confirm that the free plan never asks for a card. If it does, stop and tell me.
2. Pick the account's `workers.dev` name. It is in the link, so choose one that says nothing about you.
3. Give me a token that can only change Workers, through the private card for secrets. After that I can publish it.

About ten minutes. On my side: the relay written again for Cloudflare (the present one is 60 lines), a build without the notes box, and a release that updates both. Then a check from outside before anyone gets a link.

### What a stranger who finds the address could do

- Load the game and play it alone. The code is public already.
- Open rooms of their own and use up the day's free share. Then playing together stops until midnight UTC. This is the one real nuisance, and the way to end it is to turn the relay off.
- **Not** get into your game. A room's name is 128 random bits, so it cannot be guessed. Whoever is given the link can take a seat and spoil a dive, but not touch a save: everything that arrives is checked, and finds are looked up and never believed.
- **Not** reach this machine, `/notes`, or anything else on the private network. The public page would have no address of ours in it. Nothing here is opened.

### Turning it off

In Cloudflare's dashboard: the Worker, Settings, Domains & Routes, Disable. From a phone, in under a minute. The next release would turn it on again unless the setting in the project says off as well, so tell me too. Deleting the Worker removes it for good.

### Why not the others

- **GitHub Pages for the page.** It works and is free (about 100 GB a month, and the game is 4 MB). But it cannot pass messages on, so the relay would still need a second place, and its address has the GitHub name in it.
- **A small rented server.** A few euros a month, and a machine to keep up to date.
- **A direct connection between the two browsers (WebRTC).** It would let most pairs do without a relay, but not all: one large study found that 70% of attempts to get through home routers work, and video-call companies report sending about a fifth of their traffic through relays. The two pages also need a server to find each other first. So the relay is needed anyway, and this only takes load off it. Each player would also learn the other's internet address. Worth a look only if the relay turns out slow or its free share too small.
- **Tailscale.** The friend would have to install something, and Funnel would open a port on this machine.

### The question

May I go ahead with the Cloudflare Worker, once you have the account?

Sources, read in December 2026: [what Durable Objects cost](https://developers.cloudflare.com/durable-objects/platform/pricing/), [static files](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [turning the address off](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [getting through routers](https://arxiv.org/pdf/2510.27500v1), [share of relayed calls](https://groups.google.com/g/discuss-webrtc/c/5d_EJwM6iJM), an informal figure.
