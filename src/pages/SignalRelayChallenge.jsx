import {useEffect,useState} from 'react';
import {ArrowLeft,Play,Pause,SkipBack,StepBack,StepForward,RotateCcw} from 'lucide-react';
import CodeEditor from '../components/course/CodeEditor.jsx';
import {useSaved} from '../hooks/useSaved.js';
import {SIGNAL_RELAY_DRAFT_KEY} from '../lib/signalRelay.js';

const X = turn => 200 + 240 * turn;
const Y = lane => 320 + 220 * lane;
const learning = [
  {title:'Read the game state',body:'Each turn gives ChooseMove five integers: lane, beacon, jammer, collected, and roundsLeft. Lanes 0, 1 and 2 are shown from top to bottom. Before writing any code, use Next frame on the recorded example to trace those values.'},
  {title:'Make one legal decision',body:'LEFT decreases the lane by one, HOLD keeps the lane, and RIGHT increases the lane by one. Think about the boundary lanes and the jammer before deciding where to move. Return the action as an uppercase string.'},
  {title:'Trace and compare strategies',body:'A safe move is not always a scoring move. Compare both recorded examples. In each frame, identify the target beacon, decide whether it is reachable, and consider the effect on your signal count. What would you change about your strategy?'}
];

function Replay({data}) {
  const [example,setExample]=useState(0);
  const [index,setIndex]=useState(0);
  const [playing,setPlaying]=useState(false);
  const replay=data.replays[example];
  const frame=replay.frames[index];
  const atEnd=index===replay.frames.length-1;
  useEffect(()=>{
    if(!playing)return;
    if(atEnd){setPlaying(false);return;}
    const timer=setTimeout(()=>setIndex(i=>Math.min(i+1,replay.frames.length-1)),600);
    return ()=>clearTimeout(timer);
  },[playing,index,atEnd,replay]);
  function seek(value){setPlaying(false);setIndex(Math.max(0,Math.min(6,value)));}
  function toggle(){if(playing){setPlaying(false);return;}if(atEnd)setIndex(0);setPlaying(true);}
  const previous = index>0?replay.frames[index-1]:null;
  const gate = index>0?replay.gates[index-1]:replay.gates[0];
  return <section className="signal-panel signal-replay" aria-label="Recorded example replay">
    <div className="signal-headed"><div><div className="eyebrow">Verified C# example</div><h2>Game Replay</h2></div>
      <span className="signal-pill">Recorded · not your code</span></div>
    <label className="signal-example-label">Example <select aria-label="Replay example" value={example} onChange={e=>{setPlaying(false);setIndex(0);setExample(Number(e.target.value));}}>
      <option value={0}>Successful relay</option><option value={1}>Unsuccessful relay</option>
    </select></label>
    <div className="signal-board-wrap">
      <svg className="signal-board" viewBox="0 160 1920 780" role="img" aria-label={'Signal Relay board, turn '+index+', drone in lane '+frame.lane}>
        <rect x="0" y="160" width="1920" height="780" rx="60" fill="#182432"/>
        {[0,1,2].map(n=><g key={n}><rect x="95" y={Y(n)-70} width="1700" height="140" rx="30" fill="#294153"/>
          <text x="100" y={Y(n)-86} fill="#dbeafe" fontSize="37" fontWeight="600">LANE {n}</text></g>)}
        {replay.gates.map((g,i)=><g key={i} opacity={index > i+1 ? .64 : 1}>
          <circle cx={X(i+1)} cy={Y(g.beacon)} r="38" fill="#38d9a9"/>
          <rect x={X(i+1)-36} y={Y(g.jammer)-36} width="72" height="72" rx="10" fill="#ef4444"/>
          <text x={X(i+1)} y="901" fill="#cbd5e1" fontSize="34" textAnchor="middle">{i+1}</text>
        </g>)}
        <circle data-testid="relay-drone" className="signal-drone" cx={X(index)} cy={Y(frame.lane)} r="58" stroke="#dbeafe" strokeWidth="7" fill="#60a5fa"/>
      </svg>
    </div>
    <div className="signal-legend"><span><i className="drone"/> Drone</span><span><i className="beacon"/> Signal</span><span><i className="jammer"/> Jammer</span></div>
    <div className="signal-stats" aria-live="polite"><span>Turn <strong data-testid="relay-turn">{index}/6</strong></span>
      <span>Signals <strong data-testid="relay-signals">{frame.collected}/4</strong></span>
      <span className={atEnd?(replay.score?'signal-win':'signal-loss'):''}>{atEnd?(replay.score?'Relay complete':'Not enough signals'):'In progress'}</span>
    </div>
    <div className="signal-controls">
      <button type="button" className="btn" title="Restart replay" aria-label="Restart replay" onClick={()=>seek(0)}><SkipBack size={16}/></button>
      <button type="button" className="btn" aria-label="Previous frame" disabled={index===0} onClick={()=>seek(index-1)}><StepBack size={16}/></button>
      <button type="button" className="btn primary" onClick={toggle}>{playing?<Pause size={16}/>:<Play size={16}/>} {playing?'Pause example':'Play example'}</button>
      <button type="button" className="btn" aria-label="Next frame" disabled={atEnd} onClick={()=>seek(index+1)}><StepForward size={16}/></button>
      <input type="range" min="0" max="6" step="1" aria-label="Replay frame" value={index} onChange={e=>seek(Number(e.target.value))}/>
    </div>
    <div className="signal-turn-info"><strong>{index===0?'Ready for turn 1':'Turn '+index+' decision: '+frame.move}</strong>
      <span>{index===0?'Starting in lane 1.':'Lane '+previous.lane+' → '+frame.lane+' · Beacon '+gate.beacon+' · Jammer '+gate.jammer}</span>
      <code>{index===0?[1,gate.beacon,gate.jammer,0,6].join(' '):[previous.lane,gate.beacon,gate.jammer,previous.collected,7-index].join(' ')}</code>
      <small>Input read by the example bot</small></div>
  </section>;
}

