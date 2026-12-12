/* Daily Challenge selection: deterministic from the UTC date (YYYY-MM-DD).
   FNV-1a hash of "<kind>|<date>" seeds mulberry32; Fisher-Yates shuffle; take the first n. */
(function (root) {
  'use strict';
  function fnv1a(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function utcDate(d) { return (d || new Date()).toISOString().slice(0, 10); }
  function dailyPick(kind, dateStr, n, count) {
    var rnd = mulberry32(fnv1a(kind + '|' + dateStr)), idx = [], i, j, t;
    for (i = 0; i < n; i++) idx.push(i);
    for (i = n - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    return idx.slice(0, Math.min(count, n));
  }
  var api = { dailyPick: dailyPick, utcDate: utcDate, fnv1a: fnv1a };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DailyCore = api;
})(typeof window !== 'undefined' ? window : this);
