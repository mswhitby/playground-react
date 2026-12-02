import test from 'node:test';
import assert from 'node:assert/strict';
import {documentationRange,documentationFoldPreview,editorFoldRange} from '../src/lib/editorFolding.js';

// Minimal mode-token API fixture. The browser smoke also tests the actual
// bundled Python/C# modes, gutter, keyboard and unchanged editor source.
function editor(lines, {name='python',lineComment='#',types={},strings=[],tokens={}} = {}) {
  return {
    getModeAt:()=>({name,lineComment}),
    getLine:n=>lines[n],
    firstLine:()=>0,
    lastLine:()=>lines.length-1,
    getTokenAt:({line})=>({type:types[line] ?? (lines[line].trimStart().startsWith(lineComment) ? 'comment' : null)}),
    getStateAfter:n=>({tokenize:{isString:strings.includes(n)}}),
    getLineTokens:n=>tokens[n]??[],
  };
}
const at=line=>({line,ch:0});
const range=(a,b,c,d)=>({from:{line:a,ch:b},to:{line:c,ch:d}});

test('Python documentation is folded only from the opening line, and closing-line code stays visible',()=>{
  const cm=editor(['def demo():','    """Summary','    more','    """ # after','    pass'],{
    types:{1:'string',2:'string',3:'string'},strings:[1,2],
    tokens:{3:[{type:'string',string:'    """',end:7},{type:'comment',string:'# after',end:15}]}
  });
  assert.deepEqual(documentationRange(cm,at(1)),range(1,4,3,7));
  assert.equal(documentationRange(cm,at(2)),undefined);
  assert.equal(documentationRange(cm,at(3)),undefined);
  assert.equal(editorFoldRange(cm,at(3),()=>{throw Error('closing quote must not indent-fold')}),undefined);
});
test('single-line and unterminated triple quotes do not create folds',()=>{
  const single=editor(['"""Summary"""','pass'],{types:{0:'string'}});
  assert.equal(documentationRange(single,at(0)),undefined);
  const incomplete=editor(['"""Summary','more'],{types:{0:'string',1:'string'},strings:[0,1]});
  assert.equal(documentationRange(incomplete,at(0)),undefined);
});
test('consecutive full-line comments fold at their start, preserving TODO and FIXME cues',()=>{
  const cm=editor(['# TODO: do it','# Detail one','# Detail two','    # different indent','# FIXME: review','pass']);
  assert.deepEqual(documentationRange(cm,at(1)),range(1,0,2,12));
  for (const n of [0,2,3,4,5]) assert.equal(documentationRange(cm,at(n)),undefined);
});
test('comment blocks respect the active mode and ignore text inside a string',()=>{
  const csharp=editor(['  // Intro','  // Notes','  // TODO: finish','return;'],{name:'clike',lineComment:'//'});
  assert.deepEqual(documentationRange(csharp,at(0)),range(0,2,1,10));
  const quoted=editor(['"""','  # quoted','  # text','"""'],{types:{0:'string',1:'string',2:'string',3:'string'},strings:[0,1,2]});
  assert.equal(documentationRange(quoted,at(1)),undefined);
});
test('real code delegates to the existing language-specific fold helper',()=>{
  const python=editor(['def demo():','    pass']);
  const fallback=(cm,start)=>range(start.line,cm.getLine(start.line).length,1,8);
  assert.deepEqual(editorFoldRange(python,at(0),fallback),range(0,11,1,8));
});

test('collapsed triple-quoted documentation previews its actual opening description',()=>{
  const cm=editor(['def demo():','    """Calculate currency left after an exchange.','    more','    """ # after']);
  assert.equal(documentationFoldPreview(cm,{line:1,ch:4},{line:3,ch:7}), '"""Calculate currency left after an exchange.…"""');
});
test('quote-only openers keep their exact prefix and use the first meaningful line',()=>{
  const cm=editor(["    r'''", '    ', '    Explain <value> & text.', "    ''' # after"]);
  assert.equal(documentationFoldPreview(cm,{line:0,ch:4},{line:3,ch:7}), "r'''Explain <value> & text.…'''");
  const empty=editor(['"""','   ','""" # after']);
  assert.equal(documentationFoldPreview(empty,at(0),{line:2,ch:3}), '"""…"""');
  const closing=editor(['"""','    On the closing line.""" # after']);
  assert.equal(documentationFoldPreview(closing,at(0),{line:1,ch:closing.getLine(1).indexOf(' # after')}), '"""On the closing line.…"""');
});
test('folded comments preserve first meaningful comment text, not a generic label',()=>{
  const python=editor(['  # Student-written note', '  # more details']);
  assert.equal(documentationFoldPreview(python,{line:0,ch:2},{line:1,ch:16}), '# Student-written note…');
  const csharp=editor(['  //', '  // Summary', '  // deeper'],{name:'clike',lineComment:'//'});
  assert.equal(documentationFoldPreview(csharp,{line:0,ch:2},{line:2,ch:11}), '// Summary…');
});