export default function SignalRelayChallenge({data,onBack}){
  const [tab,setTab]=useState('solve');
  const [step,setStep]=useState(0);
  const [draft,setDraft]=useSaved(SIGNAL_RELAY_DRAFT_KEY,data.starter);
  const source=typeof draft==='string'?draft:data.starter;
  return <div className="challenge-detail-page signal-page" data-course="game-programming">
    <div className="challenge-breadcrumb"><button onClick={onBack}><ArrowLeft size={16}/> Challenge Bank</button><span>/</span><span>Signal Relay</span></div>
    <header className="challenge-detail-heading signal-heading">
      <div className="eyebrow">Game Programming &amp; Design · C# · Practice only</div>
      <h1>Signal Relay</h1><p>Collect four signals in six turns. Guide the drone with C# conditional logic and avoid the jammers.</p>
      <div className="signal-pilot-notice" role="note">Replay preview: edit and save a local draft, then explore recorded examples. Running your own code and official submissions are not enabled yet.</div>
    </header>
    <div className="signal-workspace">
      <div className="signal-left">
        <section className="signal-panel signal-instructions">
          <div className="pane-header"><div className="tabs compact" role="tablist" aria-label="Activity views">
            {['solve','learn'].map(v=><button key={v} role="tab" aria-selected={tab===v} className={tab===v?'active':''} onClick={()=>{setTab(v);setStep(0);}}>{v==='solve'?'Solve':'Learn'}</button>)}
          </div><span className="challenge-points">No official points</span></div>
          <div className="signal-copy" role="tabpanel">
            {tab==='solve'?<><h2>Mission</h2><p>Write the ChooseMove method to collect at least four signals without leaving the three lanes or hitting a jammer.</p>
              <h3>Inputs</h3><dl><dt>lane</dt><dd>Current lane (0–2)</dd><dt>beacon</dt><dd>Signal lane (0–2)</dd><dt>jammer</dt><dd>Danger lane (0–2)</dd><dt>collected</dt><dd>Signals already collected</dd><dt>roundsLeft</dt><dd>Turns remaining, including this turn</dd></dl>
              <h3>Return One Action</h3><div className="signal-moves"><div><code>LEFT</code><span>Lane − 1</span></div><div><code>HOLD</code><span>Stay</span></div><div><code>RIGHT</code><span>Lane + 1</span></div></div>
              <p>Use the recorded replay to trace game state. The Java referee owns the actual rules and score; this preview does not execute your draft.</p></>
              :<><h2>{learning[step].title}</h2><p>{learning[step].body}</p><nav className="lesson-step-controls" aria-label="Learning steps">
                {step>0&&<button className="step-link previous" onClick={()=>setStep(s=>s-1)}>Previous</button>}
                <span>Step {step+1} of {learning.length}</span>{step<learning.length-1&&<button className="step-link next" onClick={()=>setStep(s=>s+1)}>Next</button>}
              </nav></>}
            <p className="signal-attribution">Original Playground game. Example runs generated with <a href="https://github.com/CodinGame/codingame-game-engine" target="_blank" rel="noreferrer">CodinGame SDK 4.6.0</a> (<a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noreferrer">CC BY-NC 4.0</a>). Noncommercial educational practice.</p>
          </div>
        </section>
        <section className="signal-panel signal-editor" aria-label="C# draft editor">
          <div className="signal-headed"><div><div className="eyebrow">C#</div><h2>Bot.cs</h2></div><span className="signal-pill">Local draft</span></div>
          <div className="signal-code-box"><CodeEditor language="csharp" value={source} onChange={setDraft}/></div>
          <div className="signal-editor-controls"><button className="btn" onClick={()=>{if(source===data.starter||window.confirm('Reset this local draft to the starter?'))setDraft(data.starter);}}><RotateCcw size={15}/> Reset starter</button>
            <button className="btn primary" disabled>Run your code (not enabled)</button><button className="btn" disabled>Submit (not enabled)</button></div>
          <p className="signal-hint">Your draft stays in this browser. The examples are independent of your edits.</p>
        </section>
      </div>
      <Replay data={data}/>
    </div>
  </div>;
}
