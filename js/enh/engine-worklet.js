/* AudioWorklet engines (js/enh/sound.js picks one per vehicle). All synthesized — no recordings are used.
   Each engine is built from its own rhythm: every cylinder firing sends a smooth pressure pulse down its exhaust,
   which rings in a pipe resonance and is then muffled. To sound deep on a phone speaker (which can't play the low
   firing note itself), the pulses are kept smooth and periodic so the low harmonics carry the pitch, the pipe
   resonance stays low, the top end is rolled off, and a "body" low-boost is added. (The first versions used sharp,
   noisy pulses and bright pipes, which the owner said sounded like a chain saw — 2026-09-30.)
   Shared parameters (set from js/enh/sound.js):
     rpm   engine speed     load  throttle 0..1 (0 = coasting / overrun)     gain  master volume
     boost 0..1 (turbo engines) how hard the turbo is working */

// one exhaust "bank": a smooth firing pulse -> pipe resonance (state-variable filter) -> gentle saturation ->
// low-pass muffler -> DC removal -> low "body" boost
function bank(){ return {env:0,sm:0,amp:0,low:0,band:0,lp:0,dc:0,dcx:0,body:0}; }
function runBank(bk,c,noise){
  bk.env*=c.dec; bk.sm+=(bk.env-bk.sm)*c.atk;                   // rounded pulse: fast rise, slower fall (no click)
  const ex=bk.sm*bk.amp*(1+noise);
  bk.low+=c.f*bk.band; const hi=ex-bk.low-c.q*bk.band; bk.band+=c.f*hi;
  let y=bk.low*c.lowMix+bk.band*c.bandMix;
  y=Math.tanh(y*c.drive);
  bk.lp+=c.lpA*(y-bk.lp);
  const o=bk.lp-bk.dcx+.997*bk.dc; bk.dcx=bk.lp; bk.dc=o;
  bk.body+=c.bodyA*(o-bk.body);                                  // low shelf: add back the bottom end
  return o+bk.body*c.bodyGain;
}
// o: atkMs, decMs, periodMs (time between firings), fc, q, lowMix, bandMix, drive, lpHz, bodyHz, bodyGain.
// Pulses are kept shorter than the gap between firings, or at high revs they'd run together into a flat (silent) push.
function coefs(sr,o){
  const atkMs=Math.min(o.atkMs,.12*o.periodMs), decMs=Math.min(o.decMs,.3*o.periodMs);
  return {atk:1-Math.exp(-1/(atkMs*.001*sr)), dec:Math.exp(-1/(decMs*.001*sr)), f:2*Math.sin(Math.PI*o.fc/sr), q:o.q,
    lowMix:o.lowMix, bandMix:o.bandMix, drive:o.drive, lpA:1-Math.exp(-2*Math.PI*o.lpHz/sr),
    bodyA:1-Math.exp(-2*Math.PI*o.bodyHz/sr), bodyGain:o.bodyGain}; }
const silence=(L,R,n)=>{ for(let i=0;i<n;i++){ L[i]=0; if(R!==L) R[i]=0; } };

/* AMC Javelin: AMC 401 V8 with true dual exhaust. Cross-plane crank, firing order 1-8-4-3-6-5-7-2 -> uneven runs of
   pulses into each bank (L R R L R L L R): the V8 burble. A long-duration cam gives the idle lope (firing strength and
   engine speed wander at low rpm). Left bank plays left, right bank right. Overrun crackle when lifting at high revs. */
