"use strict";
const byId = id => document.getElementById(id);
const fieldIds = ["states", "alphabet", "start", "finals"];
const fields = () => Object.fromEntries(fieldIds.map(id => [id, byId(id).value]));
const cellKey = (state, symbol) => JSON.stringify([state, symbol]);
const cells = new Map();
let model;
let machine;
let stepIndex = 0;
let dirty = false;

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function table(labels, rows) {
  const grid = element("table");
  const head = grid.createTHead().insertRow();
  for (const label of labels) {
    const th = element("th", label);
    th.scope = "col";
    head.append(th);
  }
  const body = grid.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    values.forEach((value, column) => {
      const cell = element(column === 0 ? "th" : "td");
      if (column === 0) cell.scope = "row";
      cell.append(value);
      row.append(cell);
    });
  }
  return grid;
}

function makeGrid() {
  const raw = fields();
  // The transition matrix can be edited while the start/final fields are incomplete.
  const spec = Automata.definition({ ...raw, start: raw.states.split(",")[0], finals: "" });
  const rows = spec.states.map(state => [state, ...spec.alphabet.map(symbol => {
    const input = element("input");
    const key = cellKey(state, symbol);
    input.value = cells.get(key) || "";
    input.placeholder = "∅";
    input.spellcheck = false;
    input.setAttribute("aria-label", `Destinations from ${state} on ${symbol}`);
    input.addEventListener("input", () => cells.set(key, input.value));
    return input;
  })]);
  byId("nfa-grid").replaceChildren(table(["State", ...spec.alphabet], rows));
}

function memberText(members) {
  return members.length ? "{ " + members.map(i => model.states[i]).join(", ") + " }" : "∅";
}
function subsetText(id) { return memberText(machine.subsets[id].members); }

function drawStep() {
  const { source, symbol, target, discovered } = machine.steps[stepIndex];
  const token = model.alphabet[symbol];
  const diagram = element("div", undefined, "diagram");
  function tile(id) {
    const tile = element("div", undefined, "tile");
    tile.append(element("strong", "D" + id), element("span", subsetText(id)));
    return tile;
  }
  const edge = element("div", undefined, "edge");
  edge.append(element("b", token), element("i"));
  diagram.append(tile(source), edge, tile(target));
  const terms = machine.subsets[source].members.map(i => memberText(model.moves[i][symbol]));
  const equation = terms.length ? terms.join(" ∪ ") + " = " + subsetText(target) : "The empty set has no outgoing NFA moves. Its union is ∅.";
  byId("step").replaceChildren(diagram, element("p", equation, "equation"),
    element("p", discovered ? `Add D${target} to the queue of states to expand.` : `Reuse D${target}, which already represents this subset.`, "hint"));
  byId("step-count").textContent = `${stepIndex + 1} / ${machine.steps.length}`;
  byId("prev").disabled = stepIndex === 0;
  byId("next").disabled = stepIndex === machine.steps.length - 1;
}

function resetTest() {
  byId("verdict").replaceChildren();
  byId("trace-details").hidden = true;
  byId("trace-details").open = false;
  byId("trace").replaceChildren();
}

function convert() {
  const nfa = Automata.readNfa(fields(), (s, a) => cells.get(cellKey(s, a)) || "");
  const dfa = Automata.convert(nfa);
  model = nfa;
  machine = dfa;
  dirty = false;
  document.querySelector(".workspace").classList.remove("pending");
  byId("pending").hidden = true;
  byId("edit-status").textContent = "";
  stepIndex = 0;
  const rows = dfa.subsets.map((subset, id) => [
    element("span", `${id === 0 ? "→ " : ""}${subset.accepting ? "◎ " : ""}D${id}`, subset.accepting ? "accepting" : ""),
    subsetText(id), ...dfa.transitions[id].map(to => "D" + to)
  ]);
  byId("dfa-table").replaceChildren(table(["State", "NFA subset", ...nfa.alphabet], rows));
  byId("state-count").textContent = `${rows.length} ${rows.length === 1 ? "state" : "states"}`;
  drawStep();
  resetTest();
}

function markDirty() {
  dirty = true;
  byId("example").value = "custom";
  document.querySelector(".workspace").classList.add("pending");
  byId("pending").hidden = false;
  byId("edit-status").textContent = "Convert to apply your changes.";
}

function testWord() {
  if (dirty) return;
  resetTest();
  try {
    const { path, nfaAccepts, dfaAccepts } = Automata.trace(model, machine, byId("word").value);
    const matches = nfaAccepts === dfaAccepts;
    const outcome = accepts => accepts ? "accepted" : "rejected";
    const box = element("div", undefined, dfaAccepts && matches ? "pass verdict" : "other verdict");
    box.append(element("strong", matches ? (dfaAccepts ? "Accepted" : "Rejected") : "Mismatch"),
      element("span", `NFA ${outcome(nfaAccepts)} · DFA ${outcome(dfaAccepts)}`));
    byId("verdict").replaceChildren(box);
    byId("trace").replaceChildren(table(["Read", "Active NFA states", "DFA state"], path.map(p => [
      p.symbol ?? "Start", memberText(p.active), "D" + p.id
    ])));
    byId("trace-details").hidden = false;
  } catch (err) { byId("verdict").textContent = err.message; }
}

function loadExample(index) {
  const example = examples[index];
  fieldIds.forEach(id => { byId(id).value = example[id]; });
  cells.clear();
  const spec = Automata.definition(example);
  spec.states.forEach((s, i) => spec.alphabet.forEach((a, j) => cells.set(cellKey(s, a), example.cells[i][j])));
  makeGrid();
  convert();
  byId("word").value = example.word;
  testWord();
}

examples.forEach((example, i) => byId("example").add(new Option(example.name, i)));
const custom = new Option("Custom NFA", "custom");
custom.disabled = true;
byId("example").add(custom);
byId("example").addEventListener("change", event => loadExample(Number(event.target.value)));
byId("editor").addEventListener("input", markDirty);
for (const id of ["states", "alphabet"]) {
  byId(id).addEventListener("change", () => {
    try { makeGrid(); } catch (err) { byId("edit-status").textContent = err.message; }
  });
}
byId("editor").addEventListener("submit", event => {
  event.preventDefault();
  try { makeGrid(); convert(); } catch (err) { byId("edit-status").textContent = err.message; }
});
byId("prev").addEventListener("click", () => { stepIndex--; drawStep(); });
byId("next").addEventListener("click", () => { stepIndex++; drawStep(); });
byId("test-form").addEventListener("submit", event => { event.preventDefault(); testWord(); });
byId("word").addEventListener("input", resetTest);
loadExample(0);
