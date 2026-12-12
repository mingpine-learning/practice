/* Practice page: maths questions and chess puzzles. No network access, no storage. */
(function () {
  'use strict';
  var M = window.MathsTools, E = window.ChessEngine;
  var QUESTIONS = window.MATHS_QUESTIONS, PUZZLES = window.CHESS_PUZZLES;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------------- tabs ---------------- */
  var tabs = [$('tab-maths'), $('tab-chess'), $('tab-daily')], panels = [$('panel-maths'), $('panel-chess'), $('panel-daily')];
  var activeTab = 0;
  function showTab(i) {
    activeTab = i;
    tabs.forEach(function (t, k) {
      t.setAttribute('aria-selected', k === i ? 'true' : 'false');
      t.tabIndex = k === i ? 0 : -1;
      panels[k].hidden = k !== i;
    });
    if (i === 2 && typeof dailyOpened === 'function') dailyOpened();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { showTab(i); });
    t.addEventListener('keydown', function (ev) {
      var n = -1;
      if (ev.key === 'ArrowRight') n = (i + 1) % tabs.length;
      else if (ev.key === 'ArrowLeft') n = (i + tabs.length - 1) % tabs.length;
      if (n >= 0) { showTab(n); tabs[n].focus(); ev.preventDefault(); }
    });
  });

  /* ---------------- maths ---------------- */
  var topicList = ['All topics'];
  QUESTIONS.forEach(function (q) { if (topicList.indexOf(q.topic) < 0) topicList.push(q.topic); });
  var mState = { topic: 'All topics', order: [], pos: 0, answered: 0, correct: 0, done: false };

  function buildOrder() {
    var idx = [];
    QUESTIONS.forEach(function (q, i) { if (mState.topic === 'All topics' || q.topic === mState.topic) idx.push(i); });
    mState.order = shuffle(idx); mState.pos = 0;
  }
  function renderTopics() {
    var box = $('topics'); box.innerHTML = '';
    topicList.forEach(function (t) {
      var b = el('button', '', t); b.type = 'button';
      b.setAttribute('aria-pressed', t === mState.topic ? 'true' : 'false');
      b.addEventListener('click', function () { mState.topic = t; buildOrder(); renderTopics(); showQuestion(); });
      box.appendChild(b);
    });
  }
  function showQuestion() {
    if (mState.pos >= mState.order.length) { buildOrder(); }
    var q = QUESTIONS[mState.order[mState.pos]];
    mState.done = false;
    $('mq-topic').textContent = q.topic;
    $('mq-count').textContent = 'Question ' + (mState.pos + 1) + ' of ' + mState.order.length;
    $('mq-text').textContent = q.q;
    var inp = $('mq-input'); inp.value = ''; inp.disabled = false;
    $('mq-check').disabled = false;
    $('mq-feedback').textContent = ''; $('mq-feedback').className = 'feedback';
    $('mq-solution').hidden = true; $('mq-steps').innerHTML = '';
    $('mq-next').hidden = true; $('mq-skip').hidden = false;
    inp.focus({ preventScroll: true });
  }
  function checkAnswer(ev) {
    ev.preventDefault();
    if (mState.done) return;
    var q = QUESTIONS[mState.order[mState.pos]], raw = $('mq-input').value, fb = $('mq-feedback');
    if (!M.parseAnswer(raw)) {
      fb.className = 'feedback bad';
      fb.textContent = 'Please type a number or a fraction such as 3/4.';
      return;
    }
    var right = M.isCorrect(raw, q.answer);
    mState.done = true; mState.answered++; if (right) mState.correct++;
    fb.className = 'feedback ' + (right ? 'good' : 'bad');
    fb.textContent = right ? 'Correct! Well done.' : 'Not quite. The answer is ' + q.answer + '. Read the worked solution below.';
    var ol = $('mq-steps'); ol.innerHTML = '';
    q.steps.forEach(function (s) { ol.appendChild(el('li', '', s)); });
    $('mq-solution').hidden = false;
    $('mq-input').disabled = true; $('mq-check').disabled = true;
    $('mq-skip').hidden = true; $('mq-next').hidden = false;
    $('mq-next').focus({ preventScroll: true });
    updateMCounter();
  }
  function nextQuestion() { mState.pos++; showQuestion(); }
  function updateMCounter() { $('mq-correct').textContent = mState.correct; $('mq-answered').textContent = mState.answered; }
  $('mq-form').addEventListener('submit', checkAnswer);
  $('mq-next').addEventListener('click', nextQuestion);
  $('mq-skip').addEventListener('click', nextQuestion);
  $('mq-restart').addEventListener('click', function () {
    mState.answered = 0; mState.correct = 0; buildOrder(); updateMCounter(); showQuestion();
  });
  renderTopics(); buildOrder(); updateMCounter(); showQuestion();

  /* ---------------- chess (shared by practice and daily) ---------------- */
  var GLYPH = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  var NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

  function makeChessView(boardEl, ids, hooks) {
    var st = { pool: [], i: 0, pos: null, legal: [], sel: -1, flipped: false, misses: 0, finished: false, last: null, focus: 0 };
    function puzzle() { return st.pool[st.i]; }
    function load(i) {
      var p = st.pool[i];
      st.i = i; st.pos = E.parseFEN(p.fen); st.legal = E.legalMoves(st.pos);
      st.sel = -1; st.misses = 0; st.finished = false; st.last = null;
      st.flipped = (st.pos.turn === 'b');
      st.focus = E.sqIndex(st.pos.turn === 'w' ? 'e1' : 'e8');
      setStatus('', '');
      $(ids.explain).hidden = true; $(ids.explain).innerHTML = '';
      $(ids.show).hidden = true; $(ids.next).hidden = true;
      if (hooks.onLoad) hooks.onLoad(st, p);
      renderBoard(false);
    }
    function movesFrom(i) { return st.legal.filter(function (m) { return m.from === i; }); }
    function squareLabel(i, extra) {
      var p = st.pos.board[i], t = E.sqName(i) + ', ';
      t += p ? ((p === p.toUpperCase() ? 'white ' : 'black ') + NAMES[p.toLowerCase()]) : 'empty';
      return t + (extra || '');
    }
    function renderBoard(refocus) {
      var targets = {}, ms = st.sel >= 0 ? movesFrom(st.sel) : [];
      ms.forEach(function (m) { targets[m.to] = true; });
      boardEl.innerHTML = '';
      for (var d = 0; d < 64; d++) {
        var idx = st.flipped ? 63 - d : d, f = idx & 7, r = idx >> 3;
        var p = st.pos.board[idx];
        var b = el('button', 'sq ' + (((f + r) % 2 === 0) ? 'light' : 'dark')); b.type = 'button';
        b.setAttribute('data-idx', idx);
        b.setAttribute('role', 'gridcell');
        var extra = (idx === st.sel ? ', selected' : '') + (targets[idx] ? ', legal move' : '');
        b.setAttribute('aria-label', squareLabel(idx, extra));
        b.tabIndex = idx === st.focus ? 0 : -1;
        if (st.last && (idx === st.last.from || idx === st.last.to)) b.className += ' last';
        if (idx === st.sel) b.className += ' sel';
        if (targets[idx]) b.className += ' target' + (p ? ' cap' : '');
        if (p) {
          var pc = el('span', 'pc ' + (p === p.toUpperCase() ? 'w' : 'b'), GLYPH[p.toLowerCase()] + '\uFE0E');
          pc.setAttribute('aria-hidden', 'true'); b.appendChild(pc);
        }
        var col = d & 7, row = d >> 3;
        if (col === 0) b.appendChild(el('span', 'lbl r', String(8 - r)));
        if (row === 7) b.appendChild(el('span', 'lbl f', 'abcdefgh'.charAt(f)));
        boardEl.appendChild(b);
      }
      if (refocus) {
        var t = boardEl.querySelector('[data-idx="' + st.focus + '"]'); if (t) t.focus();
      }
    }
    function setStatus(text, cls) { var s = $(ids.status); s.textContent = text; s.className = 'feedback ' + (cls || ''); }
    function explain(p, shown) {
      var box = $(ids.explain); box.innerHTML = '';
      box.appendChild(el('h3', '', shown ? 'The answer' : 'Well done!'));
      box.appendChild(el('p', '', 'Winning move: ' + p.keySan + '  (' + p.theme + ')'));
      box.appendChild(el('p', '', p.why));
      box.appendChild(el('p', '', 'Line: ' + p.line));
      box.hidden = false;
    }
    function finish(p, shown) {
      st.finished = true;
      explain(p, shown);
      $(ids.show).hidden = true;
      hooks.onFinish(st, p, shown);
    }
    function playMove(m) {
      var p = puzzle(), u = E.uci(m);
      if (u.length === 5 && u.charAt(4) !== 'q') { st.sel = -1; renderBoard(true); return; } // auto-queen
      if (u === p.key) {
        st.pos = E.makeMove(st.pos, m); st.legal = []; st.last = { from: m.from, to: m.to }; st.sel = -1;
        renderBoard(true);
        setStatus(p.goal === 'mate' ? 'Solved! That is checkmate.' : 'Solved! That is the winning move.', 'good');
        finish(p, false);
      } else {
        st.sel = -1; st.misses++;
        renderBoard(true);
        setStatus('That move is legal, but it does not solve the puzzle. Try again.', 'bad');
        $(ids.show).hidden = false;
      }
    }
    function onSquare(idx) {
      if (st.finished) return;
      st.focus = idx;
      var p = st.pos.board[idx], mine = p && E.colorOf(p) === st.pos.turn;
      if (st.sel < 0) {
        if (mine) { st.sel = idx; setStatus('', ''); }
        else if (p) setStatus('Pick one of your own pieces first.', 'bad');
        renderBoard(true); return;
      }
      if (idx === st.sel) { st.sel = -1; renderBoard(true); return; }
      if (mine) { st.sel = idx; renderBoard(true); return; }
      var cands = st.legal.filter(function (m) { return m.from === st.sel && m.to === idx; });
      if (!cands.length) { setStatus('That move is not legal.', 'bad'); st.sel = -1; renderBoard(true); return; }
      var m = cands.filter(function (c) { return !c.promo || c.promo === 'q'; })[0] || cands[0];
      playMove(m);
    }
    boardEl.addEventListener('click', function (ev) {
      var t = ev.target.closest('.sq'); if (t) onSquare(parseInt(t.getAttribute('data-idx'), 10));
    });
    boardEl.addEventListener('keydown', function (ev) {
      var t = ev.target.closest('.sq'); if (!t) return;
      var idx = parseInt(t.getAttribute('data-idx'), 10), f = idx & 7, r = idx >> 3, dx = 0, dy = 0;
      // arrows follow what is drawn on screen
      var sign = st.flipped ? -1 : 1;
      if (ev.key === 'ArrowRight') dx = sign; else if (ev.key === 'ArrowLeft') dx = -sign;
      else if (ev.key === 'ArrowDown') dy = sign; else if (ev.key === 'ArrowUp') dy = -sign;
      else if (ev.key === 'Escape') { st.sel = -1; renderBoard(true); return; }
      else return;
      ev.preventDefault();
      var nf = f + dx, nr = r + dy;
      if (nf < 0 || nf > 7 || nr < 0 || nr > 7) return;
      st.focus = nr * 8 + nf;
      var n = boardEl.querySelector('[data-idx="' + st.focus + '"]');
      boardEl.querySelectorAll('.sq').forEach(function (s) { s.tabIndex = -1; });
      n.tabIndex = 0; n.focus();
    });
    function flip() { st.flipped = !st.flipped; renderBoard(false); }
    function showAnswer() {
      if (st.finished) return;
      var p = puzzle(), m = st.legal.filter(function (x) { return E.uci(x) === p.key; })[0];
      st.pos = E.makeMove(st.pos, m); st.legal = []; st.last = { from: m.from, to: m.to }; st.sel = -1;
      renderBoard(false); setStatus('Here is the answer.', ''); finish(p, true);
    }
    return { st: st, load: load, flip: flip, showAnswer: showAnswer, renderBoard: renderBoard };
  }

  /* practice chess */
  var pracChess = makeChessView($('board'),
    { status: 'cp-status', explain: 'cp-explain', show: 'cp-show', next: 'cp-nextbtn' },
    {
      onLoad: function (st, p) {
        $('cp-select').value = String(st.i);
        $('cp-goal').textContent = p.side + ' to play. ' + (p.goal === 'mate' ? 'Find the move that gives checkmate.' : 'Find the move that wins material.');
      },
      onFinish: function (st, p, shown) {
        if (!shown) { pracSolved[p.id] = true; updateCCounter(); }
        $('cp-nextbtn').hidden = st.i >= st.pool.length - 1;
      }
    });
  var pracSolved = {};
  var cState = pracChess.st;
  cState.pool = PUZZLES.slice();
  function loadPuzzle(i) { pracChess.load(i); }
  function updateCCounter() { $('cp-solved').textContent = Object.keys(pracSolved).length; $('cp-total').textContent = PUZZLES.length; }

  var sel = $('cp-select');
  PUZZLES.forEach(function (p, i) {
    var o = el('option', '', 'Puzzle ' + (i + 1) + ' of ' + PUZZLES.length); o.value = String(i); sel.appendChild(o);
  });
  sel.addEventListener('change', function () { loadPuzzle(parseInt(sel.value, 10)); });
  $('cp-prev').addEventListener('click', function () { loadPuzzle((cState.i + PUZZLES.length - 1) % PUZZLES.length); });
  $('cp-next').addEventListener('click', function () { loadPuzzle((cState.i + 1) % PUZZLES.length); });
  $('cp-nextbtn').addEventListener('click', function () { loadPuzzle(Math.min(cState.i + 1, PUZZLES.length - 1)); });
  $('cp-reset').addEventListener('click', function () { loadPuzzle(cState.i); });
  $('cp-flip').addEventListener('click', function () { pracChess.flip(); });
  $('cp-show').addEventListener('click', function () { pracChess.showAnswer(); });
  updateCCounter(); loadPuzzle(0);

  /* ---------------- daily challenge ---------------- */
  var DC = window.DailyCore;
  var SHOP_FALLBACK = 'https://payhip.com/PinyinSprouts';
  var LIVE_URL = 'https://mingpine-learning.github.io/practice/';
  var MARK = { first: '\uD83D\uDFE9', retry: '\uD83D\uDFE8', shown: '\u2B1C' };
  var daily = { kind: 'maths', date: '', sets: { maths: null, chess: null } };

  function newSet(kind, date) {
    var n = kind === 'maths' ? QUESTIONS.length : PUZZLES.length;
    var count = kind === 'maths' ? 5 : 3;
    return {
      kind: kind, date: date, idx: DC.dailyPick(kind, date, n, count), results: [], pos: 0,
      started: null, ended: null, tries: 0, done: false, complete: false
    };
  }
  function currentSet() {
    if (!daily.date || daily.date !== DC.utcDate()) {
      daily.date = DC.utcDate();
      daily.sets = { maths: newSet('maths', daily.date), chess: newSet('chess', daily.date) };
    }
    return daily.sets[daily.kind];
  }
  function startTimer(set) { if (set.started === null) set.started = Date.now(); }
  function elapsedMs(set) {
    if (set.started === null) return 0;
    return (set.ended !== null ? set.ended : Date.now()) - set.started;
  }
  function fmtTime(ms) {
    var s = Math.floor(ms / 1000), m = Math.floor(s / 60), r = s % 60, h = Math.floor(m / 60);
    function p(x) { return (x < 10 ? '0' : '') + x; }
    return h ? h + ':' + p(m % 60) + ':' + p(r) : m + ':' + p(r);
  }
  function pageUrl() {
    var l = window.location;
    if (l.protocol === 'http:' || l.protocol === 'https:') return l.origin + l.pathname;
    return LIVE_URL;
  }
  function resultCard(set) {
    var grid = set.results.map(function (r) { return MARK[r]; }).join('');
    var mode = set.kind === 'maths' ? 'Maths' : 'Chess';
    return 'Pinyin Sprouts Daily ' + mode + ' ' + set.date + ' (UTC)\n' +
      grid + '  Time ' + fmtTime(elapsedMs(set)) + '\n' +
      'Can you beat ' + fmtTime(elapsedMs(set)) + " on today's Daily " + mode + '?\n' + pageUrl();
  }

  function dailyOpened() {
    var before = daily.date;
    var set = currentSet();
    if (before !== daily.date) { /* date changed at midnight UTC: new sets */ }
    renderDaily();
  }

  var dailyChess = makeChessView($('dboard'),
    { status: 'dc-status', explain: 'dc-explain', show: 'dc-show', next: 'dc-nextbtn' },
    {
      onLoad: function (st, p) {
        $('dc-goal').textContent = 'Puzzle ' + (st.i + 1) + ' of ' + st.pool.length + '. ' + p.side + ' to play. ' +
          (p.goal === 'mate' ? 'Find the move that gives checkmate.' : 'Find the move that wins material.');
      },
      onFinish: function (st, p, shown) {
        var set = daily.sets.chess;
        if (set.results[st.i] === undefined) set.results[st.i] = shown ? 'shown' : (st.misses > 0 ? 'retry' : 'first');
        $('dc-nextbtn').hidden = false;
        $('dc-nextbtn').textContent = st.i >= st.pool.length - 1 ? 'See my result card' : 'Next puzzle';
        updateDailyMeta();
      }
    });
  $('dc-flip').addEventListener('click', function () { dailyChess.flip(); });
  $('dc-show').addEventListener('click', function () { dailyChess.showAnswer(); });
  $('dc-nextbtn').addEventListener('click', function () {
    var set = daily.sets.chess, st = dailyChess.st;
    if (st.i >= st.pool.length - 1) { set.complete = true; set.ended = Date.now(); renderDaily(); }
    else { set.pos = st.i + 1; dailyChess.load(set.pos); updateDailyMeta(); }
  });
  $('dboard').addEventListener('click', function () { startTimer(daily.sets.chess); }, true);
  $('dboard').addEventListener('keydown', function () { startTimer(daily.sets.chess); }, true);

  function renderDaily() {
    var set = currentSet();
    $('dy-kind-maths').setAttribute('aria-pressed', daily.kind === 'maths' ? 'true' : 'false');
    $('dy-kind-chess').setAttribute('aria-pressed', daily.kind === 'chess' ? 'true' : 'false');
    $('dy-date').textContent = 'Date: ' + set.date + ' (UTC)';
    var finishedAll = set.complete;
    $('dy-result').hidden = !finishedAll;
    $('dy-maths').hidden = daily.kind !== 'maths' || finishedAll;
    $('dy-chess').hidden = daily.kind !== 'chess' || finishedAll;
    $('dy-print-early').hidden = finishedAll;
    if (finishedAll) {
      $('dy-text').value = resultCard(set);
      $('dy-grid').textContent = set.results.map(function (r) { return MARK[r]; }).join('');
      $('dy-copy-status').textContent = '';
    } else if (daily.kind === 'maths') {
      showDailyQuestion();
    } else {
      dailyChess.st.pool = set.idx.map(function (i) { return PUZZLES[i]; });
      dailyChess.load(set.pos);
    }
    updateDailyMeta();
  }
  function updateDailyMeta() {
    var set = currentSet(), n = set.idx.length;
    $('dy-progress').textContent = 'Done: ' + set.results.filter(function (r) { return r; }).length + ' of ' + n;
    $('dy-time').textContent = fmtTime(elapsedMs(set));
  }
  setInterval(function () { if (activeTab === 2) updateDailyMeta(); }, 500);

  function showDailyQuestion() {
    var set = daily.sets.maths;
    if (set.pos >= set.idx.length) { set.complete = true; if (set.ended === null) set.ended = Date.now(); renderDaily(); return; }
    var q = QUESTIONS[set.idx[set.pos]];
    set.done = false; set.tries = 0;
    $('dm-topic').textContent = q.topic;
    $('dm-count').textContent = 'Question ' + (set.pos + 1) + ' of ' + set.idx.length;
    $('dm-text').textContent = q.q;
    var inp = $('dm-input'); inp.value = ''; inp.disabled = false;
    $('dm-check').disabled = false;
    $('dm-feedback').textContent = ''; $('dm-feedback').className = 'feedback';
    $('dm-solution').hidden = true; $('dm-steps').innerHTML = '';
    $('dm-next').hidden = true;
  }
  function showDailySolution(q) {
    var ol = $('dm-steps'); ol.innerHTML = '';
    q.steps.forEach(function (s) { ol.appendChild(el('li', '', s)); });
    $('dm-solution').hidden = false;
    $('dm-input').disabled = true; $('dm-check').disabled = true;
    $('dm-next').hidden = false;
    var set = daily.sets.maths;
    $('dm-next').textContent = set.pos >= set.idx.length - 1 ? 'See my result card' : 'Next question';
    $('dm-next').focus({ preventScroll: true });
  }
  $('dm-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var set = daily.sets.maths;
    if (set.done || set.complete) return;
    var q = QUESTIONS[set.idx[set.pos]], raw = $('dm-input').value, fb = $('dm-feedback');
    if (!M.parseAnswer(raw)) {
      fb.className = 'feedback bad';
      fb.textContent = 'Please type a number or a fraction such as 3/4.';
      return;
    }
    startTimer(set);
    set.tries++;
    var right = M.isCorrect(raw, q.answer);
    if (right) {
      set.done = true;
      set.results[set.pos] = set.tries === 1 ? 'first' : 'retry';
      fb.className = 'feedback good'; fb.textContent = 'Correct! Well done.';
      showDailySolution(q);
    } else if (set.tries === 1) {
      fb.className = 'feedback bad'; fb.textContent = 'Not quite. You have one more try.';
      $('dm-input').value = ''; $('dm-input').focus({ preventScroll: true });
    } else {
      set.done = true;
      set.results[set.pos] = 'shown';
      fb.className = 'feedback bad'; fb.textContent = 'Not quite. The answer is ' + q.answer + '. Read the worked solution below.';
      showDailySolution(q);
    }
    updateDailyMeta();
  });
  $('dm-next').addEventListener('click', function () {
    var set = daily.sets.maths;
    set.pos++;
    if (set.pos >= set.idx.length) { set.complete = true; set.ended = Date.now(); renderDaily(); }
    else showDailyQuestion();
  });
  $('dy-kind-maths').addEventListener('click', function () { daily.kind = 'maths'; renderDaily(); });
  $('dy-kind-chess').addEventListener('click', function () { daily.kind = 'chess'; renderDaily(); });

  /* copy: clipboard API, then execCommand fallback, then manual selection */
  function fallbackCopy(ta) {
    var ok = false;
    try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); ok = document.execCommand('copy'); } catch (e) { ok = false; }
    return ok;
  }
  $('dy-copy').addEventListener('click', function () {
    var ta = $('dy-text'), st = $('dy-copy-status'), text = ta.value;
    function done(ok) {
      st.className = 'feedback ' + (ok ? 'good' : 'bad');
      st.textContent = ok ? 'Copied. Paste it anywhere you like.' : 'Could not copy automatically. The text is selected: copy it yourself.';
      if (!ok) { ta.focus(); ta.select(); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(ta)); });
    } else {
      done(fallbackCopy(ta));
    }
  });

  /* native share (mobile / supported browsers); copy stays available for everyone */
  var canShare = typeof navigator.share === 'function';
  if (canShare) { $('dy-share').hidden = false; $('dy-copy').classList.remove('primary'); }
  $('dy-share').addEventListener('click', function () {
    var set = currentSet(), st = $('dy-copy-status');
    var text = $('dy-text').value;
    var title = 'Pinyin Sprouts Daily ' + (set.kind === 'maths' ? 'Maths' : 'Chess');
    try {
      navigator.share({ title: title, text: text }).then(function () {
        st.className = 'feedback good'; st.textContent = 'Shared.';
      }, function (err) {
        if (err && err.name === 'AbortError') { st.textContent = ''; return; } // user closed the share sheet
        st.className = 'feedback'; st.textContent = 'Sharing did not work. Use Copy result card instead.';
      });
    } catch (e) {
      st.className = 'feedback'; st.textContent = 'Sharing did not work. Use Copy result card instead.';
    }
  });

  /* ---------------- print this set ---------------- */
  var PGLYPH = GLYPH;
  function miniBoard(p) {
    var s = E.parseFEN(p.fen), flipped = s.turn === 'b', wrap = el('div', 'pboard');
    for (var d = 0; d < 64; d++) {
      var idx = flipped ? 63 - d : d, f = idx & 7, r = idx >> 3, pc = s.board[idx];
      var sq = el('div', 'psq ' + (((f + r) % 2 === 0) ? 'light' : 'dark'));
      if (pc) sq.appendChild(el('span', 'pc ' + (pc === pc.toUpperCase() ? 'w' : 'b'), PGLYPH[pc.toLowerCase()] + '\uFE0E'));
      wrap.appendChild(sq);
    }
    return wrap;
  }
  function goalText(p) { return p.side + ' to play. ' + (p.goal === 'mate' ? 'Checkmate in one move.' : 'Win material.'); }
  function buildPrintSheet() {
    var sheet = $('print-sheet'), title, sub = '';
    sheet.innerHTML = '';
    var mathsList = null, chessList = null;
    if (activeTab === 0) {
      mathsList = QUESTIONS.filter(function (q) { return mState.topic === 'All topics' || q.topic === mState.topic; });
      title = 'KS2 maths practice' + (mState.topic === 'All topics' ? '' : ': ' + mState.topic);
    } else if (activeTab === 1) {
      chessList = PUZZLES.slice();
      title = 'Chess puzzles';
    } else {
      var set = currentSet();
      if (set.kind === 'maths') { mathsList = set.idx.map(function (i) { return QUESTIONS[i]; }); title = 'Daily Maths challenge'; }
      else { chessList = set.idx.map(function (i) { return PUZZLES[i]; }); title = 'Daily Chess challenge'; }
      sub = 'Date: ' + set.date + ' (UTC)';
    }
    var head = el('div', 'phead');
    head.appendChild(el('h1', '', title));
    if (sub) head.appendChild(el('p', '', sub));
    head.appendChild(el('p', 'pmeta', 'Name: ______________________    Date: ______________'));
    sheet.appendChild(head);
    if (mathsList) {
      var ol = el('ol', 'pqs' + (mathsList.length > 12 ? ' two' : ''));
      mathsList.forEach(function (q) {
        var li = el('li');
        li.appendChild(el('span', 'pq', q.q));
        li.appendChild(el('span', 'pa', 'Answer: ____________________'));
        ol.appendChild(li);
      });
      sheet.appendChild(ol);
    } else {
      var grid = el('div', 'pboards' + (chessList.length > 6 ? ' many' : ''));
      chessList.forEach(function (p, i) {
        var item = el('div', 'pitem');
        item.appendChild(el('p', 'ptitle', (i + 1) + '. ' + goalText(p)));
        item.appendChild(miniBoard(p));
        item.appendChild(el('p', 'pa', 'My move: __________'));
        grid.appendChild(item);
      });
      sheet.appendChild(grid);
    }
    var foot = el('div', 'pfoot');
    var qr = document.createElement('img');
    qr.src = 'qr-practice.png';
    qr.alt = 'QR code linking to the free practice page';
    qr.className = 'pqr';
    foot.appendChild(qr);
    var ft = el('div', 'pfoottext');
    ft.appendChild(el('p', '', 'Free practice from Pinyin Sprouts: ' + LIVE_URL));
    ft.appendChild(el('p', '', 'Scan the code to play online. Printable packs: ' + SHOP_FALLBACK));
    foot.appendChild(ft);
    sheet.appendChild(foot);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-print]'), function (b) {
    b.addEventListener('click', function () { buildPrintSheet(); window.print(); });
  });
  window.addEventListener('beforeprint', buildPrintSheet);
})();
