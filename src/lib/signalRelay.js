// Public, data-only, precomputed fixture replays. Never evaluate learner code here.
export const SIGNAL_RELAY_ID = 'pilot-signal-relay-v1';
export const signalRelayMode = import.meta.env?.VITE_READONLY_INTEGRATION === 'true' &&
  import.meta.env?.VITE_SIGNAL_RELAY_PILOT === 'true';
export const SIGNAL_RELAY_DRAFT_KEY = 'designlab:signal-relay:draft:v1';

const moves = {LEFT:-1,HOLD:0,RIGHT:1};
const lane = n => Number.isInteger(n) && n >= 0 && n <= 2;

export function parseSignalRelayPilot(raw) {
  if (raw?.schema !== 1 || raw.id !== SIGNAL_RELAY_ID || typeof raw.starter !== 'string' ||
      !raw.starter.includes('ChooseMove(') || raw.starter.length > 10000 ||
      !Array.isArray(raw.replays) || raw.replays.length !== 2) return null;
  const replays = [];
  for (let i = 0; i < 2; i++) {
    const r = raw.replays[i];
    const id = i === 0 ? 'winning' : 'unsuccessful';
    if (r?.id !== id || r.agent !== 'Trusted C# fixture' || r.score !== (i === 0 ? 1 : 0) ||
        !Array.isArray(r.gates) || r.gates.length !== 6 || !Array.isArray(r.frames) || r.frames.length !== 7) return null;
    const gates = [];
    for (const gate of r.gates) {
      if (!lane(gate?.beacon) || !lane(gate?.jammer) || gate.beacon === gate.jammer) return null;
      gates.push({beacon:gate.beacon,jammer:gate.jammer});
    }
    const frames = [];
    let count = 0;
    for (let t=0;t<7;t++) {
      const f = r.frames[t];
      if (f?.turn !== t || !lane(f.lane) || !Number.isInteger(f.collected)) return null;
      if (t===0) {
        if (f.lane!==1 || f.collected!==0 || f.move!==null) return null;
      } else {
        if (!Object.hasOwn(moves,f.move) || f.lane !== frames[t-1].lane+moves[f.move] ||
            f.lane === gates[t-1].jammer) return null;
        count += Number(f.lane === gates[t-1].beacon);
        if (f.collected!==count) return null;
      }
      frames.push({turn:t,lane:f.lane,collected:f.collected,move:f.move});
    }
    if (Number(count>=4)!==r.score) return null;
    replays.push({id,agent:r.agent,score:r.score,gates,frames});
  }
  return {id:SIGNAL_RELAY_ID,starter:raw.starter,replays};
}

export async function loadSignalRelayPilot({fetchImpl=fetch,signal}={}) {
  if (!signalRelayMode) return null;
  try {
    const response=await fetchImpl('/playground/integration/data/game-programming/signal-relay.json',{signal,cache:'no-store'});
    return response.ok ? parseSignalRelayPilot(await response.json()) : null;
  } catch {return null;}
}

export function signalRelayCard(pilot) {
  return pilot ? {id:SIGNAL_RELAY_ID,title:'Signal Relay',summary:'Guide a drone through three lanes, collect signals, and avoid jammers using C# decisions.',
    difficulty:'Easy',points:0,practiceOnly:true,source:'signal-relay-pilot',kind:'challenge',
    tags:['Conditionals','Game Logic','State'],suggestedCourses:['game-programming'],languages:['csharp'],prerequisites:[],
    contentSource:{provider:'Original Playground graphical practice'}} : null;
}
