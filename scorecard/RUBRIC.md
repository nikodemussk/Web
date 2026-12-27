Fixed before any candidate ran.
Clean Architecture, 10 checks, 1 point each
A1 imports that break the ring order = 0
A2 import cycles between files = 0
A3 framework, DOM, clock or Math.random uses in pure folders = 0
A4 a full shift runs in Node with no DOM, on 3 presets
A5 same seed gives same hash on 5 seeds, different seeds differ
A6 imports of a pure folder from another folder that skip its index = 0 (tables excepted)
A7 GameState is readonly at every depth, so outer code cannot write it
A8 pure code is not the smallest part: pure lines / src lines >= 50%
A9 stable dependencies: imports from a more stable folder to a less stable folder = 0 (I = Ce/(Ca+Ce))
A10 change probe: replacing the 3D view with a text view edits 0 files outside the view folder and entry
Clean Code, 10 checks, 1 point each
C1 strict tsc errors = 0
C2 any, type assertions (except as const) and non-null ! = 0
C3 functions of 20 lines or fewer >= 95%, longest <= 40
C4 cyclomatic complexity, highest <= 10
C5 parameters, highest <= 3
C6 block nesting, highest <= 3
C7 duplicated lines (jscpd, 50 tokens) <= 3%
C8 magic numbers in pure code outside data tables = 0 (0, 1, 2, -1 allowed)
C9 exports that nothing imports = 0
C10 behaviour tests: line coverage of pure code >= 90%, and >= 80% of injected bugs caught
Picker rubric: A total, C total, rules complete and correct when read, reader load (files and exports to trace), change cost for a new recipe and a new customer kind.
