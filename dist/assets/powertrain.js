// Przełożenia i obroty są parametrami symulacji. Zachowujemy moc, masę i vmax z vehicleSpecs.
// Skala przełożeń obejmuje przekładnię główną. Prędkość w m/s, obroty w obr./min.
const five=[3.45,2.13,1.52,1.18,.945], six=[2.92,2.09,1.64,1.35,1.15,.995];
function profile(engine,box,layout,charge,idle,limit,tone,ratios=five) {
  const title={MT:"manualna",AT:"automat",SEQ:"sekwencyjna",CVT:"CVT"}[box];
  return {engine,box,layout,charge,idle,limit,tone,ratios,
    gearText:box==="CVT"?"CVT":ratios.length+" biegów · "+title,
    selectable:box==="MT"||box==="SEQ"};
}
export const motorSpecs={
  st4:profile("1.9 TDI","MT","diesel","turbo",880,4750,.76,[3.78,2.12,1.46,1.09,.86]),
  cvtmt:profile("1.6 turbo · benzyna","CVT","R4","turbo",900,6850,1.13,[]),
  kaimek:profile("1.6 kompresor · benzyna","AT","R4","super",860,6600,1.04,[3.65,2.18,1.52,1.15,.92]),
  tomalowoz:profile("3.0 V6 · benzyna","MT","V6","na",800,6600,.9),
  barracuda:profile("VTR1000 · V2","SEQ","V2","na",1250,9700,.82,six),
  jarecki:profile("1.8 turbo · benzyna","MT","R4","turbo",940,7050,1.12,[3.46,2.1,1.51,1.17,.92]),
  bakowoz:profile("3.2 V6 · benzyna","MT","V6","na",770,6350,.76,[3.58,2.09,1.45,1.11,.9]),
  sruba:profile("ZZR1400 · R4","SEQ","bike","na",1150,11000,1.45,[2.67,1.95,1.53,1.3,1.15,1.03]),
  pawol:profile("1.6 turbo + kompresor · benzyna","MT","R4","twin",930,7050,1.21),
  wiktorowoz:profile("2.0 R4 · benzyna","MT","R4","na",840,6550,.93),
  bujak:profile("1.8 turbo · benzyna","MT","R4","turbo",890,6650,.86,[3.75,2.13,1.48,1.13,.91]),
  luki:profile("1.8 turbo · benzyna","MT","R4","turbo",920,6900,1.01,[3.31,2.08,1.5,1.14,.91]),
};
const clamp01=x=>Math.max(0,Math.min(1,x));
const follow=(a,b,t,dt)=>a+(b-a)*(1-Math.exp(-dt/t));
export function makePowertrain(spec){
  const cfg=motorSpecs[spec.key], {box,ratios,idle,limit,layout,charge}=cfg;
  const top=spec.vmax*1.03, last=ratios.length, reference=ratios[last-1]||1;
  const cutTime=box==="SEQ"?.078:box==="AT"?.19:.265;
  const maxSpeed=g=>top*reference/ratios[g-1];
  const d={
    cfg,assist:false,
    reset(){
      Object.assign(this,{gear:1,rpm:idle,reverse:false,load:0,boost:0,cut:0,lock:0,blip:0,
        shaft:0,ratio:1,limiting:false,braking:1,force:0,shifted:0,blocked:0});
    },
    shift(dir){
      const next=this.gear+dir;
      if(box==="CVT"||this.reverse||this.cut>0||next<1||next>last)return false;
      if(dir<0&&this.shaft>maxSpeed(next)*.992){this.blocked=.55;return false}
      this.gear=next;
      this.cut=cutTime;
      this.lock=cutTime+.24;
      this.blip=dir<0?.12:0;
      this.shifted++;
      return true;
    },
    update(dt,wheelSpeed,bodySpeed,gas){
      this.cut=Math.max(0,this.cut-dt);
      this.lock=Math.max(0,this.lock-dt);
      this.blocked=Math.max(0,this.blocked-dt);
      this.blip=Math.max(0,this.blip-dt);
      if(gas<0&&!spec.noReverse&&!this.reverse){this.reverse=true;this.gear=1;this.cut=0}
      if(gas>0||(gas===0&&bodySpeed>1))this.reverse=false;
      const speed=Math.max(0,wheelSpeed*(this.reverse?-1:1)), throttle=Math.abs(gas);
      this.shaft=speed;
      const cvt=box==="CVT", automatic=box==="AT"||this.assist;
      if(!this.reverse&&!cvt&&automatic&&this.cut===0){
        const up=.54+.35*throttle;
        // Podczas hamowania zablokowane koła zaniżają obroty po redukcji.
        const roadSpeed=Math.max(speed,bodySpeed);
        const down=layout==="diesel" ? .34+.22*throttle
          : box==="SEQ" ? .43+.27*throttle : .38+.25*throttle;
        let target=this.gear;
        // Zostaw zapas do zmiany w górę. Sekwencja schodzi po jednym biegu.
        while(target>1 && roadSpeed<down*maxSpeed(target)
          && roadSpeed<=(up-.08)*maxSpeed(target-1)){
          target--;
          if(box==="SEQ")break;
        }
        if(target<this.gear)this.shift(target-this.gear);
        else if(this.lock===0&&this.gear<last&&throttle>.02&&speed>up*maxSpeed(this.gear))this.shift(1);
      }
      // Automatyczne sprzęgło rozłącza napęd na postoju. CVT dobiera przełożenie bez stopni.
      let ceiling;
      if(this.reverse)ceiling=top*.35;
      else if(cvt){
        const target=.26+.60*throttle;
        const want=Math.max(1,Math.min(4.8,target*top/Math.max(speed,1)));
        this.ratio=follow(speed<1?4.8:this.ratio,want,.18,dt);
        ceiling=top/this.ratio;
      }else ceiling=maxSpeed(this.gear);
      const sync=speed/ceiling, opening=clamp01(1-this.cut/cutTime);
      const clutch=clamp01((opening-.32)*1.6);
      const launch=(cvt?.51:box==="AT"?.36:box==="SEQ"?.32:.27);
      const free=idle+(limit*launch-idle)*throttle;
      const targetRPM=Math.max(free,limit*sync)+limit*this.blip;
      this.rpm=follow(this.rpm,Math.min(limit*1.015,targetRPM),this.cut>0?.063:sync<.25?.115:.057,dt);
      this.limiting=sync>=1||this.limiting&&sync>.968;
      const demand=this.limiting?0:throttle*clutch;
      this.load=follow(this.load,demand,demand>this.load?.05:.034,dt);
      const r=clamp01(this.rpm/limit);
      const turbo=charge==="turbo"||charge==="twin";
      this.boost=follow(this.boost,turbo?this.load*clamp01((r-.17)*2.1):0,layout==="diesel"?.24:.155,dt);
      // Przeliczenie momentu silnika na siłę na obwodzie opony.
      const crest=layout==="diesel"?.53:box==="SEQ"?.78:.66;
      const curve=1-.60*(r-crest)**2;
      const boost=turbo?1-(charge==="twin"?.065:.155)*(1-this.boost):1;
      const ratioForce=spec.power*1.08*curve*boost/ceiling;
      const starting=(1-clamp01(sync/launch))*(this.gear===1||cvt?1:.18);
      const pull=ratioForce+(spec.launch-ratioForce)*starting*.72;
      this.force=demand*Math.min(spec.launch,Math.min(pull,spec.power/Math.max(speed,.5)));
      this.braking=clutch*(.48+.65*r+.13*(top/ceiling-1))*clamp01(sync*6);
      return this.force;
    },
    display(){
      if(this.reverse)return "R";
      if(box==="CVT")return "D";
      return (box==="AT"||this.assist?"D":"")+this.gear;
    },
  };
  d.reset();
  return d;
}
