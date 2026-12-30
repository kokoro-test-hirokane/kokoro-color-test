'use strict';

/*
 * テスト版専用：出来事①の文字色
 *
 * ・本番サイトでは動作しません。
 * ・出来事②③と先生の助言の入力欄は変更しません。
 * ・本文は通常の文字列として残し、色情報を別に保存します。
 */
(() => {
  const TEST_HOST = 'kokoro-test-hirokane.github.io';
  const TEST_PATH = '/kokoro-color-test/';

  if (
    location.hostname !== TEST_HOST ||
    !location.pathname.startsWith(TEST_PATH)
  ) {
    console.error('文字色テスト：テスト用URLではないため停止しました');
    return;
  }

  if (
    typeof setEpisodesToForm !== 'function' ||
    typeof getEpisodesFromForm !== 'function'
  ) {
    console.error('文字色テスト：既存の思考記録関数が見つかりません');
    return;
  }

  const field = document.getElementById('thought-event-1');

  if (!field) {
    console.error('文字色テスト：出来事①の入力欄が見つかりません');
    return;
  }

  if (document.getElementById('episode-one-test-editor')) return;

  const originalSetEpisodesToForm = setEpisodesToForm;
  const originalGetEpisodesFromForm = getEpisodesFromForm;

  let selectedRange = null;
  let composing = false;
  let unsupportedStoredColors = false;

  const panel = document.createElement('div');
  panel.id = 'episode-one-test-panel';

  panel.innerHTML = `
    <p class="episode-one-test-note">
      🧪 テスト版：文字を選んで色を指定してください。
    </p>

    <div
      id="episode-one-test-editor"
      class="episode-one-test-editor"
      contenteditable="true"
      role="textbox"
      aria-label="出来事1"
      aria-multiline="true"
    ></div>

    <div class="episode-one-test-buttons">
      <button type="button" data-test-pick="red">🔴 赤</button>
      <button type="button" data-test-pick="blue">🔵 青</button>
      <button type="button" data-test-pick="normal">標準色</button>
    </div>

    <p id="episode-one-test-status" aria-live="polite"></p>
  `;

  field.insertAdjacentElement('afterend', panel);

  const editor = document.getElementById('episode-one-test-editor');
  const status = document.getElementById('episode-one-test-status');

  const style = document.createElement('style');

  style.textContent = `
    .episode-one-test-note,
    #episode-one-test-status {
      margin: 8px 0;
      font-size: 13px;
      color: var(--color-text-sub, #666);
    }

    .episode-one-test-editor {
      box-sizing: border-box;
      width: 100%;
      min-height: 150px;
      padding: 13px 14px;
      border: 1px solid var(--color-border, #aaa);
      border-radius: var(--radius-md, 10px);
      background: var(--color-surface, #fff);
      color: var(--color-text, #222);
      font-size: 16px;
      line-height: 1.6;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .episode-one-test-editor:focus {
      outline: 2px solid var(--color-primary, #4a7c6f);
      outline-offset: 1px;
    }

    .episode-one-test-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 10px;
    }

    .episode-one-test-buttons button {
      min-height: 44px;
      padding: 8px 12px;
      border: 1px solid var(--color-border, #aaa);
      border-radius: 8px;
      background: var(--color-surface-alt, #eee);
      color: var(--color-text, #222);
      font-size: 14px;
    }

    #episode-one-test-editor [data-color-kind="red"] {
      color: #b42318;
    }

    #episode-one-test-editor [data-color-kind="blue"] {
      color: #175cd3;
    }

    #episode-one-test-editor [data-color-kind="normal"] {
      color: var(--color-text, #222);
    }

    @media (prefers-color-scheme: dark) {
      #episode-one-test-editor [data-color-kind="red"] {
        color: #ff9b94;
      }

      #episode-one-test-editor [data-color-kind="blue"] {
        color: #8ab8ff;
      }
    }
  `;

  document.head.appendChild(style);

  /*
   * 元のtextareaは既存の処理との連携用に残します。
   * 見えない必須欄でブラウザの入力チェックが止まらないようにします。
   * 空欄チェックは既存のJavaScript側で行います。
   */
  field.required = false;
  field.hidden = true;

  function say(message) {
    status.textContent = message;
  }

  function fail(message) {
    say(message);

    if (typeof showToast === 'function') {
      showToast(message, 5000);
    }

    throw new Error(message);
  }

  /*
   * テストで使う赤・青・標準色だけを読み取ります。
   */
  function readColor(element) {
    const direct = (
      element.style.color ||
      element.getAttribute('color') ||
      ''
    ).replace(/\s/g, '').toLowerCase();

    if (direct && direct !== 'inherit') {
      if ([
        'red',
        '#b42318',
        '#ff9b94',
        'rgb(180,35,24)',
        'rgb(255,155,148)'
      ].includes(direct)) {
        return 'red';
      }

      if ([
        'blue',
        '#175cd3',
        '#8ab8ff',
        'rgb(23,92,211)',
        'rgb(138,184,255)'
      ].includes(direct)) {
        return 'blue';
      }

      return 'normal';
    }

    const saved = element.dataset.colorKind;

    return ['red', 'blue', 'normal'].includes(saved)
      ? saved
      : '';
  }

  /*
   * HTMLをそのまま保存せず、文字・改行・色の情報に変換します。
   */
  function encodeNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return {
        type: 'text',
        value: node.data
      };
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      throw new Error('未対応の入力形式があります');
    }

    if (node.tagName === 'BR') {
      return { type: 'break' };
    }

    const allowed = [
      'DIV', 'P', 'SPAN', 'FONT',
      'B', 'STRONG', 'I', 'EM', 'U'
    ];

    if (!allowed.includes(node.tagName)) {
      throw new Error(`未対応の要素です: ${node.tagName}`);
    }

    return {
      type: node.tagName === 'DIV' || node.tagName === 'P'
        ? 'block'
        : 'inline',
      color: readColor(node),
      children: Array.from(node.childNodes).map(encodeNode)
    };
  }

  /*
   * 保存データから、文字と許可した色だけを画面に作り直します。
   */
  function decodeNode(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('色情報の形式が不正です');
    }

    if (data.type === 'text') {
      if (typeof data.value !== 'string') {
        throw new Error('文章データの形式が不正です');
      }

      return document.createTextNode(data.value);
    }

    if (data.type === 'break') {
      return document.createElement('br');
    }

    if (data.type !== 'block' && data.type !== 'inline') {
      throw new Error('色情報に未対応の要素があります');
    }

    if (!Array.isArray(data.children)) {
      throw new Error('色情報の子要素が不正です');
    }

    const element = document.createElement(
      data.type === 'block' ? 'div' : 'span'
    );

    if (['red', 'blue', 'normal'].includes(data.color)) {
      element.dataset.colorKind = data.color;
    }

    data.children.forEach((child) => {
      element.appendChild(decodeNode(child));
    });

    return element;
  }

  function decodeNodes(nodes) {
    if (!Array.isArray(nodes)) {
      throw new Error('色情報の形式が不正です');
    }

    return nodes.map(decodeNode);
  }

  /*
   * 保存前に、作り直した画面の本文が元の本文と一致するか確認します。
   * 一致しない場合は、黙って保存せずに止めます。
   */
  function buildSafeSnapshot() {
    const originalText = editor.innerText;
    const nodes = Array.from(editor.childNodes).map(encodeNode);

    const mirror = document.createElement('div');
    mirror.className = 'episode-one-test-editor';

    mirror.style.position = 'fixed';
    mirror.style.left = '-10000px';
    mirror.style.top = '0';
    mirror.style.opacity = '0';
    mirror.style.pointerEvents = 'none';
    mirror.style.width = `${editor.getBoundingClientRect().width}px`;

    mirror.append(...decodeNodes(nodes));
    document.body.appendChild(mirror);

    let restoredText;

    try {
      restoredText = mirror.innerText;
    } finally {
      mirror.remove();
    }

    if (restoredText !== originalText) {
      throw new Error(
        '改行または文章を同じ形で読み戻せないため、保存を中止しました'
      );
    }

    return {
      text: originalText,
      nodes
    };
  }

  function renderPlainText(text) {
    editor.replaceChildren(
      document.createTextNode(String(text || ''))
    );
  }

  /*
   * 旧記録は色なしで表示します。
   * 今回と異なる形式の色情報がある場合は、上書き保存を止めます。
   */
  function showEpisode(episode) {
    const text = String((episode && episode.event) || '');
    const stored = episode && episode.eventColors;

    unsupportedStoredColors = false;
    selectedRange = null;
    say('');

    if (!Array.isArray(stored) || stored.length === 0) {
      renderPlainText(text);
      return;
    }

    const saved = stored[0];

    if (
      stored.length !== 1 ||
      !saved ||
      saved.format !== 'safe-tree-v1' ||
      typeof saved.text !== 'string' ||
      !Array.isArray(saved.nodes) ||
      saved.text.trim() !== text
    ) {
      unsupportedStoredColors = true;
      renderPlainText(text);
      say('未対応の色情報があるため、この記録の保存を停止します。');
      return;
    }

    try {
      editor.replaceChildren(...decodeNodes(saved.nodes));
    } catch (err) {
      unsupportedStoredColors = true;
      renderPlainText(text);
      console.error('色情報を開けませんでした', err);
      say('色情報を開けないため、この記録の保存を停止します。');
    }
  }

  /*
   * 文字を選択した範囲を覚えます。
   */
  document.addEventListener('selectionchange', () => {
    const selection = window.getSelection();

    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);

    if (
      !range.collapsed &&
      editor.contains(range.startContainer) &&
      editor.contains(range.endContainer)
    ) {
      selectedRange = range.cloneRange();
    }
  });

  editor.addEventListener('input', () => {
    selectedRange = null;
  });

  editor.addEventListener('compositionstart', () => {
    composing = true;
  });

  editor.addEventListener('compositionend', () => {
    composing = false;
  });

  /*
   * テストでは、貼り付け元のHTMLや書式を持ち込まず、
   * 文字だけを入力します。
   */
  editor.addEventListener('paste', (event) => {
    event.preventDefault();

    const text = event.clipboardData
      ? event.clipboardData.getData('text/plain')
      : '';

    if (!text) {
      say('貼り付ける文章を取得できませんでした。');
      return;
    }

    const inserted = document.execCommand('insertText', false, text);

    if (!inserted) {
      say('貼り付けできませんでした。操作結果を教えてください。');
    }
  });

  editor.addEventListener('drop', (event) => {
    event.preventDefault();
    say('このテストではドラッグ＆ドロップを使えません。');
  });

  panel.querySelectorAll('[data-test-pick]').forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
    });

    button.addEventListener('click', () => {
      if (composing) {
        say('日本語変換を確定してから色を選んでください。');
        return;
      }

      if (
        !selectedRange ||
        selectedRange.collapsed ||
        !editor.contains(selectedRange.startContainer) ||
        !editor.contains(selectedRange.endContainer)
      ) {
        say('先に出来事①の文字を長押しして選択してください。');
        return;
      }

      const isDark = window.matchMedia(
        '(prefers-color-scheme: dark)'
      ).matches;

      const colors = {
        red: isDark ? '#ff9b94' : '#b42318',
        blue: isDark ? '#8ab8ff' : '#175cd3',
        normal: getComputedStyle(editor).color
      };

      editor.focus();

      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(selectedRange);

      document.execCommand('styleWithCSS', false, true);

      const changed = document.execCommand(
        'foreColor',
        false,
        colors[button.dataset.testPick]
      );

      selectedRange = null;

      say(
        changed
          ? '色を変更しました。記録はまだ保存されていません。'
          : '色を変更できませんでした。'
      );
    });
  });

  /*
   * 思考記録の新規・編集画面を開く処理につなぎます。
   */
  setEpisodesToForm = function (episodes) {
    const result = originalSetEpisodesToForm(episodes);

    const first = Array.isArray(episodes) && episodes[0]
      ? episodes[0]
      : { event: '' };

    showEpisode(first);
    return result;
  };

  /*
   * 保存、出来事の追加・削除の処理につなぎます。
   * 出来事①以外は、既存の処理が返した内容をそのまま使います。
   */
  getEpisodesFromForm = function () {
    if (composing) {
      fail('日本語変換を確定してから保存・追加してください。');
    }

    if (unsupportedStoredColors) {
      fail('未対応の色情報があるため、保存を中止しました。');
    }

    let snapshot;

    try {
      snapshot = buildSafeSnapshot();
    } catch (err) {
      console.error('文字色テスト：保存前の確認に失敗', err);
      fail('文章または改行を確認できないため、保存を中止しました。');
    }

    // 既存の処理が読むtextareaにも、文字列を反映します
    field.value = snapshot.text;

    const episodes = originalGetEpisodesFromForm();

    if (!episodes[0]) {
      fail('出来事①を読み取れないため、保存を中止しました。');
    }

    episodes[0].event = snapshot.text.trim();
    episodes[0].eventColors = [{
      format: 'safe-tree-v1',
      text: snapshot.text,
      nodes: snapshot.nodes
    }];

    return episodes;
  };
})();
