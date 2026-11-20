# Treadwell

A staircase planner that works out a flight you can actually build. Tell it the
height from one floor to the next and how deep you want each tread, and it lays
out the steps: how many, the exact rise of each one, the going, the pitch, and
how much floor length the stair uses, with a side view drawn to scale.

It then checks the stair against the home-stair rules so you know it will pass
before you cut a stringer.

## Why the rise is never a round number

The height between your floors is fixed, so the stair has to divide into a whole
number of equal steps. You tell Treadwell roughly how tall you'd like each step;
it finds the nearest whole number of steps and then every rise is the height
divided by that count. A 2600mm height over 14 steps gives a 185.7mm rise, not a
tidy 190mm — and every riser has to be that same height, or the odd one out is
the step people trip on.

## The rules it checks

These follow [Approved Document K](https://www.gov.uk/government/publications/protection-from-falling-collision-and-impact-approved-document-k)
(Protection from falling, collision and impact), the guidance to Part K of the
Building Regulations for England, for a private stair in a home:

- Every rise the same, between 150mm and 220mm.
- Every going at least 220mm.
- Pitch no steeper than 42°.
- Twice the rise plus the going between 550mm and 700mm — the stair-builder's
  comfort rule, which Approved Document K repeats.
- Headroom at least 2000mm above the pitch line (1800mm is allowed over a loft
  conversion stair).
- A flight that runs past 16 risers should break for a landing.

It's a guide to a compliant private stair. Your building control officer has the
final say, and other rules cover handrails, guarding and open risers.

## Run it

Open `index.html` in a browser. There's no build step and nothing is uploaded —
the maths runs in the page.

```
npm test
```

runs the engine tests with Node's built-in test runner (no dependencies).

## Layout

- `src/core.js` — the engine: dividing the height into steps and checking the
  rules. No DOM, so it runs in the page and under `node --test`.
- `src/app.js` — reads the form, shows the steps and checks, draws the stair.
- `src/newt.js` — Newt the newel post, the helper in the corner.
- `test/core.test.js` — the tests.

## Licence

MIT.
