/** Extra ranges not covered by CodeMirror's language-aware built-in folders. */
const hasType = (token, type) => String(token?.type || '').split(/\s+/).includes(type);
const pos = (line, ch) => ({line, ch});
const leading = text => text.match(/^\s*/)[0].length;

// Python's mode uses a string tokenizer for triple-quoted strings. Checking the
// actual mode state prevents mistaking a closing quote, quoted #, or an
// unterminated string for the start of a documentation block.
function pythonStringRange(cm, line) {
  const first = cm.getLine(line);
  const opening = /^(\s*)(?:[rub]{1,2})?("""|''')/i.exec(first);
  if (!opening) return;
  const [, indent, delimiter] = opening;
  const token = cm.getTokenAt(pos(line, opening[0].length), true);
  if (!hasType(token, 'string') || (line > cm.firstLine() &&
    cm.getStateAfter(line - 1, true)?.tokenize?.isString) ||
    !cm.getStateAfter(line, true)?.tokenize?.isString) return;
  for (let end = line + 1; end <= cm.lastLine(); end++) {
    if (cm.getStateAfter(end, true)?.tokenize?.isString) continue;
    const closing = cm.getLineTokens(end, true).find(t =>
      hasType(t, 'string') && t.string.endsWith(delimiter));
    if (closing) return {from:pos(line, indent.length), to:pos(end, closing.end)};
    return;
  }
}

function commentBlockRange(cm, line, prefix) {
  if (!prefix) return;
  function commentAt(n) {
    if (n < cm.firstLine() || n > cm.lastLine()) return null;
    const text = cm.getLine(n), start = leading(text);
    if (!text.slice(start).startsWith(prefix) || /\b(?:TODO|FIXME)\b/i.test(text) ||
      !hasType(cm.getTokenAt(pos(n, start + 1), true), 'comment')) return null;
    return start;
  }
  const start = commentAt(line);
  if (start === null || commentAt(line - 1) === start) return;
  let end = line;
  while (commentAt(end + 1) === start) end++;
  if (end > line) return {from:pos(line, start), to:pos(end, cm.getLine(end).length)};
}

export function documentationRange(cm, start) {
  const mode = cm.getModeAt(start);
  return (mode.name === 'python' && pythonStringRange(cm, start.line)) ||
    commentBlockRange(cm, start.line, mode.lineComment) || undefined;
}

/**
 * Summarize a validated documentation fold without changing its source range.
 * A single-line quote-only opener uses the first nonblank description instead.
 */
export function documentationFoldPreview(cm, from, to) {
  const first = cm.getLine(from.line).slice(from.ch).trimEnd();
  const quoted = /^((?:[rub]{1,2})?)("""|''')/i.exec(first);
  if (quoted) {
    const [opening,,delimiter] = quoted;
    let summary = first.slice(opening.length).trim();
    for (let line = from.line + 1; !summary && line <= to.line; line++) {
      // The range ends at the closing delimiter, not any trailing code.
      const part = line === to.line
        ? cm.getLine(line).slice(0, to.ch - delimiter.length)
        : cm.getLine(line);
      summary = part.trim();
    }
    return opening + summary + '…' + delimiter;
  }

  const prefix = cm.getModeAt(from).lineComment;
  if (!prefix) return first + '…';
  let summary = first;
  for (let line = from.line + 1; summary.slice(prefix.length).trim() === '' && line <= to.line; line++) {
    const candidate = cm.getLine(line).trim();
    if (candidate.slice(prefix.length).trim()) summary = candidate;
  }
  return summary + '…';
}

// Keep native indentation/brace/tag and block-comment helpers for code. Avoid
// indent-fold on lines inside Python multiline strings or comments.
export function editorFoldRange(cm, start, nativeFold) {
  const documentation = documentationRange(cm, start);
  if (documentation) return documentation;
  const text = cm.getLine(start.line);
  const token = cm.getTokenAt(pos(start.line, Math.min(leading(text) + 1, text.length)), true);
  if (cm.getModeAt(start).name === 'python' &&
    (hasType(token, 'string') || hasType(token, 'comment'))) return;
  return nativeFold(cm, start);
}
