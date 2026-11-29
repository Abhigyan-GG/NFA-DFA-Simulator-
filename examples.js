const examples = [
  { name: "Ends in 01", states: "q0, q1, q2", alphabet: "0, 1", start: "q0", finals: "q2",
    cells: [["q0, q1", "q0"], ["", "q2"], ["", ""]], word: "101" },
  { name: "Only the word a", states: "s, f", alphabet: "a, b", start: "s", finals: "f",
    cells: [["f", ""], ["", ""]], word: "a" },
  { name: "Even number of 1s", states: "even, odd", alphabet: "0, 1", start: "even", finals: "even",
    cells: [["even", "odd"], ["odd", "even"]], word: "" }
];
if (typeof module !== "undefined") module.exports = examples;
