import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { getChallenge,getChallengeExamples,getChallengeStarter,getChallengeStatement,challengeLanguages,languageLabels } from '../data/challenges.js';
import { renderMarkdown } from '../lib/markdown.js';
import { useSaved } from '../hooks/useSaved.js';
import Splitter from '../components/ui/Splitter.jsx';
import CodePane from '../components/course/CodePane.jsx';
import {cs1ChallengeDraftKey,cs1ChallengeStatement,PYTHON_ONLY_NOTICE} from '../lib/cs1ChallengeBank.js';

import LearningResources from '../components/course/LearningResources.jsx';
import {externalLearnPages} from '../lib/externalContent.js';
import {guidedSteps} from '../lib/lessonSections.js';

const draftKey=(id,lang)=>'designlab:challenge-code:'+id+':'+lang;
export default function ChallengeDetail({challengeId,onBack,publishedChallenge=null,pythonOnly=false}) {
  const task=pythonOnly ? publishedChallenge : getChallenge(challengeId);
  const isPublishedCs1=pythonOnly && task?.source==='published-cs1';
  const [language,setLanguage]=useSaved('designlab:challenge-language','python');
  const lang=pythonOnly ? 'python' : challengeLanguages.includes(language)?language:'python';
  const [leftWidth,setLeftWidth]=useSaved('designlab:challenge-left-width',420);
  const work=useRef(null);
  const markdownRef=useRef(null);
  const [tab,setTab]=useState('solve');
  const [step,setStep]=useState(0);
  useEffect(()=>{if(markdownRef.current)markdownRef.current.scrollTop=0;},[tab,step]);
  if(!task)return <div className="main-content"><h1>Challenge not found</h1>
    <button className="btn" onClick={onBack}>Back to bank</button></div>;
  const starter=isPublishedCs1 ? task.starter : getChallengeStarter(challengeId,lang);
  const challengeTask={
    id:challengeId,title:task.title,language:lang,starter,kind:'Challenge',
    starterFolds:task.practiceOnly?task.starterFolds:undefined,
    challenge:task.summary,points:task.practiceOnly?null:task.points,console:'Run or Check executes published examples in your selected language.',
    storageKey:task.practiceOnly ? 'external-practice:python:'+challengeId : isPublishedCs1 ? cs1ChallengeDraftKey(challengeId) : draftKey(challengeId,lang),
    challengeExamples:isPublishedCs1 ? task.examples : getChallengeExamples(challengeId),
    publicPythonCases:isPublishedCs1,mode:isPublishedCs1?'function':undefined,
    isChallenge:true,isPublished:isPublishedCs1
  };
  const resizeCols=event=>{
    if(!work.current)return;
    const rect=work.current.getBoundingClientRect();
    setLeftWidth(Math.max(280,Math.min(rect.width-360,event.clientX-rect.left)));
  };
  const learn=task.practiceOnly ? task.introduction : task.skills || 'Review the problem requirements, then try a published example.';
  const guide=guidedSteps(learn);
  const learnPages=task.practiceOnly ? externalLearnPages(task.introduction,task.instructions)
    : guide.steps.length ? guide.steps.map(section=>guide.intro+'\n\n'+section) : [learn];
  const page=Math.min(step,Math.max(0,learnPages.length-1));
  const statement=task.practiceOnly
    ? (task.solve || task.instructions)+'\n\nUse Check to run the published examples. Open Learn for the full instructions and task examples.'
    : isPublishedCs1 ? cs1ChallengeStatement({...task,skills:null}) : getChallengeStatement(challengeId);
  return <div className="challenge-detail-page">
    <div className="challenge-breadcrumb">
      <button onClick={onBack}><ArrowLeft size={16}/> {task.kind==='lesson'?'Computer Science I':'Challenge Bank'}</button><span>/</span><span>{task.title}</span>
    </div>
    <header className="challenge-detail-heading surface-card">
      <div className="eyebrow">{task.kind==='lesson'?'Supplemental Lesson':'Shared challenge'} · {task.difficulty} · {task.practiceOnly?'Practice only':task.points+' published points'}</div>
      <h1>{task.title}</h1>
      <p>{task.summary}</p>
      <p>Run and Check execute student code using only published examples.
        No submissions, official points or hidden grading are connected here.</p>
      {isPublishedCs1 && <p className="challenge-python-notice" role="note">{PYTHON_ONLY_NOTICE} {task.practiceOnly?'This optional activity is not connected to official grading.':'Existing official challenge submissions still use the established GitHub workflow.'}</p>}
      <div className="challenge-prerequisites"><strong>{isPublishedCs1?'Topics:':'Prerequisites:'}</strong>
        {(isPublishedCs1?task.tags:task.prerequisites).map(value=><span key={value}>{value}</span>)}
      </div>
      {task.practiceOnly && task.prerequisites.length>0 && <p>Recommended prerequisites: {task.prerequisites.join(', ')}</p>}
    </header>
    <div className="challenge-workspace" ref={work} style={{'--challenge-left':leftWidth+'px'}}>
      <section className="challenge-instructions">
        <div className="pane-header">
          <div className="tabs compact" role="tablist" aria-label="Activity views">
            {['solve','learn'].map(view=><button key={view} role="tab" className={tab===view?'active':''} aria-selected={tab===view}
              onClick={()=>{setTab(view);if(view==='learn' && tab!=='learn')setStep(0);}}>{view==='solve'?'Solve':'Learn'}</button>)}
          </div><span className="challenge-points">Practice only</span>
        </div>
        <div className="markdown-preview challenge-markdown" role="tabpanel" ref={markdownRef}>
          <div dangerouslySetInnerHTML={{__html:renderMarkdown(tab==='solve'?statement:learnPages[page])}}/>
          <LearningResources task={task} showLinks={tab==='learn'}/>
        </div>
        {tab==='learn' && learnPages.length>1 && <nav className="lesson-step-controls" aria-label="Learning steps">
            {page>0 && <button className="step-link previous" onClick={()=>setStep(page-1)}><ChevronLeft size={16} aria-hidden="true"/> Previous</button>}
            <span>Step {page+1} of {learnPages.length}</span>
            {page<learnPages.length-1 && <button className="step-link next" onClick={()=>setStep(page+1)}>Next <ChevronRight size={16} aria-hidden="true"/></button>}
          </nav>}
      </section>
      <Splitter axis="columns" onDrag={resizeCols}/>
      <section className="challenge-editor-panel">
        <div className="challenge-runtime-toolbar">
          <label className="challenge-language-selector">Language
            {isPublishedCs1 ? <strong>Python</strong> : <select aria-label="Solution language" value={lang} onChange={event=>setLanguage(event.target.value)}>
              {challengeLanguages.map(x=><option key={x} value={x}>{languageLabels[x]}</option>)}
            </select>}
          </label>
          <span>Live public-example checks</span>
        </div>
        <CodePane key={challengeId+':'+lang} lessonId={'challenge:'+challengeId+':'+lang}
          task={challengeTask}/>
      </section>
    </div>
  </div>;
}
