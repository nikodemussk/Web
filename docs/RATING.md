# Rating

**Clean architecture: 10 of 10. Clean code: 10 of 10.**

Each point is a yes or no check with a fixed limit. The checks and limits were locked before any design was written (`scorecard/frozen.sha`). The merged code was then changed until it passed.

## Architecture
| Check | Limit | Measured |
|---|---|---|
| A1 Imports that point outwards | 0 | 0 |
| A2 Import circles | 0 | 0 |
| A3 Browser, 3D, clock or true randomness inside the rules | 0 | 0 |
| A4 Whole shifts run with no screen | 3 difficulties | 3 |
| A5 Same seed gives the same shift | 5 of 5 | 5 of 5 |
| A6 Imports that skip a pure folder's front door | 0 | 0 |
| A7 Outer code cannot write the game state | read-only at every depth | yes |
| A8 Share of code that is pure | 50% or more | 60% |
| A9 Imports from a stable folder to a less stable one | 0 | 0 |
| A10 Other files edited when the 3D view is replaced by a text view | 0 | 0 |

## Code
| Check | Limit | Measured |
|---|---|---|
| C1 Strict type errors | 0 | 0 |
| C2 Type checks bypassed | 0 | 0 |
| C3 Functions of 20 lines or fewer, longest | 95%, 40 lines | over 98%, 28 lines |
| C4 Most branches in one function | 10 | 10 |
| C5 Most inputs to one function | 3 | 3 |
| C6 Deepest nesting | 3 | 3 |
| C7 Copied lines | 3% | 0% |
| C8 Unnamed numbers in the rules | 0 | 0 |
| C9 Unused exports | 0 | 0 |
| C10 Pure lines run by tests, injected bugs caught | 90%, 80% | 99.8%, 92.9% |

C10 injected all 254 possible bugs of the tool's kinds. 236 were caught. The locked sample of 40 gave 37.

## Change tests, outside the score
| Change | Result |
|---|---|
| New recipe (fried egg) | 1 line. All 96 tests passed |
| New customer kind (inspector) | The compiler names 6 places to handle it |

## What the rating does not say
- It covers this skeleton with boxes, not the finished game.
- It does not measure fun, looks or speed on a real graphics card.
- The same AI wrote the scorecard and merged the design. No outside judge checked it.
