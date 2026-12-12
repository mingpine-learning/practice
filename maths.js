/* Answer parsing and checking for the maths practice. Accepts whole numbers, decimals,
   fractions (3/4) and mixed numbers (1 3/4); equivalent fractions count as correct. */
(function (root) {
  'use strict';
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function norm(n, d) {
    if (!isFinite(n) || !isFinite(d) || d === 0) return null;
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1;
    return { n: n / g, d: d / g };
  }
  function parseAnswer(raw) {
    if (typeof raw !== 'string') return null;
    var s = raw.replace(/[\u2212\u2013]/g, '-').replace(/,/g, '').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    var m = /^(-?)(\d+) (\d+) ?\/ ?(\d+)$/.exec(s);
    if (m) {
      var v = parseInt(m[2], 10) * parseInt(m[4], 10) + parseInt(m[3], 10);
      return norm(m[1] ? -v : v, parseInt(m[4], 10));
    }
    m = /^(-?\d+) ?\/ ?(\d+)$/.exec(s);
    if (m) return norm(parseInt(m[1], 10), parseInt(m[2], 10));
    m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
    if (m) {
      var frac = m[3] || '';
      if (frac.length > 6) return null;
      var n = parseInt(m[2] + frac, 10);
      return norm(m[1] ? -n : n, Math.pow(10, frac.length));
    }
    return null;
  }
  function isCorrect(input, answer) {
    var a = parseAnswer(input), b = parseAnswer(answer);
    return !!a && !!b && a.n === b.n && a.d === b.d;
  }
  var api = { parseAnswer: parseAnswer, isCorrect: isCorrect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MathsTools = api;
})(typeof window !== 'undefined' ? window : this);
