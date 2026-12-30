// Refait public/puzzles.txt : node scripts/pick-puzzles.mjs base.csv (base décompressée de Lichess, à lancer depuis la racine).
import {createRequire} from 'module';import {readFileSync,writeFileSync} from 'fs'
const {Chess}=createRequire(import.meta.url)('chess.js')
const T={mateIn1:'1',mateIn2:'2',mateIn3:'3',fork:'f',pin:'c',skewer:'e',discoveredAttack:'d',doubleCheck:'x',deflection:'v',capturingDefender:'r'}
const order=['s','x','r','e','3','v','d','c','f','2','1'],N=60
const band=r=>r<1200?0:r<1700?1:2
// Surcharge : l'unique défenseur d'une case X y reprend, puis ce qu'il était seul à défendre aussi (Y) tombe.
function overload(fen,mv){if(mv.length<4)return false;const g=new Chess(fen);g.move(mv[0]);const me=g.turn(),foe=me==='w'?'b':'w'
 const X=mv[1].slice(2,4),D=mv[2].slice(0,2),Y=mv[3].slice(2,4);if(mv[2].slice(2,4)!==X||X===Y||!g.get(X)||!g.get(Y)||g.get(Y).color!==foe||g.get(D)?.type==='k')return false
 const y=g.get(Y).type;if(y==='p'||y==='k')return false
 const dx=g.attackers(X,foe),dy=g.attackers(Y,foe);if(dx.length!==1||dx[0]!==D||dy.length!==1||dy[0]!==D||!g.attackers(Y,me).length)return false
 g.move(mv[1]);g.move(mv[2]);if(g.attackers(Y,foe).length)return false;const m=g.move(mv[3]);return !!m.captured}
const rows=readFileSync(process.argv[2],'utf8').trim().split('\n');const q={},out=new Map();let ov=0
const need=(t,b)=>(q[t+b]??0)<N
for(const l of rows){const [id,fen,mv,r,,,,th]=l.split(',');const b=band(+r),m=mv.split(' ');if(m.length>8)continue
 const c=th.split(' ').flatMap(t=>T[t]??[]);const cand=order.filter(t=>need(t,b));if(!cand.length)continue
 if(need('s',b)&&/deflection|capturingDefender|hangingPiece|sacrifice/.test(th)&&overload(fen,m)){c.push('s');ov++}
 const main=cand.find(t=>c.includes(t));if(!main)continue
 const g=new Chess(fen);let ok=true;try{m.forEach(x=>g.move(x))}catch{ok=false}
 const n=c.find(x=>/[123]/.test(x));if(!ok||(n&&(!g.isCheckmate()||m.length!==2*n)))continue
 q[main+b]=(q[main+b]??0)+1;out.set(id,[id,fen.replace(/ \d+ \d+$/,''),mv,r,c.join('')].join('|'))}
writeFileSync('public/puzzles.txt',[...out.values()].join('\n'))
console.log(out.size,order.map(t=>t+':'+[0,1,2].map(b=>q[t+b]??0)).join(' '))
