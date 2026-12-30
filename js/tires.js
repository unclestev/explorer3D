/* Tyres and driven wheels: wheelspin, power slides, donuts and handbrake turns that depend on which wheels the engine turns (owner 2026-12-22:
   "real FWD, RWD, AWD feel"). Plain numbers, no screen (tools/tests/tires.test.js runs them). js/game.js stepPart uses it for cars with
   ⚙️ Realistic driving on, and only while tyres are actually sliding; a car that grips drives by js/handling.js exactly as before.
   Each axle has one amount of grip to share between pushing and cornering: a spinning axle has little left to hold the car sideways.
   So rear drive swings its tail, front drive runs wide, all-wheel drive pulls hardest and slides on all four.
   Speeds are speedometer m/s, forces m/s^2 per car mass; right is positive. o = {on, vy: sideways speed, ws: how much faster the driven
   wheels turn than the road goes by}; yr: heading rate, rad/s. world: SPEEDUP (1 cockpit with Real speed, 3 chase). */
const TIRES=(()=>{
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), G=9.81, PEAK=.13, KIN=.84;   // PEAK: slip where a tyre holds best. KIN: what is left once it slides
  /* chase view: the world passes W times as fast, so at road speed the tyres must pull W times as hard to hold the same bend. In a slow
     donut they hardly do, or it would be a blur */
  const side=(W,sp)=>1+(W-1)*(.1+.9*clamp((sp-4)/7,0,1));
  const F0=.52;                                                    // weight on the front axle
  /* share of the wheelspin each axle sees. AWD here is rear-based (Explorer, Raptor, Tesla): the rear lets go first */
  const DRV={fwd:{f:1,r:0,pull:4.8},rwd:{f:0,r:1,pull:6},awd:{f:.6,r:1,pull:9}};
  /* the hardest launch the driven tyres hold on dry road, m/s^2. A car on its own drive keeps its measured a0; changed to another, that layout's */
  const pull=(own,drv,a0,hold)=>hold?hold:own===drv?a0:drv==='awd'?Math.max(DRV.awd.pull,a0):Math.min(DRV[drv].pull,a0);
  /* grip of a tyre against how far it slips (1 = its best): climbs, peaks, then slides */
  const mu=s=>s<1?s*(1.5-.5*s*s):Math.max(KIN,1-(s-1)*.08);
  const axle=(sx,sy)=>{ const s=Math.hypot(sx,sy); if(s<1e-6) return [0,0]; const f=mu(s)/s; return [sx*f,sy*f]; };
  /* wheelspin alone, going straight: t = throttle 0..1, punch = pull the engine could make in first gear, pm = power per mass */
  const want=(p,ws)=>p.t*Math.min(p.punch,p.pm/Math.max(Math.abs(p.u+ws),.5));
  const vref=u=>Math.max(Math.abs(u),3.5);
  /* one step. p = {u: forward speed,yr,steer,t: throttle 0..1,hand,drv,pull,punch,pm,A: cornering grip m/s^2,mu,L: wheelbase,world} */
  function step(o,p,dt){
    const n=Math.max(1,Math.ceil(dt*240)), h=dt/n, D=DRV[p.drv]||DRV.rwd, W=p.world||1, a=p.L*(1-F0), b=p.L*F0, k2=a*b*1.05;
    let u=p.u, yr=p.yr, ax=0, lat=0, rear=0;
    for(let i=0;i<n;i++){
      const V=vref(u), K=side(W,Math.hypot(u,o.vy));
      const sxd=o.ws/V/PEAK, ff=o.vy+a*yr/W, rr=o.vy-b*yr/W;
      rear=rr/V;
      const syf=-(ff*Math.cos(p.steer)-u*Math.sin(p.steer))/V/PEAK, syr=-rr/V/PEAK;
      const fr=axle(sxd*D.f,syf), re=p.hand?axle(-u/V/PEAK*2.5,syr):axle(sxd*D.r,syr);
      const drvF=D.f?fr[0]:0, drvR=D.r&&!p.hand?re[0]:0, w=D.f*F0+D.r*(1-F0);
      /* cornering uses up part of the grip the driven tyres could push with, which is why gas in the middle of a bend lets go */
      const use=o.on?Math.min(1,Math.abs(D.r?syr:syf)):Math.min(1,Math.abs(u*yr)/W/Math.max(p.A,.1)), P0=p.pull*p.mu, P=P0*Math.sqrt(1-.85*use*use);
      let fx=P0*(drvF*F0*(D.f?1:0)+drvR*(1-F0))/w; fx=clamp(fx,-P0,P0);   // what the spinning tyres push with
      const dem=p.t>0?want({...p,u},o.ws):0;
      const spinning=dem>P||o.ws>.25&&sxd>.8;                      // below that it is only the slip every driven tyre has
      if(spinning){ o.ws+=(dem-Math.max(fx,o.ws>.25?0:P))*2.6*h; if(p.t<=0) o.ws-=8*h; o.ws=clamp(o.ws,0,24); } else o.ws=Math.max(0,o.ws-14*h);
      if(p.hand&&D.r&&!D.f) o.ws=Math.max(0,o.ws-30*h);
      const push=spinning?fx:Math.min(dem,P);
      const Ff=p.A*F0*fr[1], Fr=p.A*(1-F0)*re[1], cs=Math.cos(p.steer), sn=Math.sin(p.steer);
      const brake=p.hand?p.A*(1-F0)*re[0]*W:0;                      // chase view: brakes keep pace with the faster world, as the foot brake does
      ax=push+brake-(o.on?Ff*sn:0); lat=Ff*cs+Fr;
      if(o.on){ const y0=yr; yr+=K*(1+(W-1)*.1)*(a*Ff*cs-b*Fr)/k2*h; const du=ax+o.vy*y0, dv=K*lat-u*y0; u+=du*h; o.vy+=dv*h; }
      else u+=ax*h;
    }
    return {u,yr,lat,rear};                                           // rear: how far sideways the back tyres are going, as an angle
  }
  /* the slide is over: the tyres roll again, the rear follows the front, or the car has all but stopped */
  const done=(o,u,rear,hand)=>o.ws<.3&&!(hand&&Math.abs(u)>1)&&(Math.abs(rear)<.07||Math.hypot(u,o.vy)<.7);
  /* let go of the wheel in a slide and the front wheels swing toward where the car is going, which is what saves it. Added to the
     steering for keys, touch and a controller (a real wheel is the driver's own). Little below walking pace, so donuts stay donuts */
  const caster=(o,u)=>o.on&&u>4?.75*clamp((u-4)/5,0,1)*clamp(Math.atan2(o.vy,u),-.6,.6):0;
  /* each car's driven wheels, first-gear punch (m/s^2, before the tyres have their say) and whether it was built without traction control */
  const SPEC={
    explorer:{drv:'awd',punch:11.5},explorerxlt:{drv:'awd',punch:9.5},explorerxltv2:{drv:'awd',punch:9.5},suv3:{drv:'awd',punch:9.5},explorerphoto:{drv:'awd',punch:11.5},raptor:{drv:'awd',punch:15},
    escalade:{drv:'awd',punch:10.5},navigator:{drv:'awd',punch:11},navi19:{drv:'awd',punch:11.5},navi23:{drv:'awd',punch:11},
    aviator:{drv:'awd',punch:11.5},expedition:{drv:'awd',punch:11},modely:{drv:'awd',punch:10},modelx:{drv:'awd',punch:11},
    javelin3d2:{drv:'rwd',punch:10,old:true},muscle70:{drv:'rwd',punch:10,old:true},timemachine:{drv:'rwd',punch:6.4,old:true},
    snowplow:{drv:'rwd',punch:2.8,hold:5},garbage:{drv:'rwd',punch:2.5,hold:5},garbage2:{drv:'rwd',punch:2.5,hold:5},garbagetruck:{drv:'rwd',punch:2.8,hold:5}}   // hold: heavy trucks' tyres hold far more than the engine gives;
  const spec=k=>SPEC[k]||{drv:'awd',punch:9};
  /* wheels: ''= the car's own / fwd / rwd / awd; tc: auto / on / off (js/enh/drive.js, the Driving settings) */
  const setup=(k,wheels,tc)=>{ const s=spec(k); return {own:s.drv,drv:DRV[wheels]?wheels:s.drv,punch:s.punch,hold:s.hold||0,tc:tc==='on'||tc!=='off'&&!s.old}; };
  return {DRV,SPEC,pull,step,mu,done,caster,setup};
})();
