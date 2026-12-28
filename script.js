const $ = id => document.getElementById(id);
const video=$("camera"), canvas=$("sampleCanvas"), ctx=canvas.getContext("2d",{willReadFrequently:true});
let stream=null,running=false,frames=[],startedAt=0,raf=0,timer=null,lang="ar",lastEstimate=null;
const words={
 ar:{ready:"جاهز للقياس",measuring:"جارٍ جمع الإشارة…",place:"ثبّتي الهاتف على باطن المعصم فوق منطقة النبض.",collect:"اجمعي الإشارة 30 ثانية دون حركة أو ضغط قوي.",weak:"الإشارة غير كافية. عدّلي موضع الهاتف وثبّتيه.",quality:"جودة الإشارة",duration:"مدة القياس",normal:"ضمن النطاق المعتاد للبالغين أثناء الراحة",high:"أعلى من النطاق المعتاد أثناء الراحة",low:"أقل من النطاق المعتاد أثناء الراحة",invalid:"لم نحصل على إشارة موثوقة؛ لم تُحفظ قراءة.",danger:"قراءة خارج النطاق المعتاد بوضوح. أعيدي القياس وتحققي بجهاز موثوق.",startError:"تعذر تشغيل الكاميرا. استخدمي HTTPS واسمحي بالوصول.",empty:"لا توجد قياسات محفوظة بعد.",estimate:"تقدير أولي فقط",offline:"التطبيق جاهز للعمل دون اتصال بعد تحميله أول مرة."},
 en:{ready:"Ready",measuring:"Collecting signal…",place:"Hold the phone on the inner wrist over the pulse area.",collect:"Collect for 30 seconds. Keep still and avoid firm pressure.",weak:"Signal is insufficient. Reposition and hold still.",quality:"Signal quality",duration:"Duration",normal:"Within the usual adult resting range",high:"Above the usual adult resting range",low:"Below the usual adult resting range",invalid:"No reliable signal; no result was saved.",danger:"Clearly outside the usual range. Repeat and verify with a validated device.",startError:"Camera unavailable. Use HTTPS and allow access.",empty:"No saved measurements yet.",estimate:"Preliminary estimate only",offline:"Ready for offline use after the first load."}
};
function tr(k){return words[lang][k]||k}
function msg(s){$("message").textContent=s}
function setSafety(kind,text){$("safetyStatus").className="safety-status "+kind;$("safetyStatus").textContent=text}
function quality(q){$("signalQuality").textContent=q>=65?(lang==="ar"?"جيدة":"Good"):q>=35?(lang==="ar"?"متوسطة":"Fair"):(lang==="ar"?"ضعيفة":"Weak");$("qualityBar").style.width=q+"%"}
function timerTick(){
 const remaining=Math.max(0,30000-(Date.now()-startedAt));
 const seconds=Math.ceil(remaining/1000);
 $("timer").textContent="00:"+String(seconds).padStart(2,"0");
 if(remaining<=0 && running) stop(true);
}
async function torch(track){try{await track.applyConstraints({advanced:[{torch:true}]})}catch(e){msg(lang==="ar"?"قد لا يدعم هذا الهاتف تشغيل الفلاش من المتصفح.":"This browser/device may not support torch control.")}}
async function start(){
 if(running)return;
 if(!navigator.mediaDevices?.getUserMedia){msg(tr("startError"));return}

 // يبدأ احتساب الثلاثين ثانية فور الضغط على زر البدء.
 running=true;
 frames=[];
 lastEstimate=null;
 startedAt=Date.now();
 $("timer").textContent="00:30";
 $("startBtn").disabled=true;
 $("stopBtn").disabled=false;
 $("statusText").textContent=tr("measuring");
 document.querySelector(".live-dot").classList.add("active");
 $("resultHint").textContent=tr("collect");
 msg(tr("place"));
 timer=setInterval(timerTick,100);

 try{
  stream=await navigator.mediaDevices.getUserMedia({
   audio:false,
   video:{
    facingMode:{ideal:"environment"},
    width:{ideal:640},
    height:{ideal:480},
    frameRate:{ideal:30,max:30}
   }
  });

  // إذا انتهت الثلاثون ثانية أثناء انتظار إذن الكاميرا، نغلق البث فور وصوله.
  if(!running){
   stream.getTracks().forEach(t=>t.stop());
   stream=null;
   return;
  }

  video.srcObject=stream;
  await video.play();

  if(!running)return;

  const track=stream.getVideoTracks()[0];
  await torch(track);

  if(!running)return;

  video.classList.add("visible");
  $("cameraOverlayText").hidden=true;
  sample();
 }catch(e){
  msg(tr("startError"));
  stop(false);
 }
}
function sample(){
 if(!running)return;
 if(video.readyState>=2){
  ctx.drawImage(video,0,0,96,96);
  const d=ctx.getImageData(24,24,48,48).data;let r=0,g=0,b=0,n=0;
  for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];n++}
  frames.push({t:performance.now(),v:(r/n+g/n+b/n)/3,red:r/n,green:g/n});
  if(frames.length>1500)frames.shift();
  const recent=frames.slice(-90);const vals=recent.map(x=>x.v);const mean=vals.reduce((a,b)=>a+b,0)/Math.max(vals.length,1);
  const sd=Math.sqrt(vals.reduce((a,v)=>a+(v-mean)**2,0)/Math.max(vals.length,1));
  quality(Math.max(0,Math.min(100,Math.round(sd*7))));
  if(frames.length>90 && frames.length%30===0) estimate(false);
 }
 raf=requestAnimationFrame(sample)
}
function estimate(final=true){
 const data=frames.slice(-Math.min(frames.length,900));if(data.length<90){if(final)msg(tr("invalid"));return}
 const xs=data.map(x=>x.t), raw=data.map(x=>x.v), dt=(xs.at(-1)-xs[0])/Math.max(1,xs.length-1);
 const hz=1000/dt;if(hz<10||hz>60){if(final)msg(tr("invalid"));return}
 const mean=raw.reduce((a,b)=>a+b,0)/raw.length;
 const centered=raw.map(v=>v-mean);
 const smooth=centered.map((v,i)=>{let s=0,c=0;for(let j=Math.max(0,i-2);j<=Math.min(centered.length-1,i+2);j++){s+=centered[j];c++}return s/c});
 const minGap=Math.floor(hz*.35),maxGap=Math.floor(hz*1.5),peaks=[];
 for(let i=2;i<smooth.length-2;i++){
  if(smooth[i]>smooth[i-1]&&smooth[i]>=smooth[i+1]&&smooth[i]>0){
   if(!peaks.length||i-peaks.at(-1)>=minGap)peaks.push(i);
   else if(smooth[i]>smooth[peaks.at(-1)])peaks[peaks.length-1]=i;
  }
 }
 const intervals=[];for(let i=1;i<peaks.length;i++){const sec=(xs[peaks[i]]-xs[peaks[i-1]])/1000;if(sec>=.35&&sec<=1.5)intervals.push(sec)}
 if(intervals.length<3){if(final)msg(tr("invalid"));return}
 intervals.sort((a,b)=>a-b);const med=intervals[Math.floor(intervals.length/2)],bpm=Math.round(60/med);
 const variability=intervals.filter(x=>Math.abs(x-med)<med*.2).length/intervals.length;
 const amplitude=Math.max(...smooth)-Math.min(...smooth);
 const q=Math.round(Math.min(100,variability*75+Math.min(25,amplitude*2)));
 quality(q);
 if(q<55||bpm<35||bpm>200){if(final)msg(tr("invalid"));return}
 lastEstimate=bpm;$("bpmValue").textContent=bpm;$("resultHint").textContent=tr("estimate");
 if(final){classify(bpm);save(bpm)}
}
function classify(bpm){
 if(bpm>=60&&bpm<=100)setSafety("normal",tr("normal"));
 else if(bpm>100&&bpm<=150)setSafety("caution",tr("high"));
 else if(bpm>=40&&bpm<60)setSafety("caution",tr("low"));
 else setSafety("danger",tr("danger"));
 $("safetyText").textContent=lang==="ar"?"النطاق 60–100 مرجع عام للبالغين أثناء الراحة. قد تختلف القراءة حسب العمر واللياقة والأدوية والنشاط. القراءة وحدها لا تشخّص حالة.":"60–100 bpm is a general adult resting reference. Age, fitness, medicines and activity affect pulse. A number alone is not a diagnosis.";
}
function save(bpm){const arr=JSON.parse(localStorage.getItem("pulseHistory")||"[]");arr.unshift({bpm,date:new Date().toLocaleString()});localStorage.setItem("pulseHistory",JSON.stringify(arr.slice(0,30)));renderHistory()}
function renderHistory(){const arr=JSON.parse(localStorage.getItem("pulseHistory")||"[]");$("historyList").innerHTML=arr.length?arr.map(x=>`<div class="history-item"><strong>${x.bpm} BPM</strong><span>${x.date}</span></div>`).join(""):`<p class="empty-state">${tr("empty")}</p>`}
function stop(show=true){
 if(!running)return;
 running=false;
 cancelAnimationFrame(raf);
 clearInterval(timer);
 timer=null;
 if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
 video.classList.remove("visible");$("cameraOverlayText").hidden=false;
 $("startBtn").disabled=false;$("stopBtn").disabled=true;document.querySelector(".live-dot").classList.remove("active");
 $("statusText").textContent=tr("ready");
 if(show)estimate(true);
}
$("startBtn").addEventListener("click",start);$("stopBtn").addEventListener("click",()=>stop(true));
$("clearBtn").addEventListener("click",()=>{localStorage.removeItem("pulseHistory");renderHistory()});
$("langBtn").addEventListener("click",()=>{lang=lang==="ar"?"en":"ar";document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";$("langBtn").textContent=lang==="ar"?"EN":"عربي";$("statusText").textContent=tr("ready");$("resultHint").textContent=tr("place");$("message").textContent=tr("offline");renderHistory()});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
renderHistory();msg(tr("offline"));setSafety("neutral",lang==="ar"?"بانتظار قراءة موثوقة":"Waiting for a reliable reading");
