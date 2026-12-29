'use strict';

/*
 * テスト版専用：思考記録画面内の文字色テスト
 *
 * ・実際の思考記録や DiaryDB は読み書きしません。
 * ・架空の文章を、テスト専用の localStorage に保存します。
 */
(() => {
  const TEST_HOST = 'kokoro-test-hirokane.github.io';
  const TEST_PATH = '/kokoro-color-test/';
  const TEST_KEY = 'kokoro_color_sandbox_sample_v1';

  // テスト用URL以外では動かさない
  if (
    location.hostname !== TEST_HOST ||
    !location.pathname.startsWith(TEST_PATH)
  ) {
    console.error('文字色テスト：テスト用URLではないため、起動しません');
    return;
  }

  function initColorSandbox() {
    if (document.getElementById('color-sandbox')) return;

    const originalField = document.getElementById('thought-event-1');

    if (!originalField) {
      console.error('文字色テスト：出来事①の欄が見つかりません');
      return;
    }

    const panel = document.createElement('section');
    panel.id = 'color-sandbox';

    panel.innerHTML = `
      <h3>🧪 文字色テスト専用欄</h3>

      <p>
        架空の文章だけを入力してください。
        実際の出来事①とは別の欄です。
      </p>

      <div
        id="color-sandbox-editor"
        class="color-sandbox-editor"
        contenteditable="true"
        role="textbox"
        aria-label="文字色テスト用の入力欄"
        aria-multiline="true"
      ></div>

      <div class="color-sandbox-buttons">
        <button type="button" data-color="red">🔴 赤</button>
        <button type="button" data-color="blue">🔵 青</button>
        <button type="button" data-color="normal">標準色</button>
      </div>

      <div class="color-sandbox-buttons">
        <button type="button" id="color-sandbox-save">💾 テスト保存</button>
        <button type="button" id="color-sandbox-load">📂 テスト読込</button>
      </div>

      <p id="color-sandbox-status" aria-live="polite"></p>
    `;

    // 実際の出来事①の入力欄の下に、別のテスト欄を置く
    originalField.insertAdjacentElement('afterend', panel);

    const style = document.createElement('style');
    style.textContent = `
      #color-sandbox {
        margin: 18px 0;
        padding: 14px;
        border: 2px dashed #8062ad;
        border-radius: 12px;
        background: var(--color-surface, #fff);
        color: var(--color-text, #222);
      }

      #color-sandbox h3 {
        margin: 0 0 8px;
        font-size: 16px;
      }

      #color-sandbox p {
        font-size: 13px;
      }

      .color-sandbox-editor {
        min-height: 130px;
        padding: 12px;
        border: 1px solid var(--color-border, #aaa);
        border-radius: 8px;
        background: var(--color-surface, #fff);
        color: var(--color-text, #222);
        font-size: 16px;
        line-height: 1.6;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      .color-sandbox-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
      }

      .color-sandbox-buttons button {
        min-height: 44px;
        padding: 8px 12px;
        border: 1px solid var(--color-border, #aaa);
        border-radius: 8px;
        background: var(--color-surface-alt, #eee);
        color: var(--color-text, #222);
        font-size: 14px;
      }

      #color-sandbox-status {
        min-height: 1.5em;
        margin: 10px 0 0;
        font-weight: bold;
      }

      #color-sandbox-editor [data-test-color="red"] {
        color: #b42318;
      }

      #color-sandbox-editor [data-test-color="blue"] {
        color: #175cd3;
      }

      #color-sandbox-editor [data-test-color="normal"] {
        color: var(--color-text, #222);
      }

      @media (prefers-color-scheme: dark) {
        #color-sandbox-editor [data-test-color="red"] {
          color: #ff9b94;
        }

        #color-sandbox-editor [data-test-color="blue"] {
          color: #8ab8ff;
        }
      }
    `;
    document.head.appendChild(style);

    const editor = document.getElementById('color-sandbox-editor');
    const status = document.getElementById('color-sandbox-status');

    let selectedRange = null;
    let composing = false;

    editor.textContent = '今日は、相手の話を落ち着いて聞けた。';

    function say(message) {
      status.textContent = message;
    }

    // テスト欄の中で選択した範囲だけを覚える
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

    panel.querySelectorAll('button[data-color]').forEach((button) => {
      // ボタン操作時に、選択範囲が外れるのを抑える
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
          say('先にテスト欄の文字を長押しして選択してください。');
          return;
        }

        const colors = {
          red: '#b42318',
          blue: '#175cd3',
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
          colors[button.dataset.color]
        );

        selectedRange = null;

        say(
          changed
            ? '色を変更しました。まだテスト保存していません。'
            : '色を変更できませんでした。'
        );
      });
    });

    /*
     * ブラウザが付けた色を、保存用の名前に変換します。
     * 赤・青以外の直接指定は標準色として扱います。
     */
    function colorName(element) {
      const value = (
        element.style.color ||
        element.getAttribute('color') ||
        ''
      ).replace(/\s/g, '').toLowerCase();

      if (value && value !== 'inherit') {
        if ([
          'red',
          '#b42318',
          '#ff9b94',
          'rgb(180,35,24)',
          'rgb(255,155,148)'
        ].includes(value)) {
          return 'red';
        }

        if ([
          'blue',
          '#175cd3',
          '#8ab8ff',
          'rgb(23,92,211)',
          'rgb(138,184,255)'
        ].includes(value)) {
          return 'blue';
        }

        return 'normal';
      }

      const saved = element.dataset.testColor;

      return ['red', 'blue', 'normal'].includes(saved) ? saved : '';
    }

    /*
     * HTMLをそのまま保存せず、文字・改行・色だけに変換します。
     */
    function encodeNode(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        return { type: 'text', value: node.data };
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return null;

      if (node.tagName === 'BR') {
        return { type: 'break' };
      }

      const children = Array.from(node.childNodes)
        .map(encodeNode)
        .filter(Boolean);

      return {
        type: node.tagName === 'DIV' || node.tagName === 'P'
          ? 'block'
          : 'inline',
        color: colorName(node),
        children
      };
    }

    /*
     * 保存したデータから、安全な要素だけを作り直します。
     */
    function decodeNode(data) {
      if (!data || typeof data !== 'object') {
        return document.createTextNode('');
      }

      if (data.type === 'text') {
        return document.createTextNode(String(data.value || ''));
      }

      if (data.type === 'break') {
        return document.createElement('br');
      }

      const element = document.createElement(
        data.type === 'block' ? 'div' : 'span'
      );

      if (['red', 'blue', 'normal'].includes(data.color)) {
        element.dataset.testColor = data.color;
      }

      const children = Array.isArray(data.children)
        ? data.children
        : [];

      children.forEach((child) => {
        element.appendChild(decodeNode(child));
      });

      return element;
    }

    document
      .getElementById('color-sandbox-save')
      .addEventListener('click', () => {
        try {
          const tree = Array.from(editor.childNodes)
            .map(encodeNode)
            .filter(Boolean);

          localStorage.setItem(TEST_KEY, JSON.stringify(tree));
          say('テスト保存しました。');
        } catch (err) {
          console.error('文字色テスト保存エラー', err);
          say('テスト保存に失敗しました。');
        }
      });

    document
      .getElementById('color-sandbox-load')
      .addEventListener('click', () => {
        if (!confirm('テスト欄を、保存したテスト内容に置き換えますか？')) {
          return;
        }

        try {
          const saved = localStorage.getItem(TEST_KEY);

          if (!saved) {
            say('保存されたテスト内容はありません。');
            return;
          }

          const tree = JSON.parse(saved);

          if (!Array.isArray(tree)) {
            throw new Error('テストデータの形式が不正です');
          }

          editor.replaceChildren(...tree.map(decodeNode));
          selectedRange = null;
          say('保存したテスト内容を読み込みました。');
        } catch (err) {
          console.error('文字色テスト読込エラー', err);
          say('テスト内容を読み込めませんでした。');
        }
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initColorSandbox, {
      once: true
    });
  } else {
    initColorSandbox();
  }
})();
