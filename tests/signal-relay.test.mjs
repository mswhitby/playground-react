import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSignalRelayPilot,signalRelayCard,signalRelayMode,loadSignalRelayPilot,SIGNAL_RELAY_ID,SIGNAL_RELAY_DRAFT_KEY} from '../src/lib/signalRelay.js';
function makeReplay(id,score,gates,lanes,moves){
  let count=0;
  return {id,score,agent:'Trusted C# fixture',gates:gates.map(([beacon,jammer])=>({beacon,jammer})),
    frames:lanes.map((lane,turn)=>({lane,turn,move:turn?moves[turn-1]:null,collected:turn?(count+=Number(gates[turn-1][0]===lane)):0}))};
}
function data(){return {schema:1,id:SIGNAL_RELAY_ID,starter:'ChooseMove(int lane) {}',unexpected:'secret',replays:[
    makeReplay('winning',1,[[1,2],[0,2],[1,0],[2,0],[1,2],[0,2]],[1,1,0,1,2,1,0],['HOLD','LEFT','RIGHT','RIGHT','LEFT','LEFT']),
    makeReplay('unsuccessful',0,[[0,2],[2,1],[2,1],[2,1],[2,1],[2,1]],[1,0,0,0,0,0,0],['LEFT','HOLD','HOLD','HOLD','HOLD','HOLD'])
  ]};}
test('valid data is explicitly allowlisted and card is zero-point C# practice',()=>{
  const raw=data();raw.replays[0].solution='not public';raw.replays[0].frames[0].stderr='not public';
  const parsed=parseSignalRelayPilot(raw);
  assert.ok(parsed);assert.equal(parsed.replays[0].frames[6].collected,6);assert.equal(parsed.replays[1].frames[6].collected,1);
  assert.equal(parsed.unexpected,undefined);assert.equal(parsed.replays[0].solution,undefined);assert.equal(parsed.replays[0].frames[0].stderr,undefined);
  assert.deepEqual(signalRelayCard(parsed).languages,['csharp']);assert.equal(signalRelayCard(parsed).points,0);
  assert.equal(signalRelayCard(parsed).practiceOnly,true);assert.equal(signalRelayCard(null),null);
  assert.equal(SIGNAL_RELAY_DRAFT_KEY,'designlab:signal-relay:draft:v1');
});
test('malformed / inconsistent data fails closed',()=>{
  for(const mutate of [
    d=>d.replays[0].score=0,d=>d.replays[1].frames.pop(),d=>d.replays[0].frames[1].lane=2,
    d=>d.replays[0].frames[6].collected=5,d=>d.replays[1].frames[2].move='UP',
    d=>d.replays[0].agent='unknown',d=>d.replays[0].gates[0].jammer=1,d=>d.starter=null
  ]){const d=data();mutate(d);assert.equal(parseSignalRelayPilot(d),null);}
});
test('nonintegration builds never fetch the graphical pilot',async()=>{
  assert.equal(signalRelayMode,false);
  assert.equal(await loadSignalRelayPilot({fetchImpl:()=>{throw new Error('should not fetch')}}),null);
});