class AMC401 extends AudioWorkletProcessor{
  static get parameterDescriptors(){ return [
    {name:'rpm',defaultValue:700,minValue:60,maxValue:6500,automationRate:'k-rate'},
    {name:'load',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'gain',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}]; }
  constructor(o){ super(); this.sm=o&&o.processorOptions&&o.processorOptions.smooth?1:0; this.ph=0; this.idx=0; this.order=[0,1,1,0,1,0,0,1];
    this.cylAmp=[1,.93,1.04,.88,1.02,.95,1.06,.9]; this.b=[bank(),bank()]; this.wob=0; this.seed=12345; this.pop=0; this.pl=0; }
  rnd(){ this.seed=(this.seed*1664525+1013904223)>>>0; return this.seed/4294967296; }
  process(_in,outputs,P){
    const out=outputs[0], L=out[0], R=out[1]||out[0], n=L.length, sr=sampleRate;
    const rpm0=P.rpm[0], load=P.load[0], gain=P.gain[0];
    if(gain<=1e-4){ silence(L,R,n); return true; }
    const idle=Math.max(0,Math.min(1,1-(rpm0-650)/1400));   // (cranking: below idle, js/enh/ignition.js)
    const c=coefs(sr,{atkMs:1.1, decMs:5.5+6*idle, periodMs:15000/rpm0, fc:Math.min(760,150+rpm0*.045+load*190), q:.72, lowMix:1.8, bandMix:.16+.3*idle,
      drive:.75+load*.8+1.1*idle, lpHz:Math.min(1900,430+load*650+rpm0*.15), bodyHz:170, bodyGain:1.3});
    const lvl=.62+.4*load+.12*Math.min(1,rpm0/3500);
    /* smooth (the Escalade's 6.2): the same cross-plane burble through real mufflers: no cam lope or lazy cylinder, a quiet
       even idle, a lower, deeper pipe and no overrun crackle */
    const q=this.sm; if(q){ c.f*=.82; c.drive=.6+load*.7; c.lpA=1-Math.exp(-2*Math.PI*Math.min(1300,300+load*520+rpm0*.13)/sr); c.bodyGain=1.7; }
    const lope=q?.12*idle:idle;
    for(let i=0;i<n;i++){
      this.wob+=(this.rnd()-.5)*.02; this.wob*=.9995;
      const rpm=rpm0*(1+lope*.045*Math.sin(this.wob*6)+lope*.02*this.wob);
      this.ph+=rpm/60*4/sr;                                    // four firings per crank revolution
      if(this.ph>=1){ this.ph-=1; this.idx=(this.idx+1)&7;
        const bk=this.b[this.order[this.idx]];
        let a=(q?1+(this.cylAmp[this.idx]-1)*.5:this.cylAmp[this.idx])*(.55+.6*load)*(1+(this.rnd()-.5)*(q?.07:.14+.5*idle));
        if(!q&&idle>.4&&this.rnd()<.06*idle) a*=.45;               // a lazy cylinder now and then (big cam at idle)
        if(!q&&load<.05&&rpm0>2200&&this.rnd()<.02) this.pop=1;    // overrun crackle
        bk.env=1; bk.amp=a; }
      const nz=(this.rnd()-.5)*.12;
      const a0=runBank(this.b[0],c,nz), a1=runBank(this.b[1],c,-nz);
      let mixL=a0*.78+a1*.22, mixR=a1*.78+a0*.22;
      if(this.pop>0){ this.pl+=.25*((this.rnd()-.5)-this.pl); const p=this.pl*this.pop*1.4; mixL+=p; mixR+=p*.8; this.pop*=.992; if(this.pop<.01) this.pop=0; }
      L[i]=Math.tanh(mixL*lvl*1.6)*gain; if(R!==L) R[i]=Math.tanh(mixR*lvl*1.6)*gain;
    }
    return true;
  }
}
registerProcessor('amc401',AMC401);

/* Ford Explorer ST: 3.0 L twin-turbo EcoBoost V6 (60°, firing order 1-4-2-5-3-6: the banks fire strictly in turn, an
   even note, three firings per crank revolution). The turbines smooth the exhaust, so it's a smoother drone than the
   V8, with a quiet turbo whistle and whoosh rising with boost and a soft flutter when you lift. (The Navigator's
   3.5 L uses this voice through its own drivetrain.)
   st (0..1, the Explorers): the growl of the ST's pipes under power, after jjcodesnow's recording of a real one pulling from 2,500 to
   4,150 rpm (2026-12-26; only measured, none of it is in the game). There one bank is much louder than the other, so besides the firing
   note (3 per turn) every step of 1.5 per turn between it is about as strong, level up to ~900 Hz and falling away above; letting off
   leaves a hollow note at 6 per turn. Made here by a second, short pulse that comes mostly from one bank, through a ~900 Hz pipe,
   blurred by a few short echoes (the street), with a deep boom round 105 and 160 Hz and the rush of the exhaust (1-6 kHz) under gas. */
