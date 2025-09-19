(() => {
  'use strict';

  // 60進→10進 変換のコア関数群
  function parseTimeLike(input) {
    // 受け入れる例:
    // - "1:30" → 1時間30分
    // - "02:15:30" → 2時間15分30秒
    // - "90" → 90分
    // - "1時間30分" / "1h30m" / "90分" など簡易的に対応
    if (input == null) return null;
    const raw = String(input).trim();
    if (!raw) return null;

    // 「時間」「分」「秒」や h m s をスペースにして抽出
    const normalized = raw
      .replace(/[：:]/g, ':')
      // 語としての置換（順序重要: "時間" を先に処理）
      .replace(/時間/gi, 'h')
      .replace(/時/gi, 'h')
      .replace(/分/gi, 'm')
      .replace(/秒/gi, 's')
      .replace(/\s+/g, '')
      .toLowerCase();

    // フル指定 h m s
    const hmsMatch = normalized.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
      const h = Number(hmsMatch[1] || 0);
      const m = Number(hmsMatch[2] || 0);
      const s = Number(hmsMatch[3] || 0);
      return { hours: h, minutes: m, seconds: s };
    }

    // コロン区切り hh:mm[:ss]
    if (/^\d{1,3}(:\d{1,2}){1,2}$/.test(normalized)) {
      const parts = normalized.split(':').map(n => Number(n));
      const [h, m, s] = [parts[0] || 0, parts[1] || 0, parts[2] || 0];
      return { hours: h, minutes: m, seconds: s };
    }

    // 純粋な数字のみ → 分として解釈
    if (/^\d+$/.test(normalized)) {
      const m = Number(normalized);
      return { hours: 0, minutes: m, seconds: 0 };
    }

    return null; // パース不可
  }

  function toDecimalHours(h, m, s) {
    const minutes = (h * 60) + m + (s ? s / 60 : 0);
    return minutes / 60; // 小数時間
  }

  function formatDecimalHours(value, digits = 2) {
    if (!isFinite(value)) return '';
    return Number(value).toFixed(digits);
  }

  function convertOne(input, digits = 2) {
    const t = parseTimeLike(input);
    if (!t) return { ok: false, error: '入力を認識できませんでした', value: '' };
    const dec = toDecimalHours(t.hours, t.minutes, t.seconds);
    return { ok: true, value: formatDecimalHours(dec, Number(digits)) };
  }

  // UI wiring
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  const singleInput = $('#single-input');
  const singleOut = $('#single-output');
  const convertSingleBtn = $('#convert-single');
  const copySingleBtn = $('#copy-single');
  const roundingSel = $('#rounding');

  const bulkInput = $('#bulk-input');
  const bulkOutput = $('#bulk-output');
  const convertBulkBtn = $('#convert-bulk');
  const copyBulkBtn = $('#copy-bulk');
  const keepEmptyCk = $('#keep-empty');

  function doSingle() {
    const digits = Number(roundingSel.value);
    const res = convertOne(singleInput.value, digits);
    if (res.ok) {
      singleOut.textContent = res.value;
      singleOut.classList.remove('error');
    } else {
      singleOut.textContent = res.error;
      singleOut.classList.add('error');
    }
  }

  function doBulk() {
    const digits = Number(roundingSel.value);
    const keepEmpty = keepEmptyCk.checked;
    const lines = (bulkInput.value || '').split(/\r?\n/);
    const out = lines.map(line => {
      const trimmed = line.trim();
      if (!trimmed) return keepEmpty ? '' : formatDecimalHours(0, digits); // 空行→空 or 0埋め
      const res = convertOne(trimmed, digits);
      return res.ok ? res.value : '#ERR';
    });
    bulkOutput.value = out.join('\n');
  }

  function copyText(text) {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {
      // Fallback: テキストエリアを使う
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    });
  }

  convertSingleBtn.addEventListener('click', doSingle);
  roundingSel.addEventListener('change', () => { doSingle(); buildCheatSheet(); });
  singleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      doSingle();
    }
  });
  copySingleBtn.addEventListener('click', () => copyText(singleOut.textContent));

  convertBulkBtn.addEventListener('click', doBulk);
  copyBulkBtn.addEventListener('click', () => copyText(bulkOutput.value));

  // 早見表生成（1〜60分 → 小数）
  function buildCheatSheet() {
    const container = document.getElementById('cheatsheet');
    const digits = Number(roundingSel.value);
    container.innerHTML = '';
    for (let min = 1; min <= 60; min++) {
      const h = min / 60;
      const dec = formatDecimalHours(h, digits);
      const cell = document.createElement('div');
      cell.className = 'cell click';
      cell.setAttribute('role', 'button');
      cell.tabIndex = 0;
      cell.title = `${min}分 = ${dec}時間（クリックでコピー）`;
      cell.innerHTML = `
        <h3>${min} 分</h3>
        <div class="value">= ${dec} 時間</div>
        <div class="hint small">クリックで小数時間をコピー</div>
      `;
      const onActivate = () => {
        copyText(dec);
        // 単体変換欄にも反映（min分として）
        singleInput.value = `${min}`; // 分入力
        doSingle();
        cell.classList.add('copied');
        setTimeout(() => cell.classList.remove('copied'), 600);
      };
      cell.addEventListener('click', onActivate);
      cell.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate();
        }
      });
      container.appendChild(cell);
    }
  }

  buildCheatSheet();
})();
