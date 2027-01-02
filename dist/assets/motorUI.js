import { motorSpecs, makePowertrain } from "./powertrain.js?v=shift2";
import { createMotorAudio } from "./motorAudio.js?v=m1";

export function installMotors(state,cars,preferences){
  const el=id=>document.getElementById(id);
  const audio=createMotorAudio();
  const keys={KeyE:1,KeyQ:-1};
  let unmuted=preferences.getItem("plb.motorEnabled")!=="0";
  let volume=Number(preferences.getItem("plb.motorVolume")??45);
  let assist=preferences.getItem("plb.motorAssist")==="1";
  let preview=null,prevKey="",start=0,previous=0;
  const manual=()=>motorSpecs[state.vehicle].selectable;
  const player=()=>cars[0]?.gearbox;
  function refresh(){
    const cfg=motorSpecs[state.vehicle];
    el("engineInfo").textContent=cfg.engine+" · "+cfg.gearText;
    el("assistBox").hidden=!manual();
    el("assistToggle").checked=assist;
    if(player())player().assist=manual()&&assist;
    el("shiftPads").classList.toggle("available",manual()&&!assist);
    el("driveHint").textContent=manual()?(assist?"T – wyłącz asystę":"Q / E – biegi · T – asysta"):cfg.box==="CVT"?"CVT":"Automat";
    el("volMotor").value=volume;
    el("volMotor").title="Silnik "+volume+"%";
    el("muteDrive").textContent=unmuted&&volume>0?"Silnik ✓":"Silnik ×";
    el("muteDrive").setAttribute("aria-pressed",String(unmuted&&volume>0));
    el("muteDrive").title=unmuted?"Wycisz silnik (M)":"Włącz silnik (M)";
    audio.enable(unmuted);audio.setVolume(volume/100);
  }
  function toggle(){
    unmuted=!unmuted||volume===0;
    if(unmuted){audio.unlock();if(!volume)volume=45}
    preferences.setItem("plb.motorEnabled",unmuted?"1":"0");
    preferences.setItem("plb.motorVolume",String(volume));refresh();
  }
  function help(v){
    assist=v;preferences.setItem("plb.motorAssist",v?"1":"0");refresh();
  }
  function shift(dir){
    if(state.mode!=="racing"||state.finished[0]!=null||!manual()||assist)return;
    player()?.shift(dir);
  }
  addEventListener("keydown",e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||state.mode==="menu")return;
    if(keys[e.code])shift(keys[e.code]);
    if(e.code==="KeyM")toggle();
    if(e.code==="KeyT"&&manual())help(!assist);
  });
  for(const [id,dir] of [["tDown",-1],["tUp",1]]){
    el(id).addEventListener("pointerdown",e=>{e.preventDefault();shift(dir)});
  }
  el("muteDrive").addEventListener("click",toggle);
  el("assistToggle").addEventListener("change",e=>help(e.target.checked));
  el("volMotor").addEventListener("input",e=>{
    volume=Number(e.target.value);unmuted=volume>0;
    preferences.setItem("plb.motorEnabled",unmuted?"1":"0");
    preferences.setItem("plb.motorVolume",String(volume));refresh();
  });
  el("vehicles").addEventListener("click",refresh);
  function stop(){
    preview=null;audio.stop();el("srListen").textContent="Posłuchaj";
  }
  function tryMotor(){
    if(preview){stop();return}
    const key=el("srStats").dataset.vehicle;
    if(!motorSpecs[key])return;
    if(!unmuted||!volume)toggle();
    if(!audio.unlock()){el("srListen").textContent="Brak audio";return}
    preview=makePowertrain({key,vmax:30,power:35000,launch:7000});
    start=previous=performance.now();
  }
  el("srListen").addEventListener("click",tryMotor);
  function studio(now){
    const key=el("srStats").dataset.vehicle;
    if(key!==prevKey){
      if(preview&&preview.cfg!==motorSpecs[key])stop();
      prevKey=key;
      const cfg=motorSpecs[key];
      if(cfg)el("srEngine").textContent=cfg.engine+" · "+cfg.gearText;
    }
    if(!preview)return;
    const t=(now-start)/1000,dt=Math.min(.09,Math.max(0,(now-previous)/1000));
    previous=now;
    if(t>5.5){stop();return}
    const v=t<.7?0:t<1.6?.46:t<2.35?0:t<4.2?.93:0;
    const p=preview,c=p.cfg;
    p.rpm+=(c.idle+(c.limit-c.idle)*v-p.rpm)*(1-Math.exp(-dt/(v?.39:.30)));
    p.load+=(v-p.load)*(1-Math.exp(-dt/.1));
    if(c.charge==="turbo"||c.charge==="twin")p.boost+=(v-p.boost)*(1-Math.exp(-dt/.27));
    audio.play(p);
    el("srListen").textContent="■ "+Math.round(p.rpm/50)*50+" obr./min";
  }
  function frame(){
    if(state.mode==="menu"||state.finished[0]!=null){
      if(preview)stop();else audio.stop();
      return;
    }
    const p=player();if(!p)return;
    audio.play(p,state.view==="cockpit");
    const rpm=p.rpm/p.cfg.limit;
    const hot=rpm>.9||p.blocked>0;
    el("hGear").textContent=p.display();
    el("driveType").textContent=p.blocked>0?"OBROTY ↑":p.assist?"ASYSTA":p.cfg.box;
    el("hRpm").textContent=Math.round(p.rpm/25)*25;
    el("rpmFill").style.transform="scaleX("+Math.min(rpm,1)+")";
    el("speedo").classList.toggle("revHigh",hot);
  }
  el("srBack").addEventListener("click",stop);
  el("srSelect").addEventListener("click",stop);
  addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
  refresh();
  return {frame,studio,stop,refresh,start(){if(unmuted)audio.unlock();refresh()}};
}
