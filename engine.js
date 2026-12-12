/* Minimal chess rules engine: legal move generation, make move, check and mate detection.
   Board index 0 = a8, 63 = h1. Pieces: uppercase = White, lowercase = Black. */
(function (root) {
  'use strict';
  var FILES = 'abcdefgh';

  function sqName(i) { return FILES.charAt(i & 7) + (8 - (i >> 3)); }
  function sqIndex(n) { return (8 - parseInt(n.charAt(1), 10)) * 8 + FILES.indexOf(n.charAt(0)); }
  function isWhite(p) { return p !== null && p === p.toUpperCase(); }
  function colorOf(p) { return isWhite(p) ? 'w' : 'b'; }

  function parseFEN(fen) {
    var parts = fen.split(' ');
    var board = [], rows = parts[0].split('/'), r, c, ch;
    for (r = 0; r < 8; r++) {
      for (c = 0; c < rows[r].length; c++) {
        ch = rows[r].charAt(c);
        if (/[1-8]/.test(ch)) { for (var k = 0; k < parseInt(ch, 10); k++) board.push(null); }
        else board.push(ch);
      }
    }
    var cs = parts[2] || '-';
    return {
      board: board,
      turn: parts[1] || 'w',
      castling: { K: cs.indexOf('K') >= 0, Q: cs.indexOf('Q') >= 0, k: cs.indexOf('k') >= 0, q: cs.indexOf('q') >= 0 },
      ep: (parts[3] && parts[3] !== '-') ? sqIndex(parts[3]) : -1
    };
  }

  function toFEN(s) {
    var rows = [], r, c, run, p, out;
    for (r = 0; r < 8; r++) {
      out = ''; run = 0;
      for (c = 0; c < 8; c++) {
        p = s.board[r * 8 + c];
        if (p === null) run++; else { if (run) out += run; run = 0; out += p; }
      }
      if (run) out += run;
      rows.push(out);
    }
    var cs = (s.castling.K ? 'K' : '') + (s.castling.Q ? 'Q' : '') + (s.castling.k ? 'k' : '') + (s.castling.q ? 'q' : '');
    return rows.join('/') + ' ' + s.turn + ' ' + (cs || '-') + ' ' + (s.ep >= 0 ? sqName(s.ep) : '-');
  }

  var KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  var KG = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  var DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  var ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // Is square sq attacked by any piece of colour `by`?
  function attacked(board, sq, by) {
    var f = sq & 7, r = sq >> 3, i, d, nf, nr, p, w = (by === 'w');
    var pr = w ? r + 1 : r - 1;
    if (pr >= 0 && pr < 8) {
      for (d = -1; d <= 1; d += 2) {
        nf = f + d;
        if (nf >= 0 && nf < 8 && board[pr * 8 + nf] === (w ? 'P' : 'p')) return true;
      }
    }
    for (i = 0; i < 8; i++) {
      nf = f + KN[i][0]; nr = r + KN[i][1];
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && board[nr * 8 + nf] === (w ? 'N' : 'n')) return true;
      nf = f + KG[i][0]; nr = r + KG[i][1];
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && board[nr * 8 + nf] === (w ? 'K' : 'k')) return true;
    }
    for (i = 0; i < 8; i++) {
      var dir = i < 4 ? DIAG[i] : ORTH[i - 4];
      nf = f + dir[0]; nr = r + dir[1];
      while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
        p = board[nr * 8 + nf];
        if (p !== null) {
          if (colorOf(p) === by) {
            var u = p.toUpperCase();
            if (u === 'Q' || (i < 4 && u === 'B') || (i >= 4 && u === 'R')) return true;
          }
          break;
        }
        nf += dir[0]; nr += dir[1];
      }
    }
    return false;
  }

  function findKing(board, color) {
    var k = color === 'w' ? 'K' : 'k';
    for (var i = 0; i < 64; i++) if (board[i] === k) return i;
    return -1;
  }

  function opp(c) { return c === 'w' ? 'b' : 'w'; }

  function pseudoMoves(s) {
    var moves = [], board = s.board, turn = s.turn, w = turn === 'w';
    var i, p, u, f, r, d, nf, nr, t, q, dir, promoRow = w ? 0 : 7;
    function add(from, to, promo, flag) { moves.push({ from: from, to: to, promo: promo || '', flag: flag || '' }); }
    function addPawn(from, to, flag) {
      if ((to >> 3) === promoRow) { ['q', 'r', 'b', 'n'].forEach(function (x) { add(from, to, x, flag); }); }
      else add(from, to, '', flag);
    }
    for (i = 0; i < 64; i++) {
      p = board[i];
      if (p === null || colorOf(p) !== turn) continue;
      u = p.toUpperCase(); f = i & 7; r = i >> 3;
      if (u === 'P') {
        var step = w ? -1 : 1, startRow = w ? 6 : 1;
        nr = r + step;
        if (nr >= 0 && nr < 8 && board[nr * 8 + f] === null) {
          addPawn(i, nr * 8 + f);
          if (r === startRow && board[(r + 2 * step) * 8 + f] === null) add(i, (r + 2 * step) * 8 + f, '', 'double');
        }
        for (d = -1; d <= 1; d += 2) {
          nf = f + d;
          if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
          t = nr * 8 + nf;
          if (board[t] !== null && colorOf(board[t]) !== turn) addPawn(i, t);
          else if (t === s.ep && board[t] === null) add(i, t, '', 'ep');
        }
      } else if (u === 'N' || u === 'K') {
        var list = u === 'N' ? KN : KG;
        for (d = 0; d < 8; d++) {
          nf = f + list[d][0]; nr = r + list[d][1];
          if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
          t = nr * 8 + nf;
          if (board[t] === null || colorOf(board[t]) !== turn) add(i, t);
        }
        if (u === 'K') {
          var home = w ? 60 : 4, rk = w ? 'R' : 'r', en = opp(turn);
          if (i === home && !attacked(board, home, en)) {
            if (s.castling[w ? 'K' : 'k'] && board[home + 1] === null && board[home + 2] === null &&
                board[home + 3] === rk && !attacked(board, home + 1, en)) add(i, home + 2, '', 'castleK');
            if (s.castling[w ? 'Q' : 'q'] && board[home - 1] === null && board[home - 2] === null && board[home - 3] === null &&
                board[home - 4] === rk && !attacked(board, home - 1, en)) add(i, home - 2, '', 'castleQ');
          }
        }
      } else {
        for (d = 0; d < 8; d++) {
          if (u === 'B' && d >= 4) continue;
          if (u === 'R' && d < 4) continue;
          dir = d < 4 ? DIAG[d] : ORTH[d - 4];
          nf = f + dir[0]; nr = r + dir[1];
          while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
            t = nr * 8 + nf; q = board[t];
            if (q === null) add(i, t);
            else { if (colorOf(q) !== turn) add(i, t); break; }
            nf += dir[0]; nr += dir[1];
          }
        }
      }
    }
    return moves;
  }

  function makeMove(s, m) {
    var board = s.board.slice(), p = board[m.from], w = s.turn === 'w';
    var cs = { K: s.castling.K, Q: s.castling.Q, k: s.castling.k, q: s.castling.q };
    board[m.from] = null;
    if (m.flag === 'ep') board[m.to + (w ? 8 : -8)] = null;
    board[m.to] = m.promo ? (w ? m.promo.toUpperCase() : m.promo) : p;
    if (m.flag === 'castleK') { board[m.to - 1] = board[m.to + 1]; board[m.to + 1] = null; }
    if (m.flag === 'castleQ') { board[m.to + 1] = board[m.to - 2]; board[m.to - 2] = null; }
    if (p === 'K') { cs.K = false; cs.Q = false; }
    if (p === 'k') { cs.k = false; cs.q = false; }
    if (m.from === 63 || m.to === 63) cs.K = false;
    if (m.from === 56 || m.to === 56) cs.Q = false;
    if (m.from === 7 || m.to === 7) cs.k = false;
    if (m.from === 0 || m.to === 0) cs.q = false;
    return {
      board: board, turn: opp(s.turn), castling: cs,
      ep: m.flag === 'double' ? (m.from + m.to) / 2 : -1
    };
  }

  function legalMoves(s) {
    var res = [], ms = pseudoMoves(s), i, ns, k;
    for (i = 0; i < ms.length; i++) {
      ns = makeMove(s, ms[i]);
      k = findKing(ns.board, s.turn);
      if (k >= 0 && !attacked(ns.board, k, ns.turn)) res.push(ms[i]);
    }
    return res;
  }

  function inCheck(s) {
    var k = findKing(s.board, s.turn);
    return k >= 0 && attacked(s.board, k, opp(s.turn));
  }

  function isCheckmate(s) { return inCheck(s) && legalMoves(s).length === 0; }

  function uci(m) { return sqName(m.from) + sqName(m.to) + m.promo; }

  function perft(s, depth) {
    if (depth === 0) return 1;
    var ms = legalMoves(s), n = 0, i;
    if (depth === 1) return ms.length;
    for (i = 0; i < ms.length; i++) n += perft(makeMove(s, ms[i]), depth - 1);
    return n;
  }

  var api = {
    parseFEN: parseFEN, toFEN: toFEN, legalMoves: legalMoves, makeMove: makeMove, inCheck: inCheck,
    isCheckmate: isCheckmate, uci: uci, sqName: sqName, sqIndex: sqIndex, perft: perft, colorOf: colorOf
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChessEngine = api;
})(typeof window !== 'undefined' ? window : this);
