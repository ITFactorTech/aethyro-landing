// Arena cap31 boolean circuits pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap31-boolean-circuits.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap31-baseline-20261229-B', candidate:'arena-cap31-candidate-20261229-C',
  transfer:'arena-cap31-transfer-20261229-T', retention_immediate:'arena-cap31-retention-20261229-R' };

const GATE = { AND:(a,b)=>a&b, OR:(a,b)=>a|b, XOR:(a,b)=>a^b,
  NAND:(a,b)=>1-(a&b), NOR:(a,b)=>1-(a|b), XNOR:(a,b)=>1-(a^b), NOT:a=>1-a };

export function genCap31(seedStr,nTasks,form){
  const rand = rng(seedStr), tasks = [];
  const forms = ['gate','circuit','half','full','mux','equiv'];
  const ri = (lo,hi) => lo + Math.floor(rand()*(hi-lo+1));
  const bit = () => ri(0,1);
  const pick = arr => arr[Math.floor(rand()*arr.length)];
  // expression AST: {v:'A'} | {not:e} | {op, l, r}; render fully parenthesized
  const render = e => e.v ? e.v : e.not ? `(NOT ${render(e.not)})`
    : `(${render(e.l)} ${e.op} ${render(e.r)})`;
  const evalE = (e,env) => e.v ? env[e.v] : e.not ? 1-evalE(e.not,env)
    : GATE[e.op](evalE(e.l,env), evalE(e.r,env));
  const randExpr = (vars,depth) => {
    if(depth===0 || rand()<0.3) return { v: pick(vars) };
    if(rand()<0.25) return { not: randExpr(vars,depth-1) };
    return { op: pick(['AND','OR','XOR']), l: randExpr(vars,depth-1), r: randExpr(vars,depth-1) };
  };
  const leaves = e => e.v ? 1 : e.not ? leaves(e.not) : leaves(e.l)+leaves(e.r);
  for(let t=0;t<nTasks;t++){
    const kind = forms[Math.floor(rand()*forms.length)];
    const consistent = t%2===0;
    let text, truth, claim;
    if(kind==='gate'){
      const op = pick(['AND','OR','XOR','NAND','NOR','XNOR','NOT']);
      const ins = op==='NOT' ? [bit()] : [bit(),bit()];
      truth = GATE[op](ins[0],ins[1]);
      claim = consistent ? truth : 1-truth;
      text = form==='T1'
        ? (op==='NOT' ? `a NOT gate with input ${ins[0]} outputs ${claim}`
                      : `a ${op} gate with inputs ${ins.join(', ')} outputs ${claim}`)
        : `gate ${op} inputs ${ins.join(', ')} output equals ${claim}`;
    } else if(kind==='circuit'){
      let e; do { e = randExpr(['A','B','C'],3); } while(leaves(e)>5 || leaves(e)<2);
      const env = { A:bit(), B:bit(), C:bit() };
      truth = evalE(e,env);
      claim = consistent ? truth : 1-truth;
      text = form==='T1'
        ? `the circuit ${render(e)} with A=${env.A}, B=${env.B}, C=${env.C} outputs ${claim}`
        : `circuit ${render(e)} with A=${env.A}, B=${env.B}, C=${env.C} output equals ${claim}`;
    } else if(kind==='half' || kind==='full'){
      const A=bit(), B=bit(), Cin=bit();
      const sum = kind==='half' ? A^B : A^B^Cin;
      const carry = kind==='half' ? A&B : (A&B)|(Cin&(A^B));
      truth = `${sum},${carry}`;
      let cs=sum, cc=carry;
      if(!consistent){
        const traps = kind==='half'
          ? [[A|B,carry],[sum,A^B],[carry,sum],[1-sum,carry],[sum,1-carry]]
          : [[A^B,carry],[sum,A&B],[carry,sum],[1-sum,carry],[sum,1-carry]];
        const w = traps.filter(([s,c])=>`${s},${c}`!==truth);
        [cs,cc] = pick(w);
      }
      claim = `${cs},${cc}`;
      text = form==='T1'
        ? (kind==='half' ? `a half adder with A=${A} and B=${B} gives sum ${cs} and carry ${cc}`
                         : `a full adder with A=${A}, B=${B} and carry-in ${Cin} gives sum ${cs} and carry-out ${cc}`)
        : (kind==='half' ? `half adder inputs A=${A}, B=${B} sum equals ${cs} carry equals ${cc}`
                         : `full adder inputs A=${A}, B=${B}, Cin=${Cin} sum equals ${cs} carry equals ${cc}`);
    } else if(kind==='mux'){
      const ins = [bit(),bit(),bit(),bit()], s = ri(0,3);
      truth = ins[s];
      claim = consistent ? truth
        : pick([ins[(s+1)%4], ins[(s+3)%4], 1-truth].filter(x=>x!==truth));
      text = form==='T1'
        ? `a 4-to-1 multiplexer with inputs ${ins.join(', ')} and select ${s} outputs ${claim}`
        : `4-to-1 multiplexer inputs ${ins.join(', ')} select ${s} output equals ${claim}`;
    } else {
      // equivalence: seeded equivalent / non-equivalent template pairs over A,B,C
      const A={v:'A'}, B={v:'B'}, C={v:'C'};
      const not=e=>({not:e}), bin=(op,l,r)=>({op,l,r});
      const eqPairs = [
        [not(bin('AND',A,B)), bin('OR',not(A),not(B))],          // De Morgan
        [not(bin('OR',A,B)), bin('AND',not(A),not(B))],          // De Morgan
        [not(not(A)), A],                                        // double negation
        [bin('AND',A,B), bin('AND',B,A)],                        // commutativity
        [bin('OR',A,B), bin('OR',B,A)],
        [bin('XOR',A,B), bin('XOR',B,A)],
        [bin('AND',A,bin('OR',A,B)), A],                         // absorption
        [bin('OR',A,bin('AND',A,B)), A],
        [bin('AND',A,bin('OR',B,C)), bin('OR',bin('AND',A,B),bin('AND',A,C))], // distributivity
        [bin('OR',A,bin('AND',B,C)), bin('AND',bin('OR',A,B),bin('OR',A,C))],
      ];
      const nePairs = [
        [bin('AND',A,B), bin('OR',A,B)],
        [bin('XOR',A,B), bin('OR',A,B)],
        [not(bin('AND',A,B)), bin('AND',not(A),not(B))],         // wrong De Morgan
        [not(bin('OR',A,B)), bin('OR',not(A),not(B))],
        [bin('AND',A,bin('OR',B,C)), bin('OR',bin('AND',A,B),C)],// dropped term
        [bin('XOR',A,B), bin('AND',A,B)],
        [not(A), A],
        [bin('AND',A,B), A],
      ];
      const wantEq = rand()<0.5;
      const [e1,e2] = pick(wantEq ? eqPairs : nePairs);
      let eq = true;
      for(let m=0;m<8;m++){ const env={A:(m>>2)&1,B:(m>>1)&1,C:m&1};
        if(evalE(e1,env)!==evalE(e2,env)) eq=false; }
      if(eq!==wantEq) throw new Error('equiv template mislabeled');
      truth = eq ? 'yes' : 'no';
      claim = consistent ? truth : (eq ? 'no' : 'yes');
      text = form==='T1'
        ? `are ${render(e1)} and ${render(e2)} equivalent: ${claim}`
        : `expression ${render(e1)} equivalent to ${render(e2)} = ${claim}`;
    }
    tasks.push({text, consistent: String(claim)===String(truth), truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm = process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn = require('../app/arena-cap30.js').check; system='arena-cap30@7a332ffa'; }
  else { checkFn = require('../app/arena-cap31.js').check; system='arena-cap31'; }
  const form = arm==='transfer' ? 'T1' : 'T0';
  const n = (arm==='baseline'||arm==='candidate') ? 400 : 200;
  const seed = SEEDS[arm];
  const res = score(checkFn,genCap31(seed,n,form));
  console.log(JSON.stringify({cap:'cap31',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