const GROWL=4, PIPE=900, LIFT=.5, RUSH=.45, BOOM=8, DEEP=.8, LOUD=.5;
class EcoBoost30 extends AudioWorkletProcessor{
  static get parameterDescriptors(){ return [
    {name:'rpm',defaultValue:650,minValue:60,maxValue:7000,automationRate:'k-rate'},
    {name:'load',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'boost',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'gain',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}]; }
  constructor(o){ super(); this.st=o&&o.processorOptions&&o.processorOptions.st||0; this.se=0; this.sa=0; this.sl=0; this.sb=0; this.sh=0; this.ol=0; this.nl=0; this.nh=0; this.na=0; this.r1=[0,0]; this.r2=[0,0]; this.ap=this.st?[311,523,877].map(n=>({b:new Float32Array(Math.round(n*sampleRate/44100)),i:0})):[]; this.ph=0; this.idx=0; this.cylAmp=[1,.97,1.02,.99,1.01,.96]; this.b=[bank(),bank()];
    this.seed=987654; this.tph=0; this.wl=0; this.wb=0; this.prevBoost=0; this.bov=0; this.bl=0; this.bb=0; }
  rnd(){ this.seed=(this.seed*1664525+1013904223)>>>0; return this.seed/4294967296; }
  process(_in,outputs,P){
    const out=outputs[0], L=out[0], R=out[1]||out[0], n=L.length, sr=sampleRate;
    const rpm=P.rpm[0], load=P.load[0], boost=P.boost[0], gain=P.gain[0];
    if(gain<=1e-4){ silence(L,R,n); this.prevBoost=boost; return true; }
    if(this.prevBoost-boost>.08&&this.prevBoost>.35) this.bov=Math.min(1,this.prevBoost);
    this.prevBoost=boost;
    const c=coefs(sr,{atkMs:.9, decMs:4.2, periodMs:20000/rpm, fc:Math.min(950,175+rpm*.058+load*230), q:.66, lowMix:1.6, bandMix:.24,
      drive:.85+load*.7, lpHz:Math.min(2300,520+load*850+rpm*.19), bodyHz:190, bodyGain:1.1});
    const lvl=.55+.32*load+.15*Math.min(1,rpm/4500);
    const tf=2200+4200*boost, tw=2*Math.PI*tf/sr, wA=.006*boost*boost;
    const wf=2*Math.sin(Math.PI*Math.min(2200,600+700*boost)/sr), wAmp=.022*boost*(.3+.7*load);
    const bf=2*Math.sin(Math.PI*700/sr);
    const st=this.st, rv=Math.max(0,Math.min(1,(rpm-900)/1200)), gr=st*rv*(LIFT+(1-LIFT)*Math.pow(load,.8))*GROWL, base=1-st*.55*rv*load, over=st*rv*(1-Math.min(1,load*3))*.05, up=1+LOUD*st*rv;
    const rush=st*rv*(.55+.45*load)*RUSH, nA=1-Math.exp(-2*Math.PI*4000/sr), nB=1-Math.exp(-2*Math.PI*1100/sr);
    const res=f=>2*Math.sin(Math.PI*f/sr), b1=res(105), b2=res(160);
    const gD=Math.exp(-1/(.00022*sr)), gF=2*Math.sin(Math.PI*PIPE/sr), gH=1-Math.exp(-2*Math.PI*110/sr);
    for(let i=0;i<n;i++){
      this.ph+=rpm/60*3/sr;                                    // three firings per crank revolution
      if(this.ph>=1){ this.ph-=1; this.idx=(this.idx+1)%6;
        const bk=this.b[this.idx&1]; bk.env=1; bk.amp=this.cylAmp[this.idx]*(.5+.55*load)*(1+(this.rnd()-.5)*.06);
        if(st) this.se+=(this.idx&1?.1:1)*(1+(this.rnd()-.5)*.3); }                              // each firing of the loud bank a little different: rough, not a buzz
      const nz=(this.rnd()-.5)*.1;
      const a0=runBank(this.b[0],c,nz), a1=runBank(this.b[1],c,-nz);
      const mixL=a0*.62+a1*.38, mixR=a1*.62+a0*.38;          // quad tips: wide but centred
      this.tph+=tw*(1+.004*Math.sin(this.tph*.0007)); if(this.tph>6.283185307) this.tph-=6.283185307;
      const nzz=this.rnd()-.5; this.wl+=wf*this.wb; const wh=nzz-this.wl-.6*this.wb; this.wb+=wf*wh;
      let s=Math.sin(this.tph)*wA+this.wb*wAmp;
      if(st){ this.se*=gD; this.sa+=(gr-this.sa)*.002; this.ol+=(over-this.ol)*.0006; const e=this.se*(1+nzz*.5);
        this.sl+=gF*this.sb; const gh=e-this.sl-.8*this.sb; this.sb+=gF*gh; this.sh+=gH*(this.sl-this.sh);
        let g=Math.tanh((this.sl-this.sh)*this.sa*2.2)*.5;
        for(const a of this.ap){ const d=a.b[a.i], v=g+d*.55; a.b[a.i]=v; g=d-v*.55; if(++a.i>=a.b.length) a.i=0; }                       // short echoes: the pulses run together
        const bx=this.sh*this.sa*BOOM; this.r1[0]+=b1*this.r1[1]; this.r1[1]+=b1*(bx-this.r1[0]-.16*this.r1[1]); this.r2[0]+=b2*this.r2[1]; this.r2[1]+=b2*(bx*.6-this.r2[0]-.16*this.r2[1]);
        this.na+=(rush-this.na)*.001; this.nl+=nA*(nzz-this.nl); this.nh+=nB*(this.nl-this.nh);
        s+=g+Math.tanh(this.r1[1]+this.r2[1])*DEEP+(this.nl-this.nh)*this.na+Math.sin(this.ph*2*6.283185307)*this.ol; }
      if(this.bov>0){ const flutter=.6+.4*Math.sin(i*2*Math.PI*24/sr+this.bov*40);
        this.bl+=bf*this.bb; const bh=(this.rnd()-.5)-this.bl-.8*this.bb; this.bb+=bf*bh;
        s+=this.bb*.06*this.bov*flutter; this.bov*=.99985; if(this.bov<.02) this.bov=0; }
      const oL=(Math.tanh(mixL*lvl*1.7)*base+s)*gain*up, oR=(Math.tanh(mixR*lvl*1.7)*base+s)*gain*up;
      L[i]=st?Math.tanh(oL):oL; if(R!==L) R[i]=st?Math.tanh(oR):oR;                          // loud, but it never crackles
    }
    return true;
  }
}
registerProcessor('ecoboost30',EcoBoost30);

