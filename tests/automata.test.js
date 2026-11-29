const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readNfa, convert, trace } = require("../automata.js");
const examples = require("../examples.js");

function build(example) {
  const states = example.states.split(",").map(s => s.trim());
  const alphabet = example.alphabet.split(",").map(s => s.trim());
  const nfa = readNfa(example, (s, a) => example.cells[states.indexOf(s)][alphabet.indexOf(a)]);
  return { nfa, dfa: convert(nfa) };
}

test("manual subset table for binary strings ending in 01", () => {
  const { dfa } = build(examples[0]);
  assert.deepEqual(dfa.subsets, [
    { members: [0], accepting: false }, { members: [0, 1], accepting: false },
    { members: [0, 2], accepting: true }
  ]);
  assert.deepEqual(dfa.transitions, [[1, 0], [1, 2], [1, 0]]);
  assert.deepEqual(dfa.steps.map(s => s.discovered), [true, false, false, true, false, false]);
});

test("independent language oracles for all 381 words across the three examples through length six", () => {
  const oracles = [w => w.endsWith("01"), w => w === "a", w => [...w].filter(s => s === "1").length % 2 === 0];
  for (const [i, ex] of examples.entries()) {
    const { nfa, dfa } = build(ex);
    let level = [""];
    for (let length = 0; length <= 6; length++) {
      for (const word of level) {
        const run = trace(nfa, dfa, word);
        const expected = oracles[i](word);
        assert.equal(run.nfaAccepts, expected, word);
        assert.equal(run.dfaAccepts, expected, word);
        for (const frame of run.path) assert.deepEqual(frame.active, dfa.subsets[frame.id].members);
      }
      level = level.flatMap(word => nfa.alphabet.map(a => word + a));
    }
  }
});

test("reachable empty set has a full self-loop row", () => {
  const { dfa } = build(examples[1]);
  assert.deepEqual(dfa.subsets[2], { members: [], accepting: false });
  assert.deepEqual(dfa.transitions, [[1, 2], [2, 2], [2, 2]]);
});

test("unreachable states are omitted and an empty final set rejects", () => {
  const { nfa, dfa } = build({ states: "x, y", start: "x", alphabet: "a", finals: "", cells: [["x"], ["y"]] });
  assert.equal(dfa.subsets.length, 1);
  assert.equal(trace(nfa, dfa, "aaa").dfaAccepts, false);
});

test("multiple final states, mixed destination order and a supplementary Unicode symbol", () => {
  const { nfa, dfa } = build({ states: "x, y", start: "x", alphabet: "🪙", finals: "x, y", cells: [["y,x"], ["x,y"]] });
  assert.equal(dfa.subsets.length, 2);
  assert.deepEqual(dfa.transitions, [[1], [1]]);
  assert.equal(trace(nfa, dfa, "🪙🪙").dfaAccepts, true);
});

test("invalid alphabet, names, references and input symbols produce diagnostics", () => {
  const ex = examples[0];
  for (const change of [{ states: "x,x" }, { alphabet: "00" }, { alphabet: "ε" }, { alphabet: "0,0" },
    { start: "missing" }, { finals: "missing" }, { cells: [["missing",""],["",""],["",""]] }]) {
    assert.throws(() => build({ ...ex, ...change }), Error);
  }
  const { nfa, dfa } = build(ex);
  assert.throws(() => trace(nfa, dfa, "01x"), /position 3/);
  assert.throws(() => trace(nfa, dfa, "0".repeat(257)), /256/);
});

test("reachable-subset cap reports a diagnostic before returning a partial machine", () => {
  // Guess a 1 nine positions before the end. Reachable subsets encode the last nine bits.
  const states = Array.from({ length: 10 }, (_, i) => "q" + i);
  const cells = states.map((_, i) => i === 0 ? ["q0", "q0,q1"] :
    Array(2).fill(states[i + 1] || ""));
  assert.throws(() => build({ states: states.join(","), start: "q0", finals: "q9", alphabet: "0,1", cells }), /256 reachable/);
});
