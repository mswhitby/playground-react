import test from 'node:test';
import assert from 'node:assert/strict';
import {externalPracticeActivities,publicContentMetadata,externalLearnPages,validatedStarterFolds} from '../src/lib/externalContent.js';
import {publishedCs1Challenges} from '../src/lib/cs1ChallengeBank.js';
import {applyCs1PublishedMetadata} from '../src/lib/cs1Integration.js';
import {courseProgress} from '../src/lib/completion.js';

const row={id:'exercism-python-pilot',title:'Pilot',kind:'lesson',practiceOnly:true,points:0,language:'python',
  starter:'def a(): pass',instructions:'Try a()',introduction:'Learn',cases:[{call:'a()',expected:'1'}],
  source:{provider:'Exercism',url:'https://exercism.org/example',license:'MIT',licenseText:'Copyright and permission',hidden:'private'},
  learningResources:[{title:'Learn',url:'https://exercism.org/example'},{title:'Invalid',url:'javascript:alert(1)'}],
  tests:'private',solutions:'private'};
const pilot={schemaVersion:1,activities:[row]};
test('external practice requires zero points, a license notice, and a safe public contract',()=>{
  const [item]=externalPracticeActivities(pilot);
  assert.equal(item.practiceOnly,true);
  assert.equal(item.learningResources.length,1);
  assert.equal(item.contentSource.hidden,undefined);
  assert.equal(item.tests,undefined);
  assert.equal(item.solutions,undefined);
  assert.equal(externalPracticeActivities({schemaVersion:1,activities:[{...row,points:10}]}).length,0);
  assert.equal(externalPracticeActivities({schemaVersion:1,activities:[row,row]}).length,1);
  assert.equal(publicContentMetadata({source:{provider:'Bad',url:'javascript:alert(1)'}}).contentSource,null);
});
test('supplemental lessons are routable without changing required-course progress or original challenges',()=>{
  const course={units:[{id:'u',lessons:['old']}],lessonRecords:{old:{title:'Old'}}};
  const catalog={lessons:[{id:'old',title:'Old'}],challenges:[{id:'original',title:'Original',starter:'pass',examples:[{call:'a()',expected:'1'}]}],externalPractice:pilot};
  const result=applyCs1PublishedMetadata(course,catalog);
  assert.deepEqual(courseProgress(result,['old']),{completed:1,total:1,percent:100});
  assert.equal(result.externalActivities.length,1);
  assert.deepEqual(publishedCs1Challenges(catalog).map(x=>x.id).sort(),['exercism-python-pilot','original']);
});

test('external Learn pages preserve the whole intro, instructions, task examples and reference links',()=>{
  const introduction='# Introduction\n\n## Concepts\n\nRead this first.';
  const instructions='# Instructions\n\nOverview [ref][r]\n\n## 1. First\n\n```python\n## 2. Not a task\n```\n\n## 2. Second\n\n[link][r]\n\n[r]: https://example.com';
  const pages=externalLearnPages(introduction,instructions);
  assert.equal(pages.length,4);
  assert.equal(pages[0],introduction);
  assert.match(pages[1],/^# Instructions/);
  assert.match(pages[2],/## 2. Not a task/);
  assert.match(pages[3],/^## 2. Second/);
  assert.ok(pages.slice(1).every(page=>page.includes('[r]: https://example.com')));
  assert.equal(externalLearnPages('Intro','# Instructions\n\nDo it.').length,2);
});
test('optional solve and documentation folds are allowed without changing old catalogs',()=>{
  const starter='"""doc\nnotes\n"""\npass';
  assert.equal(externalPracticeActivities(pilot)[0].solve,null);
  const [item]=externalPracticeActivities({schemaVersion:1,activities:[{...row,starter,solve:'Short prompt',starterFolds:[{start:0,end:2}]}]});
  assert.equal(item.solve,'Short prompt');
  assert.deepEqual(item.starterFolds,[{start:0,end:2}]);
  assert.equal(item.starter,starter);
  assert.deepEqual(validatedStarterFolds(starter,[{start:0,end:2},{start:2,end:3}]),[]);
  assert.deepEqual(validatedStarterFolds(starter,[{start:0,end:4}]),[]);
});
