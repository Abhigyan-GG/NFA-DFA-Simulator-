// Shared by the offline browser app and the Node test runner.
const Automata = (() => {
  const limits = { states: 16, symbols: 8, subsets: 256, word: 256 };

  function check(condition, message) {
    if (!condition) throw new Error(message);
  }

  function names(text, label, allowEmpty = false) {
    if (allowEmpty && !text.trim()) return [];
    const values = text.split(",").map(value => value.trim());
    check(values.every(Boolean), `Enter ${label} as a comma-separated list without empty entries.`);
    check(new Set(values).size === values.length, `Remove duplicate entries from ${label}.`);
    return values;
  }

  function definition(fields) {
    const states = names(fields.states, "states");
    const alphabet = names(fields.alphabet, "symbols");
    check(states.length <= limits.states, `Use at most ${limits.states} NFA states.`);
    check(states.every(s => /^[A-Za-z0-9_-]{1,12}$/.test(s)), "Use 1–12 letters, digits, hyphens or underscores per state name.");
    check(alphabet.length <= limits.symbols, `Use at most ${limits.symbols} symbols.`);
    check(alphabet.every(s => [...s].length === 1 && !/[\s,εϵλ∅]/u.test(s)), "Use single symbols. Whitespace, comma, ε, ϵ, λ and ∅ are reserved.");
    const start = fields.start.trim();
    const finals = names(fields.finals, "accepting states", true);
    check(states.includes(start), "Choose a start state from the declared states.");
    check(finals.every(s => states.includes(s)), "Every accepting state must be a declared state.");
    return { states, alphabet, start, finals };
  }

  function readNfa(fields, cellValue) {
    const nfa = definition(fields);
    nfa.moves = nfa.states.map(state => nfa.alphabet.map(symbol => {
      const targets = names(cellValue(state, symbol), `destinations for ${state} on ${symbol}`, true);
      for (const target of targets) {
        check(nfa.states.includes(target), `Unknown destination “${target}” from ${state} on ${symbol}.`);
      }
      return targets.map(target => nfa.states.indexOf(target));
    }));
    return nfa;
  }

  function convert(nfa) {
    const subsets = [];
    const index = new Map();
    const transitions = [];
    const steps = [];
    const finals = new Set(nfa.finals.map(state => nfa.states.indexOf(state)));
    function register(members) {
      // Sorted integer IDs give every mathematical set one unambiguous key.
      const key = members.join(",");
      if (index.has(key)) return index.get(key);
      check(subsets.length < limits.subsets, `This example exceeds the interactive limit of ${limits.subsets} reachable DFA states.`);
      const id = subsets.length;
      index.set(key, id);
      subsets.push({ members, accepting: members.some(member => finals.has(member)) });
      return id;
    }
    register([nfa.states.indexOf(nfa.start)]);
    // Newly discovered subsets extend this same breadth-first queue.
    for (let source = 0; source < subsets.length; source++) {
      const row = [];
      for (let symbol = 0; symbol < nfa.alphabet.length; symbol++) {
        const next = new Set();
        for (const state of subsets[source].members) {
          for (const target of nfa.moves[state][symbol]) next.add(target);
        }
        const count = subsets.length;
        const target = register([...next].sort((a, b) => a - b));
        steps.push({ source, symbol, target, discovered: subsets.length > count });
        row.push(target);
      }
      transitions.push(row);
    }
    return { subsets, transitions, steps };
  }

  function trace(nfa, dfa, word) {
    const symbols = [...word];
    check(symbols.length <= limits.word, `Use at most ${limits.word} symbols per test string.`);
    let active = new Set([nfa.states.indexOf(nfa.start)]);
    let id = 0;
    const path = [{ symbol: null, active: [...active], id }];
    for (const [offset, symbol] of symbols.entries()) {
      const column = nfa.alphabet.indexOf(symbol);
      check(column >= 0, `Symbol “${symbol}” at position ${offset + 1} is outside the alphabet.`);
      // Simulate the original NFA independently of the generated DFA table.
      const next = new Set();
      for (const state of active) {
        for (const target of nfa.moves[state][column]) next.add(target);
      }
      active = next;
      id = dfa.transitions[id][column];
      path.push({ symbol, active: [...active].sort((a, b) => a - b), id });
    }
    return { path, nfaAccepts: [...active].some(i => nfa.finals.includes(nfa.states[i])), dfaAccepts: dfa.subsets[id].accepting };
  }
  return { definition, readNfa, convert, trace, limits };
})();
if (typeof module !== "undefined") module.exports = Automata;
