# Pictures for the cards

Every heavy attack and spell is a card, and its picture is `src/app/cards/<skill id>.png`, 256 by 384. `src/app/cards.ts` and `cards.css` own how a card looks. The pictures were made with GPT, all from the prompt below, and then put through `pnpm card <ffmpeg> <picture> <skill id>`, which gives them the game's pixel size and one shared palette. A new one made the same way will match.

## The prompt

If GPT is given a picture to go by, give it a card that is there already, such as `line.png`. Given the wolf helm from the game it draws a wolf on every card.

Send this block word for word, then one subject. Only the subject changes.

> A picture for a skill card in a dark fantasy action game. Low-poly 3D render seen as chunky pixel art: big flat faceted planes, hard edges, no smooth gradients, no fine texture, coarse visible pixels with ordered dithering in the shadows. A thin pale rim of light round every shape. Seen slightly from above.
> Setting: near-black violet dark (#0b0814, #1b1630, #3a2d5c) fading to nothing at all four edges, a hint of cracked stone floor at the bottom, and nothing else behind.
> Light: one strong colour only, given below, which is the brightest thing in the picture. Everything else stays dark violet, dull iron and bone.
> Composition: portrait, 2:3. One big simple shape that reads at the size of a thumbnail, centred, filling the middle two thirds. One clear direction of movement. Few, large pieces of debris.
> No text, letters, numbers, runes, border, frame, card edge, logo or interface. No blood.

### For a skill (an attack with a sword)
> A single knight in dark, plain, blocky armour and a torn short cape, a plain rounded closed helm with no ears or horns and no face, caught at the peak of the blow. The sword and the path it cut are the brightest shape. Colour of light: ember orange to pale gold (#d3562d, #f38335, #ffdb7c).

### For a spell
> No person, no weapon and no hands. Only the magic itself, hanging in the dark over the floor like a thing in a shrine, symmetrical and still at its heart. Colour of light: as given in the subject.
