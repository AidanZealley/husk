# Two players online

Status: works between two browsers over our own server, behind `?online`. Nobody has played it across a real distance yet. The rules of fighting side by side are in [partner.md](partner.md) and do not change.

What it should be: "Play with a friend" gives a link. The friend opens it in a browser and they dive together. No accounts. Each keeps their own profile on their own machine. If one leaves or drops, the other plays on.

## The model

Problem class: a fixed-step simulation shared by two machines that cannot trust their arithmetic to agree. Pattern: **one authority, with prediction and replay on the other side** (Source and Overwatch call it client-side prediction with reconciliation). Here the friend predicts the whole run and not only their own hero, because a whole run is small and `step` is fast.

- One page **leads**. It calls `step` and never waits for the other. Its run is the truth.
- The other **follows**. It calls the same `step`, a little ahead of the leader, so that its inputs arrive just before the leader needs them. Twelve times a second it is sent the whole truth. It replaces its run with that and plays its own inputs since then again.
- A wrong guess, a browser that rounds `Math.sin` differently, a lost message and coming back after a minute away are all put right by the same thing: the next truth. There is no other repair, so there is nothing else to get wrong.
- **A seat with nobody at it is played by the bot.** That is one rule for a friend who has not come yet, has dropped, has left, is loading, has paused, or has the bag open.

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
| The guess: the follower's run | `Session` in `src/net/session.ts`: replaces it with the truth, then calls `step` | `Session` |
| What the follower draws, `Session.run` | `Session`, from the guess, sliding over small jumps. One object for as long as an area lasts, because the renderer remembers bodies by it | Renderer, interface, sound |
| Which page leads | Nobody. It is worked out, see below | Both |
| Who is at a seat | Nobody. Worked out from whether their messages are recent and say they are there | The leader, which has the bot play the other seats |
| The dive, the sliders, the finds already taken | The leader. They travel with every truth | `enter`, `step` on both |
| Inputs, gear, strength and looks | Each page for its own hero. They travel with every message | `step`, renderer |
| How early the friend's inputs come | The leader measures it and sends it back | `Session` on the other side, which runs a little faster or slower |
| Which finds I have been given | Each page's own profile, through `apply` | |
| Who is in a room | The relay | |

At the same time there run: two pages, each with its own clock, and a relay that knows nothing about the game.

**Who leads.** Seat 0 is whoever made the link. A page in seat 1 follows while seat 0 has sent a truth in the last few seconds, and otherwise leads with what it has. A page in seat 0 always leads. If it has no run, because it was reloaded, it takes over the one seat 1 is sending. So if the line breaks both play on with a bot, and when it mends seat 0's run counts.

What must always hold:

1. Only `step` changes a run, on either page. A truth replaces one whole.
2. The leader never waits for the network. The follower stops 0.6 seconds after the last truth it had.
3. Nothing is won or lost because of a guess. The follower takes finds, new areas and endings only from the truth. How far a dive has got, which is kept for carrying on alone, may be a moment ahead. A region counts as beaten for the follower when they are on their way home, because the fall of the last enemy may only be a guess.
4. Doing anything in a message twice is the same as doing it once.
5. An event is shown once, when it is first guessed or, if it was not, when the truth has it.
6. Nothing from the other side is used before it is checked: size, shape, known names, finite numbers in range. A message that fails is dropped whole.

## Decisions

- **Both get everything that is found**, once each, whoever picks it up. There is nothing to argue over and dropping out costs nothing that was won. The message holds only the ids. Each page looks up what they are in its own copy of the dive, so nobody can be handed something that is not in it. Someone who joins half way gets what the dive has found so far.
- **The sliders are the leader's.** So are the grade and the seed.
- **Pausing, the bag, another tab.** The game goes on, and the bot plays the hero meanwhile. With nobody at either seat it stands still. A page out of sight still leads: a worker keeps its time, because browsers stop a hidden page's own.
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
| `src/net/session.ts` | The model above. No sockets, clocks or page, so tests run two of them side by side |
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
- **Following**: a step takes 0.14 ms at the median in the fullest dive. At 150 ms the friend replays about 24, so 3 ms twelve times a second. With the optimising compilers off, as Aidan's MacBook seems to be, a step is 1.1 ms and a replay 27 ms. That would stutter, so the slower machine should make the link. The page measures its own before the link is made and says so, and says it again if the friend's turns out slower.

## Letting a friend in

Every link works only inside Aidan's private network. Nothing has been opened. Aidan decides.

| | Cost | Effort | Safety |
| --- | --- | --- | --- |
| **1. Share the machine through Tailscale.** The friend installs Tailscale, signs in and accepts an invitation | Free | Ten minutes for both, once | Nothing becomes public. But a share covers the whole machine, so every port on it, until an access rule allows only the game's. Shared machines cannot start connections to the friend |
| **2. Tailscale Funnel.** Turns one port into a public `https` link | Free, with a limit on speed that Tailscale does not state | A few minutes for Aidan, nothing for the friend | On the public internet while it is on. The page, the relay and `/notes`, which writes to disk, could be reached by anyone who finds the address |
| **3. The page on a free static host, and the relay on a small rented server or Cloudflare** | Free to about 5 euros a month | An evening, and an account | The best in the long run: this machine is not involved at all. The relay is public, so its limits matter |
| **4. No relay: the friend and Aidan paste codes to each other** and connect directly | Free | An evening. Clumsy for every session | Nothing of ours is public but the page. Fails behind some routers, and needs somebody's public server to find the way through |

**My pick:** 1 for the first evening with one friend, with a rule that allows only the game's port. 3 if it turns out to be worth inviting more people. Not 2 before `/notes` is kept off it.

Sources: [sharing](https://tailscale.com/docs/features/sharing), [Funnel](https://tailscale.com/docs/features/tailscale-funnel). Current plan limits were not checked.
