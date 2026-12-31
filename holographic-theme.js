/* Aethyro holographic living-world ambience v3 — fine-detail reference grade.
   High-detail dotted agent-Earth: landmass points sampled from continent
   polygons, orthographic projection, rotation, terminator shading, city
   nodes + great-circle relay arcs with travelling pulses, orbital rings,
   starfield. Decorative only; no network, no storage, reduced-motion safe. */
(function(){'use strict';if(window.__aethyroHolo)return;window.__aethyroHolo=true;
var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Continent polygons [lon,lat], stylised but recognisable at dot scale. */
var LAND=[
[[-168,66],[-140,70],[-125,71],[-110,68],[-95,69],[-85,66],[-80,62],[-78,58],[-65,50],[-60,46],[-70,42],[-74,39],[-76,35],[-80,32],[-81,26],[-84,30],[-89,30],[-94,29],[-97,26],[-97,22],[-94,18],[-90,21],[-87,21],[-88,16],[-83,9],[-79,9],[-83,15],[-87,13],[-92,15],[-97,16],[-102,18],[-105,20],[-110,24],[-114,29],[-117,33],[-122,37],[-124,46],[-130,54],[-145,60],[-158,58],[-165,60]],
[[-58,64],[-52,70],[-45,76],[-32,80],[-22,76],[-28,70],[-40,63],[-50,60]],
[[-79,9],[-72,12],[-64,10],[-52,5],[-44,-3],[-35,-8],[-39,-15],[-40,-22],[-48,-26],[-52,-33],[-58,-39],[-65,-41],[-65,-45],[-67,-50],[-68,-55],[-71,-54],[-73,-46],[-73,-37],[-71,-30],[-70,-20],[-75,-15],[-79,-8],[-80,-4],[-77,1],[-80,7]],
[[-6,35],[3,37],[10,37],[11,34],[20,32],[30,31],[34,28],[38,22],[43,12],[48,11],[51,12],[48,5],[42,-2],[40,-10],[38,-18],[35,-24],[32,-29],[26,-34],[19,-35],[16,-29],[14,-22],[12,-15],[13,-8],[9,-1],[9,4],[4,6],[-3,5],[-8,5],[-13,8],[-17,15],[-16,21],[-14,26],[-10,31]],
[[-5,50],[-3,53],[-5,55],[-3,58],[-1,57],[0,53],[1,51]],
[[-9,37],[-9,43],[-2,44],[3,42],[0,39],[-2,37]],
[[-5,48],[0,49],[5,50],[8,54],[10,57],[18,56],[21,60],[25,66],[31,70],[40,68],[45,68],[40,64],[35,60],[30,55],[28,50],[24,48],[18,47],[12,46],[7,44],[3,43],[-2,44],[-1,46]],
[[8,44],[12,46],[14,42],[16,40],[18,40],[16,38],[15,38],[14,40],[11,43]],
[[14,46],[19,46],[23,46],[28,45],[30,46],[28,42],[26,38],[23,37],[22,40],[19,42],[15,44]],
[[30,46],[40,48],[48,50],[60,51],[75,50],[88,48],[98,50],[108,50],[118,50],[128,48],[136,45],[140,42],[142,48],[148,55],[155,60],[163,64],[172,65],[178,66],[170,70],[152,71],[132,72],[112,74],[96,76],[80,73],[66,69],[55,68],[45,68],[40,64],[35,60],[32,55],[30,50]],
[[108,21],[114,22],[119,25],[121,29],[120,34],[123,37],[127,39],[130,42],[136,45],[128,48],[118,50],[108,44],[104,36],[102,28],[104,22]],
[[35,29],[39,20],[43,12],[48,14],[55,17],[59,22],[57,26],[51,28],[48,30],[42,32],[36,36],[34,31]],
[[68,23],[72,20],[75,13],[77,8],[80,13],[84,18],[88,22],[92,22],[89,25],[80,28],[72,27]],
[[92,22],[95,20],[98,16],[100,8],[103,2],[104,8],[107,12],[109,15],[106,20],[101,22],[97,24]],
[[95,5],[100,0],[104,-3],[106,-6],[102,-4],[97,2]],
[[109,1],[113,4],[117,6],[119,1],[116,-3],[110,-3]],
[[131,-1],[138,-2],[146,-6],[150,-9],[142,-8],[134,-4]],
[[130,31],[133,34],[137,35],[140,36],[141,40],[142,44],[140,43],[139,38],[136,34],[132,33]],
[[113,-22],[114,-28],[115,-34],[118,-35],[124,-33],[130,-32],[134,-33],[136,-35],[140,-38],[145,-38],[150,-37],[153,-30],[153,-25],[150,-22],[146,-19],[142,-11],[142,-14],[140,-18],[136,-15],[135,-12],[132,-11],[128,-14],[122,-17],[117,-20]],
[[167,-45],[172,-41],[174,-37],[176,-38],[174,-41],[169,-46]],
[[44,-16],[47,-14],[50,-16],[48,-22],[45,-25],[44,-20]]];
function inPoly(lon,lat,p){var c=false,i,j;for(i=0,j=p.length-1;i<p.length;j=i++){var xi=p[i][0],yi=p[i][1],xj=p[j][0],yj=p[j][1];if(((yi>lat)!==(yj>lat))&&(lon<(xj-xi)*(lat-yi)/(yj-yi)+xi))c=!c}return c}
function isLand(lon,lat){for(var k=0;k<LAND.length;k++)if(inPoly(lon,lat,LAND[k]))return true;return false}
var D=Math.PI/180,PTS=[];
for(var lat=-56;lat<=82;lat+=1.15){var step=1.15/Math.max(.38,Math.cos(lat*D));
 for(var lon=-180;lon<180;lon+=step){if(!isLand(lon,lat))continue;
  var la=lat*D,lo=lon*D,h=Math.abs(Math.sin(lon*12.9898+lat*78.233)*43758.5453)%1;
  PTS.push({x:Math.cos(la)*Math.sin(lo),y:Math.sin(la),z:Math.cos(la)*Math.cos(lo),w:h<.05?1:0,s:.75+h*.7});}}
var CITIES=[[-74,40.7],[-87.6,41.8],[-118.2,34],[-84.4,33.7],[-99.1,19.4],[-46.6,-23.5],[-58.4,-34.6],[-0.1,51.5],[2.35,48.9],[13.4,52.5],[3.4,6.5],[31.2,30],[36.8,-1.3],[28,-26.2],[55.3,25.2],[72.9,19.1],[77.2,28.6],[90.4,23.8],[100.5,13.8],[103.8,1.35],[116.4,39.9],[121.5,31.2],[127,37.5],[139.7,35.7],[151.2,-33.9],[37.6,55.8],[44.8,41.7]];
function vec(lon,lat){var la=lat*D,lo=lon*D;return{x:Math.cos(la)*Math.sin(lo),y:Math.sin(la),z:Math.cos(la)*Math.cos(lo)}}
var CITYV=CITIES.map(function(c){return vec(c[0],c[1])});
var ARCS=[[0,7],[2,23],[3,0],[5,10],[7,14],[11,14],[14,15],[19,23],[20,23],[24,19],[9,11],[12,13],[1,2],[4,0],[16,19],[21,19],[8,9],[25,8]];
var ARCPTS=ARCS.map(function(a){var A=CITYV[a[0]],B=CITYV[a[1]],dot=Math.max(-1,Math.min(1,A.x*B.x+A.y*B.y+A.z*B.z)),om=Math.acos(dot),so=Math.sin(om)||1,pts=[];
 for(var i=0;i<=40;i++){var f=i/40,k1=Math.sin((1-f)*om)/so,k2=Math.sin(f*om)/so,lift=1+.16*Math.sin(f*Math.PI);
  pts.push({x:(A.x*k1+B.x*k2)*lift,y:(A.y*k1+B.y*k2)*lift,z:(A.z*k1+B.z*k2)*lift})}return pts});

function drawEarth(x,cx,cy,R,rot,t){
 var tilt=.32,ct=Math.cos(tilt),st=Math.sin(tilt),cr=Math.cos(rot),sr=Math.sin(rot);
 function proj(p){var X=p.x*cr+p.z*sr,Z=-p.x*sr+p.z*cr,Y=p.y*ct-Z*st,Z2=p.y*st+Z*ct;
  return{x:cx+X*R,y:cy-Y*R,z:Z2}}
 /* atmosphere + ocean */
 var g=x.createRadialGradient(cx-R*.38,cy-R*.42,R*.08,cx,cy,R*1.02);
 g.addColorStop(0,'rgba(190,240,255,.34)');g.addColorStop(.42,'rgba(0,140,200,.20)');
 g.addColorStop(.78,'rgba(0,60,110,.30)');g.addColorStop(.96,'rgba(255,100,40,.13)');g.addColorStop(1,'rgba(0,212,255,.02)');
 x.fillStyle=g;x.beginPath();x.arc(cx,cy,R,0,6.29);x.fill();
 var halo=x.createRadialGradient(cx,cy,R*.96,cx,cy,R*1.22);
 halo.addColorStop(0,'rgba(0,212,255,.30)');halo.addColorStop(.55,'rgba(0,212,255,.07)');halo.addColorStop(1,'rgba(0,212,255,0)');
 x.fillStyle=halo;x.beginPath();x.arc(cx,cy,R*1.22,0,6.29);x.fill();
 /* graticule */
 x.lineWidth=1;
 for(var i=-5;i<=5;i++){var yy=i/6;x.strokeStyle='rgba(0,212,255,.13)';x.beginPath();
  x.ellipse(cx,cy+yy*R*ct,R*Math.sqrt(1-yy*yy),R*Math.sqrt(1-yy*yy)*.30,0,0,6.29);x.stroke()}
 for(var j=0;j<12;j++){var ph=rot+j*Math.PI/6;x.strokeStyle='rgba(0,212,255,.10)';x.beginPath();
  x.ellipse(cx,cy,Math.abs(Math.sin(ph))*R,R,0,0,6.29);x.stroke()}
 /* land dots, depth-bucketed */
 var buckets=[[],[],[],[],[]];
 for(var k=0;k<PTS.length;k++){var q=proj(PTS[k]);if(q.z<=.015)continue;
  var light=.35+.65*Math.max(0,(-(q.x-cx)/R*.55-(q.y-cy)/R*.75+.55));
  var b=PTS[k].w?4:Math.min(3,(q.z*light*4)|0);
  buckets[b].push(q.x,q.y,PTS[k].s*(0.7+q.z*.8))}
 var cols=['rgba(0,150,205,.34)','rgba(0,190,240,.55)','rgba(90,225,255,.82)','rgba(205,248,255,.96)','rgba(255,140,70,.92)'];
 var ds=Math.max(1.15,R/390);
 for(var b2=0;b2<5;b2++){x.fillStyle=cols[b2];var arr=buckets[b2];
  for(var m=0;m<arr.length;m+=3){var s=ds*arr[m+2];x.fillRect(arr[m]-s/2,arr[m+1]-s/2,s,s)}}
 /* relay arcs + pulses */
 ARCPTS.forEach(function(pts,ai){x.strokeStyle='rgba(0,212,255,.42)';x.lineWidth=1;x.beginPath();var pen=false;
  pts.forEach(function(p){var q=proj(p);if(q.z>0){if(!pen){x.moveTo(q.x,q.y);pen=true}else x.lineTo(q.x,q.y)}else pen=false});x.stroke();
  var f=(t*.14+ai*.173)%1,idx=Math.min(40,(f*40)|0),qp=proj(pts[idx]);
  if(qp.z>0){x.fillStyle='#ffb37a';x.shadowBlur=12;x.shadowColor='#ff4d00';
   x.beginPath();x.arc(qp.x,qp.y,2.4,0,6.29);x.fill();x.shadowBlur=0}});
 /* city nodes */
 CITYV.forEach(function(p,ci){var q=proj(p);if(q.z<=.04)return;
  var pulse=1+.35*Math.sin(t*3+ci*1.7);
  x.fillStyle=ci%3?'#ff8a4d':'#bdefff';x.shadowBlur=13;x.shadowColor=ci%3?'#ff4d00':'#00d4ff';
  x.beginPath();x.arc(q.x,q.y,2.5*pulse,0,6.29);x.fill();x.shadowBlur=0;
  x.strokeStyle='rgba(255,150,90,.5)';x.beginPath();x.arc(q.x,q.y,6*pulse,0,6.29);x.stroke()});
 /* rim + orbital rings */
 x.strokeStyle='rgba(140,235,255,.85)';x.lineWidth=1.4;x.beginPath();x.arc(cx,cy,R,0,6.29);x.stroke();
 x.strokeStyle='rgba(255,122,61,.45)';x.setLineDash([5,7]);x.lineDashOffset=-t*22;
 x.beginPath();x.ellipse(cx,cy,R*1.18,R*.34,-.24,0,6.29);x.stroke();
 x.strokeStyle='rgba(0,212,255,.38)';x.setLineDash([3,9]);x.lineDashOffset=t*16;
 x.beginPath();x.ellipse(cx,cy,R*1.30,R*.40,-.24,0,6.29);x.stroke();x.setLineDash([]);
}
window.__aethyroHoloEarth={points:PTS.length,cities:CITIES.length,arcs:ARCS.length};

/* Background starfield (+ small earth on pages without hero earth). */
var c=document.createElement('canvas');c.id='holo-world-canvas';c.setAttribute('aria-hidden','true');document.body.prepend(c);
var orb=document.createElement('div');orb.className='holo-orb';orb.setAttribute('aria-hidden','true');document.body.appendChild(orb);
var heroGlobe=document.querySelector('.ref-earth-globe');
var heroCanvas=null,heroCtx=null;
if(heroGlobe){heroCanvas=document.createElement('canvas');heroCanvas.className='ref-earth-canvas';
 heroCanvas.setAttribute('aria-hidden','true');heroGlobe.appendChild(heroCanvas);
 heroCtx=heroCanvas.getContext('2d');heroGlobe.classList.add('holo-earth-live')}
var x=c.getContext('2d'),W,H,stars=[],t=0,mx=0,my=0,visible=true;
function size(){var dpr=Math.min(2,devicePixelRatio||1);
 W=innerWidth;H=innerHeight;c.width=W*dpr;c.height=H*dpr;x.setTransform(dpr,0,0,dpr,0,0);
 stars=Array.from({length:Math.min(340,W/4)},function(){return{x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.3+.25,p:Math.random()*6.28,w:Math.random()<.12}});
 if(heroCanvas){var r=heroGlobe.getBoundingClientRect(),s=Math.max(50,Math.min(r.width,r.height));
  heroCanvas.width=s*dpr;heroCanvas.height=s*dpr;heroCtx.setTransform(dpr,0,0,dpr,0,0);heroCanvas._s=s}}
size();addEventListener('resize',size);
addEventListener('pointermove',function(e){mx=(e.clientX/innerWidth-.5)*16;my=(e.clientY/innerHeight-.5)*10},{passive:true});
if('IntersectionObserver'in window&&heroGlobe)new IntersectionObserver(function(e){visible=e[0].isIntersecting}).observe(heroGlobe);
function draw(){t+=.016;x.clearRect(0,0,W,H);
 stars.forEach(function(s){x.globalAlpha=.28+.55*Math.abs(Math.sin(t*1.6+s.p));
  x.fillStyle=s.w?'#ffb37a':'#bdefff';x.beginPath();x.arc(s.x+mx*.22,s.y+my*.22,s.r,0,6.29);x.fill()});
 x.globalAlpha=1;
 if(!heroGlobe)drawEarth(x,W*.83+mx,H*.30+my,Math.min(W,H)*.20,.42+t*.045,t);
 if(heroCtx&&visible){var s=heroCanvas._s||300;heroCtx.clearRect(0,0,s,s);
  drawEarth(heroCtx,s/2,s/2,s*.415,.42+t*.05,t)}
 if(!reduced)requestAnimationFrame(draw)}
draw();})();
