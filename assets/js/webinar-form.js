/*
 * CAREECON+ パートナーLP：オンライン説明会の申込フォーム（/webinar/）→ Googleフォーム連携
 *
 * 資料請求フォーム（form-submit.js）とは別のGoogleフォームに送ります（回答が混ざらないようにするため）。
 *
 * 【設定方法】下の CONFIG を、説明会用Googleフォームの値に書き換えてください。
 *   formUrl : 送信先URL（…/forms/d/e/＜フォームID＞/formResponse）
 *   entries : 各質問の entry.数字（「事前入力したURLを取得」で確認できます）
 *   session : 日程を選ばせる場合のみ。選択肢の文言は content/webinar.json の label と一字一句同じにすること
 *   department / position : 部署名（任意）・役職（必須）の質問
 *
 * 送信の成否はブラウザ側では判定できません（通信エラー時のみエラー表示）。
 * 受信確認は、Googleフォームの「回答」タブ／スプレッドシートで行ってください。
 */
(function () {
  'use strict';

  var CONFIG = {
    formUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSeSJU9mdGzuYi5VJpJcBYmpn4WV6N3Jo5luOCa2y8r4sFozog/formResponse',
    entries: {
      company: 'entry.891360759',   // 会社名
      department: 'entry.1027166697',// 部署名（任意）
      position: 'entry.923172360',  // 役職
      name: 'entry.721237079',      // お名前
      email: 'entry.1898201693',     // メールアドレス
      phone: 'entry.144224815',     // 電話番号
      session: 'entry.1777074776',   // 参加希望日程（日程選択を使う場合のみ）
      // 受講希望日 第1〜第3候補。Googleフォームに候補日の質問（記述式）を作ったら、その entry.数字 を入れる。
      // 未設定にすると、候補日を「ご質問・ご要望」の先頭にまとめて送る
      candidate1: 'entry.1075258489',  // 受講希望日 第1候補
      candidate2: 'entry.93651421',    // 受講希望日 第2候補
      candidate3: 'entry.1030229318',  // 受講希望日 第3候補
      question: 'entry.16773318'   // ご質問・ご要望（任意）
    }
  };

  var MESSAGES = {
    notReady: '現在フォームの準備中です。恐れ入りますが、しばらくしてからお試しください。',
    required: function (label) { return label + 'を入力してください。'; },
    session: '参加希望日程を選択してください。',
    sessionClosed: '選択された日程は受付を終了しました。ほかの日程をお選びください。',
    email: 'メールアドレスの形式をご確認ください。',
    phone: '電話番号の形式をご確認ください。',
    consent: 'プライバシーポリシーへの同意が必要です。チェックを入れてください。',
    network: '送信に失敗しました。通信環境をご確認のうえ、もう一度お試しください。'
  };
  var CANDIDATE_MSG = {
    first: '受講希望日の第1候補を入力してください。',
    past: '受講希望日は、現在より先の日時を入力してください。'
  };
  var LABELS = { company: '会社名', position: '役職', name: 'お名前', email: 'メールアドレス', phone: '電話番号' };

  var CLOSED_TEXT = 'お申し込み後、担当者よりメールでご案内';

  // 開始時刻（data-start）を過ぎた日程を、表示と選択肢から除く。静的ページのため、閲覧時の時刻で判定する
  function isPast(el) {
    var t = Date.parse(el.getAttribute('data-start') || '');
    return !isNaN(t) && t <= Date.now();
  }
  function pruneSessions() {
    var els = document.querySelectorAll('[data-start]');
    for (var i = 0; i < els.length; i++) if (isPast(els[i])) els[i].parentNode.removeChild(els[i]);
    var dd = document.querySelector('[data-wb-dates]');
    if (dd && !dd.querySelector('span')) dd.innerHTML = '<span>' + CLOSED_TEXT + '</span>';
    var sel = document.getElementById('wb-session');
    if (sel && !sel.querySelector('option:not([disabled])')) {
      var field = sel.closest ? sel.closest('.field') : sel.parentNode;
      field.parentNode.removeChild(field);
    }
  }
  pruneSessions();

  function isConfigured(hasSession) {
    if (!/^https:\/\/docs\.google\.com\/forms\/d\/e\/[^/]+\/formResponse/.test(CONFIG.formUrl)) return false;
    return Object.keys(CONFIG.entries).every(function (k) {
      if (k === 'session' && !hasSession) return true;
      if (/^candidate\d$/.test(k)) return !CONFIG.entries[k] || /^entry\.\d+$/.test(CONFIG.entries[k]); // 任意。未設定なら質問欄にまとめる
      if (k === 'question') return !hasCandidates() || /^entry\.\d+$/.test(CONFIG.entries.question) || /^entry\.\d+$/.test(CONFIG.entries.candidate1 || ''); // 任意項目。候補日をまとめて送るときは必要
      return /^entry\.\d+$/.test(CONFIG.entries[k]);
    });
  }

  var WEEK = ['日', '月', '火', '水', '木', '金', '土'];
  // datetime-local の値（2026-12-15T14:00）を「12月15日（火）14:00〜」の形にする
  function formatCandidate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value || '');
    if (!m) return '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return (+m[2]) + '月' + (+m[3]) + '日（' + WEEK[d.getDay()] + '）' + m[4] + ':' + m[5] + '〜';
  }
  function candidateTime(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN;
  }
  // 候補日の入力欄に、いまより先の日時しか選べないよう min を設定する（閲覧時の時刻）
  function setCandidateMin() {
    var els = document.querySelectorAll('[data-candidate]');
    if (!els.length) return;
    var n = new Date();
    var pad = function (x) { return (x < 10 ? '0' : '') + x; };
    var min = n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate()) + 'T' + pad(n.getHours()) + ':' + pad(n.getMinutes());
    for (var i = 0; i < els.length; i++) els[i].setAttribute('min', min);
  }
  setCandidateMin();

  function collect(form) {
    var v = {};
    ['candidate1', 'candidate2', 'candidate3'].forEach(function (k) {
      var el = form.elements[k];
      v[k] = el ? formatCandidate(el.value) : '';
      v[k + 'Raw'] = el ? String(el.value || '') : '';
    });
    ['company', 'department', 'position', 'name', 'email', 'phone', 'session', 'question'].forEach(function (k) {
      var el = form.elements[k];
      v[k] = el ? String(el.value || '').trim() : '';
    });
    return v;
  }

  function validate(v, hasSession) {
    var order = ['company', 'position', 'name', 'email', 'phone'];
    for (var i = 0; i < order.length; i++) if (!v[order[i]]) return MESSAGES.required(LABELS[order[i]]);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return MESSAGES.email;
    var digits = v.phone.replace(/[^0-9０-９]/g, '');
    if (digits.length < 9 || digits.length > 15) return MESSAGES.phone;
    if (hasSession && !v.session) return MESSAGES.session;
    if (hasCandidates(null)) {
      if (!v.candidate1) return CANDIDATE_MSG.first;
      var keys = ['candidate1', 'candidate2', 'candidate3'];
      for (var j = 0; j < keys.length; j++) {
        if (v[keys[j] + 'Raw'] && !(candidateTime(v[keys[j] + 'Raw']) > Date.now())) return CANDIDATE_MSG.past;
      }
    }
    return null;
  }

  function hasCandidates() { return !!document.querySelector('[data-candidate]'); }

  function msgEl(form) { return form.querySelector('[data-form-msg]'); }
  function showError(form, text) { var el = msgEl(form); el.textContent = text; el.hidden = false; }
  function clearError(form) { var el = msgEl(form); if (el) el.hidden = true; }

  function setBusy(form, busy) {
    var btn = form.querySelector('button[type="submit"]');
    if (!btn) return;
    btn.disabled = busy;
    btn.style.opacity = busy ? '.6' : '';
  }

  function send(v, hasSession) {
    var body = new URLSearchParams();
    body.append(CONFIG.entries.company, v.company);
    if (v.department) body.append(CONFIG.entries.department, v.department);
    body.append(CONFIG.entries.position, v.position);
    body.append(CONFIG.entries.name, v.name);
    body.append(CONFIG.entries.email, v.email);
    body.append(CONFIG.entries.phone, v.phone);
    if (hasSession) body.append(CONFIG.entries.session, v.session);
    var cands = [v.candidate1, v.candidate2, v.candidate3];
    var separate = /^entry\.\d+$/.test(CONFIG.entries.candidate1 || '');
    var note = v.question;
    if (separate) {
      cands.forEach(function (c, i) {
        var key = CONFIG.entries['candidate' + (i + 1)];
        if (c && /^entry\.\d+$/.test(key || '')) body.append(key, c);
      });
    } else if (cands.some(Boolean)) {
      // 候補日専用の質問が未設定のときは、「ご質問・ご要望」の先頭にまとめて送る
      var lines = [];
      cands.forEach(function (c, i) { if (c) lines.push('第' + (i + 1) + '候補: ' + c); });
      note = '【受講希望日】' + lines.join(' / ') + (v.question ? '\n' + v.question : '');
    }
    if (note && /^entry\.\d+$/.test(CONFIG.entries.question)) body.append(CONFIG.entries.question, note);
    // no-cors: 応答は読めない（opaque）。通信自体が成功すれば resolve される
    return fetch(CONFIG.formUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
  }

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || !form.matches || !form.matches('form[data-webinar-form]')) return;
    e.preventDefault(); // 入力内容がURLに載るのを防ぐ
    if (form.getAttribute('data-sending') === '1') return;

    var selected = form.elements.session && form.elements.session.selectedOptions && form.elements.session.selectedOptions[0];
    if (selected && isPast(selected)) {
      pruneSessions();
      showError(form, MESSAGES.sessionClosed);
      return;
    }
    pruneSessions();
    var hasSession = !!form.elements.session;
    if (!isConfigured(hasSession)) {
      if (window.console) console.warn('[webinar-form] CONFIG が未設定です。webinar-form.js を編集してください。');
      showError(form, MESSAGES.notReady);
      return;
    }
    var v = collect(form);
    var problem = validate(v, hasSession);
    if (problem) { showError(form, problem); return; }
    var consent = form.elements.privacy_consent;
    if (!consent || !consent.checked) { showError(form, MESSAGES.consent); return; }
    clearError(form);

    form.setAttribute('data-sending', '1');
    setBusy(form, true);
    send(v, hasSession).then(function () {
      // 完了ページ（/thanks/）で GA4 の generate_lead を1回だけ送る
      try { sessionStorage.setItem('careecon_lead', 'オンライン説明会'); } catch (err) {}
      window.location.assign(new URL('../thanks/', document.baseURI).href);
    }).catch(function () {
      showError(form, MESSAGES.network);
      form.removeAttribute('data-sending');
      setBusy(form, false);
    });
  }, true);

  document.addEventListener('input', function (e) {
    if (e.target && e.target.form && e.target.form.matches('form[data-webinar-form]')) clearError(e.target.form);
  });
})();