/* John Deere tractor: PowerTech 6.8 L inline-six turbo diesel (as in the 6R row-crop tractors). One bank, firing
   order 1-5-3-6-2-4, three firings per revolution, 850 rpm idle to ~2,100 rated. Out of one vertical stack, so it's
   mono and boomy: long, round pulses into a low stack resonance. On top: the diesel's combustion knock (a short
   "clatter" tick each firing, most noticeable at idle and light load), a low turbo whine and a governor that holds the
   engine speed (sound.js sets rpm from the throttle, not road speed — the IVT transmission does the rest). */
class JD68 extends AudioWorkletProcessor{
  static get parameterDescriptors(){ return [
    {name:'rpm',defaultValue:850,minValue:60,maxValue:2600,automationRate:'k-rate'},
    {name:'load',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'boost',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'gain',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}]; }
  constructor(){ super(); this.ph=0; this.idx=0; this.cylAmp=[1,.95,1.03,.97,1.02,.94]; this.b=bank();
    this.seed=24680; this.k=0; this.kl=0; this.kb=0; this.tph=0; this.wob=0; }
  rnd(){ this.seed=(this.seed*1664525+1013904223)>>>0; return this.seed/4294967296; }
  process(_in,outputs,P){
    const out=outputs[0], L=out[0], R=out[1]||out[0], n=L.length, sr=sampleRate;
    const rpm0=P.rpm[0], load=P.load[0], boost=P.boost[0], gain=P.gain[0];
    if(gain<=1e-4){ silence(L,R,n); return true; }
    const c=coefs(sr,{atkMs:1.6, decMs:9, periodMs:20000/rpm0, fc:Math.min(430,80+rpm0*.075+load*110), q:.8, lowMix:2, bandMix:.12,
      drive:.9+load*.9, lpHz:Math.min(1300,380+load*420+rpm0*.18), bodyHz:150, bodyGain:1.5});
    const lvl=.55+.45*load+.1*Math.min(1,rpm0/2100);
    const kf=2*Math.sin(Math.PI*1050/sr), kDec=Math.exp(-1/(.0028*sr)), kAmt=.2*(1-.55*load)*(.6+.4*Math.max(0,1-(rpm0-850)/1300));
    const tw=2*Math.PI*(1300+1900*boost)/sr, tA=.004*boost;
    for(let i=0;i<n;i++){
      this.wob+=(this.rnd()-.5)*.01; this.wob*=.9993;            // the governor hunts a little
      const rpm=rpm0*(1+.006*this.wob);
      this.ph+=rpm/60*3/sr;
      if(this.ph>=1){ this.ph-=1; this.idx=(this.idx+1)%6;
        this.b.env=1; this.b.amp=this.cylAmp[this.idx]*(.55+.65*load)*(1+(this.rnd()-.5)*.08);
        this.k=kAmt*(.8+.4*this.rnd()); }                        // combustion knock
      let y=runBank(this.b,c,(this.rnd()-.5)*.1);
      // knock: a short ringing tick (band-passed noise around 1 kHz), kept low so it reads as clatter, not hiss
      const kn=(this.rnd()-.5)*this.k; this.k*=kDec;
      this.kl+=kf*this.kb; const kh=kn-this.kl-.35*this.kb; this.kb+=kf*kh;
      this.tph+=tw; if(this.tph>6.283185307) this.tph-=6.283185307;
      y=Math.tanh(y*lvl*1.7)+this.kb*.55+Math.sin(this.tph)*tA;
      L[i]=y*gain; if(R!==L) R[i]=y*gain;
    }
    return true;
  }
}
registerProcessor('jd68',JD68);

