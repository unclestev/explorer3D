/* Handling: how the keys turn into steering and pedals, and how hard a car can corner, brake and lean (owner 2026-12-22: "the faster you are
   going you shouldn't be able to turn on a dime", "i don't know how to do a slight turn"). Plain numbers, no screen, so the tests can run
   them (tools/tests/handling.test.js). js/game.js stepPart uses them with ⚙️ Realistic driving on; off = the old formulas.
   Speeds are speedometer m/s. world = SPEEDUP: how many times faster the world goes past (1 cockpit with Real speed, 3 chase view). */
const HANDLING=(()=>{
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*clamp(t,0,1), G=9.81;
  const POW=1.15;                                                  // the first moment of a press moves the wheel less than the rest
  /* seconds of holding an arrow to full steering: .35 parking, .6 at 30 mph, 1 at 70 */
  const steerTime=v=>{ v=Math.abs(v); return v<13?lerp(.35,.6,(v-3)/10):lerp(.6,1,(v-13)/18); };
  const FINE=.35;                                                  // Shift held: at most about a third of the steering
  /* arrow keys: s = steering now (-1..1), dir = -1 / 0 / 1 */
  function steerKey(s,dir,v,dt,fine){
    if(!dir){ s*=Math.exp(-dt*lerp(6,4,(Math.abs(v)-3)/10)); const c=.15*dt; return Math.abs(s)<=c?0:s-Math.sign(s)*c; }   // let go: eases back to straight
    if(s*dir<0) return Math.abs(s)<=6*dt?0:s+dir*6*dt;             // the other arrow: straight again at once, then it builds that way
    const T=steerTime(v), max=fine?FINE:1, m=Math.abs(s);
    if(m>max) return dir*Math.max(max,m-4*dt);
    return dir*Math.min(max,Math.pow((T*Math.pow(m,1/POW)+dt)/T,POW)); }
  /* up / down keys: gas builds over .6 s, brake over .35 s; changing from one to the other lifts off first */
  function pedalKey(p,dir,dt){
    if(!dir) return p*Math.exp(-dt*8);
    if(p*dir<0) return Math.abs(p)<=12*dt?0:p+dir*12*dt;
    return dir*Math.min(1,Math.abs(p)+dt/(dir>0?.6:.35)); }
  /* full brakes are 28 m/s^2 at world speed 3 (a real stopping distance there); at world speed 1 that is a real car's 9.3 */
  const brakeK=world=>world/3;
  /* the most sideways pull the tyres hold, m/s^2 of speedometer speed: car .9 g, tractor .6, snowmobile about 1 (its tail slides instead).
     In chase view bends open out above 35 mph (half as wide again from 70), because the world is going past three times as fast. */
  const LAT={car:8.8,tractor:6,sled:9.5};
  function latMax(kind,mu,v,world){ const t=clamp((Math.abs(v)-15.6)/15.7,0,1); return (LAT[kind]||LAT.car)*mu/(1+.25*(world-1)*t*t*(3-2*t)); }
  /* how sharply the car really turns (1/m, signed) for these front wheels: exact while the tyres hold easily, then it runs wide. Past the
     limit more steering adds nothing, and far past it the sliding front tyres hold a tenth less. */
  function curve(v,steer,wb,A){ const k=Math.tan(steer)/wb, r=v*v*Math.abs(k)/Math.max(A,.1); if(r<=.7) return k;
    const hold=(.7+.3*Math.tanh((r-.7)/.3))*(1-.1*clamp((r-1.5)/2,0,1)); return k*hold/r; }
  /* body roll: a weight on springs, about 3.7 degrees per g, a little overshoot as it settles. o = {roll, rollV} */
  function lean(o,lat,dt){ const to=clamp(lat/G,-1.2,1.2)*.065, w=7.5; o.rollV=(o.rollV||0)+((to-o.roll)*w*w-(o.rollV||0)*2*.6*w)*dt; o.roll+=o.rollV*dt; return to; }
  /* seconds before the car answers the wheel: a touch more at speed */
  const turnLag=v=>lerp(.13,.2,(Math.abs(v)-10)/20);
  return {steerTime,FINE,steerKey,pedalKey,brakeK,latMax,curve,lean,turnLag};
})();
