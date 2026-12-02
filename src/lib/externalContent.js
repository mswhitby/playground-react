// Provider-independent student-facing provenance and resource metadata.
export function httpsUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function publicContentMetadata(row) {
  const raw = row?.source;
  const source = raw && typeof raw === 'object' && typeof raw.provider === 'string' && httpsUrl(raw.url)
    ? {provider:raw.provider,id:String(raw.id||''),uuid:String(raw.uuid||''),url:httpsUrl(raw.url),
       repository:httpsUrl(raw.repository),revision:String(raw.revision||''),
       license:String(raw.license||''),licenseText:String(raw.licenseText||'')}
    : null;
  const learningResources = (Array.isArray(row?.learningResources) ? row.learningResources : [])
    .filter(r => r && typeof r.title === 'string' && httpsUrl(r.url))
    .map(r => ({title:r.title,provider:String(r.provider||''),type:String(r.type||''),url:httpsUrl(r.url)}));
  return {contentSource:source,learningResources};
}

export function externalPracticeActivities(catalog) {
  if(catalog?.schemaVersion !== 1 || !Array.isArray(catalog.activities)) return [];
  const seen = new Set();
  return catalog.activities.flatMap(row => {
    const meta = publicContentMetadata(row);
    if(!row || typeof row.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.id) || seen.has(row.id) ||
       row.practiceOnly !== true || row.points !== 0 || row.language !== 'python' ||
       !['lesson','challenge'].includes(row.kind) || typeof row.title !== 'string' ||
       typeof row.starter !== 'string' || typeof row.instructions !== 'string' ||
       typeof row.introduction !== 'string' || !meta.contentSource?.licenseText ||
       !Array.isArray(row.cases) || !row.cases.length ||
       !row.cases.every(c=>c && typeof c.call==='string' && typeof c.expected==='string')) return [];
    seen.add(row.id);
    return [{id:row.id,title:row.title,kind:row.kind,practiceOnly:true,points:0,
      difficulty:String(row.difficulty||'Easy'),starter:row.starter,source:'published-cs1',
      summary:row.kind==='lesson'?'Guided external concept lesson':'External practice challenge',
      instructions:row.instructions,introduction:row.introduction,
      solve:typeof row.solve==='string' && row.solve.trim() ? row.solve : null,
      starterFolds:validatedStarterFolds(row.starter,row.starterFolds),
      examples:row.cases.map(c=>({call:c.call,expected:c.expected})),
      tags:(Array.isArray(row.skills)?row.skills:[]).filter(x=>typeof x==='string'),
      prerequisites:(Array.isArray(row.prerequisites)?row.prerequisites:[]).filter(x=>typeof x==='string'),
      suggestedCourses:['computer-science-1'],languages:['python'],...meta}];
  });
}

/** Split the original instructions at numbered task headings, outside fences. */
function externalInstructionSections(instructions) {
  const pages = [[]], references = [];
  let fence = null, firstList = null;
  for (const line of instructions.split(/\r?\n/)) {
    const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (match && match[1][0] === fence[0] && match[1].length >= fence.length && !match[2].trim()) fence = null;
    } else if (match) {
      fence = match[1];
    } else if (/^ {0,3}\[[^\]]+\]:\s+/.test(line)) {
      references.push(line);
      continue;
    } else if (/^ {0,3}##\s+\d+[.)]\s+/.test(line)) {
      pages.push([]);
    } else if (pages.length===1 && firstList===null && /^ {0,3}(?:[-+*]|\d+[.)])\s+/.test(line)) {
      firstList=pages[0].length;
    }
    pages[pages.length - 1].push(line);
  }
  const sections = pages.map(lines => lines.join('\n').trim()).filter(Boolean);
  const withReferences = content => content + (references.length ? '\n\n' + references.join('\n') : '');
  // A one-task exercise such as Hello World uses an objectives list rather than numbered headings.
  const overview = pages.length>1 ? pages[0].join('\n').trim()
    : firstList!==null ? pages[0].slice(0,firstList).join('\n').trim().replace(/\n+The objectives are simple:\s*$/i,'')
    : '';
  return {sections:sections.map(withReferences),overview:overview?withReferences(overview):''};
}

/** Keep the full introduction and each numbered upstream task on its own page. */
export function externalLearnPages(introduction, instructions) {
  const intro=introduction.trim();
  return [
    /^#\s/.test(intro) ? intro : '# Introduction\n\n' + intro,
    ...externalInstructionSections(instructions).sections
  ];
}

/** Original pre-task context, then the teacher-facing concise task prompt. */
export function externalSolveStatement(task) {
  const summary=typeof task.solve==='string'?task.solve.trim():'';
  const guidance='Use Check to run the published examples. Open Learn for the full instructions and task examples.';
  if(!summary) return task.instructions+'\n\n'+guidance;
  const {overview}=externalInstructionSections(task.instructions);
  return [overview,'## Tasks\n\n'+summary,guidance].filter(Boolean).join('\n\n');
}

/** Only accept complete, non-overlapping, in-bounds multiline starter ranges. */
export function validatedStarterFolds(starter, ranges) {
  if (!Array.isArray(ranges)) return [];
  const lines = starter.split('\n');
  const result = [];
  let previousEnd = -1;
  for (const range of ranges) {
    if (!Number.isInteger(range?.start) || !Number.isInteger(range?.end) ||
        range.start <= previousEnd || range.start < 0 || range.end <= range.start ||
        range.end >= lines.length) return [];
    result.push({start:range.start,end:range.end});
    previousEnd = range.end;
  }
  return result;
}
