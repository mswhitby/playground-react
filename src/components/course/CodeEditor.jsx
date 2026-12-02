import { useEffect, useRef } from 'react';
import CodeMirror from 'codemirror';
import 'codemirror/lib/codemirror.css';
import 'codemirror/mode/python/python.js';
import 'codemirror/mode/javascript/javascript.js';
import 'codemirror/mode/clike/clike.js';
import 'codemirror/mode/xml/xml.js';
import 'codemirror/mode/css/css.js';
import 'codemirror/mode/htmlmixed/htmlmixed.js';
import 'codemirror/addon/edit/closebrackets.js';
import 'codemirror/addon/edit/matchbrackets.js';
import 'codemirror/addon/hint/show-hint.js';
import 'codemirror/addon/hint/anyword-hint.js';
import 'codemirror/addon/hint/show-hint.css';
import 'codemirror/addon/fold/foldcode.js';
import 'codemirror/addon/fold/foldgutter.js';
import 'codemirror/addon/fold/foldgutter.css';
import 'codemirror/addon/fold/indent-fold.js';
import 'codemirror/addon/fold/brace-fold.js';
import 'codemirror/addon/fold/comment-fold.js';
import 'codemirror/addon/fold/xml-fold.js';
import { documentationRange, documentationFoldPreview, editorFoldRange } from '../../lib/editorFolding.js';

export function modeForLanguage(language) {
  if (language === 'python') return 'python';
  if (language === 'csharp') return 'text/x-csharp';
  if (language === 'java') return 'text/x-java';
  if (language === 'jsx') return { name: 'javascript', jsx: true };
  if (language === 'javascript') return 'javascript';
  if (language === 'html') return 'htmlmixed';
  if (language === 'css') return 'css';
  return 'text/plain';
}

function clearFolds(editor) {
  editor.operation(() => editor.getAllMarks().filter(mark => mark.__isFold).forEach(mark => mark.clear()));
}

function gutterIndicator(folded) {
  const indicator = document.createElement('div');
  indicator.className = folded ? 'CodeMirror-foldgutter-folded' : 'CodeMirror-foldgutter-open';
  indicator.title = (folded ? 'Expand' : 'Collapse') + ' block (Ctrl+Q on its first line)';
  indicator.setAttribute('aria-hidden', 'true');
  return indicator;
}

/** Bundle the same CodeMirror 5 editor family used by the published Playground. */
export default function CodeEditor({ value, onChange, language, starter, starterFolds, foldReset }) {
  const inputRef = useRef(null);
  const editorRef = useRef(null);
  const changeRef = useRef(onChange);
  const foldConfig = useRef({starter,starterFolds});
  foldConfig.current = {starter,starterFolds};
  function foldStarter(editor) {
    const {starter,starterFolds} = foldConfig.current;
    if (!starterFolds?.length || editor.getValue() !== starter) return;
    editor.operation(() => {
      clearFolds(editor);
      // Use precisely the same native fold mechanism as the gutter. Catalog
      // ranges are only an initial policy; subsequent ranges follow live text.
      starterFolds.forEach(({start,end}) => {
        const at = CodeMirror.Pos(start, 0);
        const range = documentationRange(editor, at);
        if (range?.from.line === start && range.to.line === end)
          editor.foldCode(at, null, 'fold');
      });
    });
  }
  changeRef.current = onChange;

  useEffect(() => {
    const editor = CodeMirror.fromTextArea(inputRef.current, {
      mode: modeForLanguage(language),
      lineNumbers: true,
      gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
      foldGutter: {
        indicatorOpen: gutterIndicator(false),
        indicatorFolded: gutterIndicator(true)
      },
      foldOptions: {
        minFoldSize: 1,
        rangeFinder: (cm, start) => editorFoldRange(cm, start, CodeMirror.fold.auto),
        widget(from, to) {
          const docs = documentationRange(editor, CodeMirror.Pos(from.line, 0));
          const isDocumentation = docs?.from.ch === from.ch && docs?.to.line === to.line &&
            docs?.to.ch === to.ch;
          const widget = document.createElement('button');
          const count = to.line - from.line + 1;
          widget.type = 'button';
          widget.className = 'editor-fold-widget';
          const preview = isDocumentation ? documentationFoldPreview(editor, from, to) : '';
          widget.textContent = preview || '… (' + count + ' lines)';
          if (isDocumentation) widget.classList.add('editor-fold-preview');
          widget.title = (isDocumentation ? 'Expand documentation' : 'Expand folded code') + ' (' + count + ' lines)';
          widget.setAttribute('aria-label', widget.title + (preview ? ': ' + preview : ''));
          return widget;
        }
      },
      lineWrapping: false,
      indentUnit: 4,
      tabSize: 4,
      indentWithTabs: false,
      smartIndent: true,
      electricChars: true,
      autoCloseBrackets: true,
      matchBrackets: true,
      showCursorWhenSelecting: true,
      extraKeys: {
        Tab(cm) {
          if (cm.somethingSelected()) cm.execCommand('indentMore');
          else {
            const spaces = cm.getOption('indentUnit') - (cm.getCursor().ch % cm.getOption('indentUnit'));
            cm.replaceSelection(' '.repeat(spaces), 'end');
          }
        },
        'Shift-Tab': cm => cm.execCommand('indentLess'),
        'Ctrl-Space': cm => cm.showHint({ hint: CodeMirror.hint.anyword, completeSingle: false }),
        'Ctrl-Q': cm => cm.execCommand('toggleFold'),
      }
    });
    editor.getInputField().setAttribute('aria-label', 'Code editor');
    editor.getInputField().setAttribute('aria-keyshortcuts', 'Control+Q');
    // CodeMirror's native placeholder responds to mousedown. Keyboard and
    // assistive technology activation generate click instead; forward it to
    // the native handler rather than editing source or keeping a second marker.
    const wrapper = editor.getWrapperElement();
    const keyboardExpand = event => {
      const button = event.target.closest?.('.editor-fold-widget');
      if (!button || event.detail !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      button.dispatchEvent(new MouseEvent('mousedown', {bubbles:true,cancelable:true}));
      editor.focus();
    };
    wrapper.addEventListener('click', keyboardExpand);
    editor.on('change', cm => changeRef.current?.(cm.getValue()));
    editorRef.current = editor;
    foldStarter(editor);
    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => editor.refresh()) : null;
    observer?.observe(editor.getWrapperElement());
    return () => {
      observer?.disconnect();
      wrapper.removeEventListener('click', keyboardExpand);
      editor.setOption('foldGutter', false);
      clearFolds(editor);
      editor.toTextArea();
      editorRef.current = null;
    };
  }, [language]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.getValue() !== value) {
      const cursor = editor.getCursor();
      clearFolds(editor);
      editor.setValue(value ?? '');
      editor.setCursor(cursor);
      foldStarter(editor);
    }
  }, [value]);

  useEffect(() => {
    if (foldReset && editorRef.current) foldStarter(editorRef.current);
  }, [foldReset]);

  return <div className="code-editor-wrap">
    <textarea ref={inputRef} aria-label="Code editor" defaultValue={value} spellCheck={false}/>
  </div>;
}