/* Tesla Model Y (2023 Long Range AWD): no engine, and very quiet inside (owner 2026-12-12: "very little sound, but there
   is a humming sound when in reverse… the drive sound should be just a faint whirring from the motors"):
   - motor whir: the permanent-magnet motors and their single-speed (9:1) gearbox sing a few clean tones locked to motor
     speed (rpm here is motor rpm, ~6,300 at 60 mph), rising smoothly with speed with no gear changes. Faint; a little
     more when you press hard, a touch under regen, almost nothing when just rolling.
   - inverter: a very faint high hiss under power.
   - reversing sound (rev = 1 while in reverse): two soft steady tones at 330 / 352 Hz with a low 92 Hz hum, heard even when
     stopped in R, measured from the owner's recording (see the reversing block below). The forward pedestrian warning sound plays outside the car, so inside it is only a trace.
   Tyre and wind noise come from js/enh/feel.js as for every car. */
const HA=1.2;       /* the reversing block's low hum level */
class Tesla extends AudioWorkletProcessor{
  static get parameterDescriptors(){ return [
    {name:'rpm',defaultValue:0,minValue:0,maxValue:20000,automationRate:'k-rate'},
    {name:'load',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'},
    {name:'speed',defaultValue:0,minValue:0,maxValue:80,automationRate:'k-rate'},
    {name:'rev',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'gain',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}]; }
  constructor(){ super(); this.p=[0,0,0,0]; this.a=[0,0,0,0]; this.seed=13579; this.hl=0; this.hb=0; this.al=0; this.ab=0; this.av=0; this.rv=0; this.r1=0; this.r2=0; this.trem=0; }
  rnd(){ this.seed=(this.seed*1664525+1013904223)>>>0; return this.seed/4294967296; }
  process(_in,outputs,P){
    const out=outputs[0], L=out[0], R=out[1]||out[0], n=L.length, sr=sampleRate, TAU=6.283185307;
    const rpm=P.rpm[0], load=P.load[0], v=P.speed[0], rev=P.rev[0], gain=P.gain[0];
    if(gain<=1e-4){ silence(L,R,n); return true; }
    const fr=rpm/60, pw=Math.max(0,load), rg=Math.max(0,-load);
    // motor tones (orders of the motor speed) and the gearbox mesh, each fading in with speed
    const vin=Math.min(1,v/3);
    const f=[fr*4.5, fr*9.02, fr*13.5, fr*29.7];                      // the last one: gear mesh, high and faint
    const tgt=[(.018+.085*pw+.035*rg)*vin, (.007+.04*pw+.012*rg)*vin, (.002+.012*pw)*vin, (.0015+.008*pw+.003*rg)*vin];
    for(let k=0;k<4;k++) if(f[k]>sr*.45) tgt[k]=0;
    // inverter hiss (band-passed noise ~7 kHz) under power
    const hf=2*Math.sin(Math.PI*Math.min(7000,sr*.4)/sr), hA=.004*pw*vin;
    // forward pedestrian warning (outside the car): only a trace inside, below 19 mph
    const avas=rev>.5?0:v<.15?0:v<.6?(v-.15)/.45:v<6.7?.25:Math.max(0,.25*(1-(v-6.7)/2.2));
    const af1=TAU*(196+v*9)/sr, af2=TAU*(293+v*12)/sr, abf=2*Math.sin(Math.PI*(420+v*25)/sr);
    for(let i=0;i<n;i++){
      let y=0;
      for(let k=0;k<4;k++){ this.a[k]+=(tgt[k]-this.a[k])*.0006; this.p[k]+=TAU*f[k]/sr; if(this.p[k]>TAU) this.p[k]-=TAU; y+=Math.sin(this.p[k])*this.a[k]; }
      const nz=this.rnd()-.5;
      this.hl+=hf*this.hb; const hh=nz-this.hl-.5*this.hb; this.hb+=hf*hh; y+=this.hb*hA;
      this.av+=(avas-this.av)*.0004; this.rv+=(rev-this.rv)*.0003;
      if(this.av>.002||this.rv>.002){ this.trem+=TAU*3.1/sr; if(this.trem>TAU) this.trem-=TAU; }
      if(this.av>.002){
        this.al+=af1; if(this.al>TAU) this.al-=TAU; this.ab+=af2; if(this.ab>TAU) this.ab-=TAU;
        const tone=Math.sin(this.al)*.55+Math.sin(this.ab)*.35+Math.sin(this.al*2)*.08;
        this.ah=(this.ah||0)+abf*(this.ahb||0); const ah=nz-this.ah-.9*(this.ahb||0); this.ahb=(this.ahb||0)+abf*ah;   // soft whoosh
        y+=(tone*.10+this.ahb*.05)*this.av*(.85+.15*Math.sin(this.trem)); }
      if(this.rv>.002){
        /* the reversing sound, measured from the owner's recording of a Model Y backing up (2026-12-12): two steady tones about a
           semitone-and-a-half apart (330 and 352 Hz, the pair wandering slowly between ~316 and ~360 Hz), a swell in level about
           once a second, and a soft low hum at 92 Hz with a few neighbours (129 / 173 Hz) underneath. No noise: the recording's hiss and
           rustle made it crunchy (owner: "doesn't have the crunch, just the back up") */
        this.rt=(this.rt||0)+1/sr; const wd=14*Math.sin(TAU*.07*this.rt)+8*Math.sin(TAU*.19*this.rt+1)+Math.min(v,5)*1.2, g1=330+wd, g2=g1*1.067;
        this.r1+=TAU*g1/sr; if(this.r1>TAU) this.r1-=TAU; this.r2+=TAU*g2/sr; if(this.r2>TAU) this.r2-=TAU;
        this.r3=(this.r3||0)+TAU*92/sr; if(this.r3>TAU) this.r3-=TAU; this.r4=(this.r4||0)+TAU*129/sr; if(this.r4>TAU) this.r4-=TAU; this.r5=(this.r5||0)+TAU*173/sr; if(this.r5>TAU) this.r5-=TAU;
        const sw=.72+.28*Math.sin(TAU*.8*this.rt+.6*Math.sin(TAU*.23*this.rt)), hum=Math.sin(this.r3)*.34+Math.sin(this.r4)*.12+Math.sin(this.r5)*.1;
        y+=((Math.sin(this.r1)*.55+Math.sin(this.r2)*.5)*sw+hum*(.85+.15*Math.sin(TAU*.5*this.rt))*HA)*.17*this.rv; }
      const o=Math.tanh(y*1.4)*gain; L[i]=o; if(R!==L) R[i]=o;
    }
    return true;
  }
}
registerProcessor('tesla',Tesla);


/* Snowmobile (CARS.snowmobile): a 4-stroke ~900 cc inline triple under the hood, through a CVT. Three firings every two
   revolutions (firing order 1-2-3, 240° apart, so it's even) — a smooth, busy hum, ~1,700 rpm idle to ~8,500, out of
   one short muffler: a mid pipe resonance, rolled off well below the "chain saw" band, with a body boost so the low
   harmonics carry the pitch on a phone. sound.js sets rpm from the CVT model: it jumps to the clutch speed when you
   squeeze the throttle and holds there while the sled gathers speed. On top: the drive belt's whine (rising with the
   sled's speed, speed param) and the track's soft whirr / clatter over the slide rails. */
class Sled extends AudioWorkletProcessor{
  static get parameterDescriptors(){ return [
    {name:'rpm',defaultValue:1700,minValue:60,maxValue:9500,automationRate:'k-rate'},
    {name:'load',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'speed',defaultValue:0,minValue:0,maxValue:80,automationRate:'k-rate'},
    {name:'gain',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}]; }
  constructor(){ super(); this.ph=0; this.idx=0; this.cylAmp=[1,.94,1.04]; this.b=bank(); this.seed=97531;
    this.bp=0; this.tp=0; this.tl=0; this.tb=0; this.wob=0; this.lp2=0; }
  rnd(){ this.seed=(this.seed*1664525+1013904223)>>>0; return this.seed/4294967296; }
  process(_in,outputs,P){
    const out=outputs[0], L=out[0], R=out[1]||out[0], n=L.length, sr=sampleRate, TAU=6.283185307;
    const rpm0=P.rpm[0], load=P.load[0], v=P.speed[0], gain=P.gain[0];
    if(gain<=1e-4){ silence(L,R,n); return true; }
    const c=coefs(sr,{atkMs:1.1, decMs:5.5, periodMs:40000/rpm0, fc:Math.min(620,150+rpm0*.042+load*90), q:.85, lowMix:1.8, bandMix:.16,
      drive:1+load*.7, lpHz:Math.min(1500,520+load*420+rpm0*.08), bodyHz:170, bodyGain:1.35});
    const lvl=.5+.5*load+.12*Math.min(1,rpm0/8000);
    // drive belt: a soft whine locked to the secondary clutch (road speed), loudest pulling hard
    const bw=TAU*Math.min(1800,220+v*34)/sr, bA=.018*Math.min(1,v/6)*(.4+.6*load);
    // track: lugs passing the slide rails (~13 a second per m/s) — a band of noise whose level pulses with the lugs
    const tf=2*Math.sin(Math.PI*Math.min(1400,380+v*22)/sr), lug=TAU*Math.min(400,v*13.1)/sr, tA=.07*Math.min(1,v/5);
    const lpB=1-Math.exp(-2*TAU/2/sr*2400);
    for(let i=0;i<n;i++){
      this.wob+=(this.rnd()-.5)*.012; this.wob*=.9992;
      const rpm=rpm0*(1+.004*this.wob);
      this.ph+=rpm/60*1.5/sr;
      if(this.ph>=1){ this.ph-=1; this.idx=(this.idx+1)%3;
        this.b.env=1; this.b.amp=this.cylAmp[this.idx]*(.5+.7*load)*(1+(this.rnd()-.5)*.06); }
      let y=runBank(this.b,c,(this.rnd()-.5)*.08);
      y=Math.tanh(y*lvl*1.6);
      this.bp+=bw; if(this.bp>TAU) this.bp-=TAU;
      this.tp+=lug; if(this.tp>TAU) this.tp-=TAU;
      const nz=this.rnd()-.5; this.tl+=tf*this.tb; const th=nz-this.tl-.6*this.tb; this.tb+=tf*th;
      const tr=this.tb*tA*(.55+.45*Math.sin(this.tp));
      let o=y+Math.sin(this.bp)*bA+Math.sin(this.bp*2.01)*bA*.3+tr;
      this.lp2+=lpB*(o-this.lp2); o=this.lp2;                       // keep the top end soft
      o*=gain; L[i]=o; if(R!==L) R[i]=o;
    }
    return true;
  }
}
registerProcessor('sled',Sled);
