const $ = (id) => document.getElementById(id);
const video = $("camera"), canvas = $("sampleCanvas"), ctx = canvas.getContext("2d", {willReadFrequently:true});
let stream = null, running = false, samples = [], startedAt = 0, rafId = null, timerId = null, lastBpm = null;
let lang = "ar";

const messages = {
  ar: {ready:"جاهز للقياس", measuring:"جارٍ جمع الإشارة…", start:"ابدئي القياس", stop:"إيقاف", stopped:"توقف القياس", permission:"اسمحي باستخدام الكاميرا لبدء القياس.", noCamera:"تعذر تشغيل الكاميرا. تأكدي من فتح الرابط عبر HTTPS ومنح الإذن.", place:"ضعي طرف إصبعك برفق على الكاميرا الخلفية والفلاش.", collecting:"اجمعي الإشارة لمدة 15–20 ثانية مع تثبيت الإصبع.", weak:"الإشارة ضعيفة. ثبّتي الإصبع وغطّي العدسة بالكامل دون ضغط.", estimate:"تقدير أولي", quality:"جودة الإشارة", unavailable:"غير متاحة", duration:"مدة القياس", history:"سجل القياسات", clear:"مسح", empty:"لا توجد قياسات محفوظة بعد.", disclaimer:"هذا نموذج تعليمي أولي وليس جهازاً طبياً. النتائج تقديرية ولا تُستخدم للتشخيص أو لاتخاذ قرارات علاجية. قارني النتائج بجهاز موثوق، واطلبي المساعدة الطبية عند وجود أعراض مقلقة.", camera:"قراءة الإشارة", cameraOverlay:"تظهر معاينة الكاميرا هنا", tip:"استخدمي إصبعاً دافئاً، غطّي العدسة بالكامل دون ضغط قوي، وثبّتي الهاتف.", signal:"جودة الإشارة", startError:"تعذر الوصول إلى الكاميرا. افتحي الموقع عبر HTTPS واختاري السماح."},
  en: {ready:"Ready to measure", measuring:"Collecting signal…", start:"Start measurement", stop:"Stop", stopped:"Measurement stopped", permission:"Allow camera access to begin.", noCamera:"Camera unavailable. Use HTTPS and grant permission.", place:"Gently cover the rear camera and flash with your fingertip.", collecting:"Collect for 15–20 seconds while keeping your finger still.", weak:"Weak signal. Cover the lens fully and hold still without pressing hard.", estimate:"Preliminary estimate", quality:"Signal quality", unavailable:"Unavailable", duration:"Duration", history:"Measurement history", clear:"Clear", empty:"No saved measurements yet.", disclaimer:"This is an educational prototype, not a medical device. Results are estimates and must not be used for diagnosis or treatment decisions. Compare with a validated device and seek medical care for concerning symptoms.", camera:"Signal capture", cameraOverlay:"Camera preview appears here", tip:"Use a warm finger, cover the lens fully without pressing hard, and keep the phone still.", signal:"Signal quality", startError:"Could not access camera. Open over HTTPS and allow camera access."}
};
function t(key){return messages[lang][key] || key;}
function setMessage(s){$("message").textContent=s;}
function updateTimer(){const sec=Math.floor((Date.now()-startedAt)/1000);$("timer").textContent=`${String(Math.floor(sec/60)).padStart(2,"0")}:${String(sec%60).padStart(2,"0")}`;}
async function enableTorch(track){
  try { await track.applyConstraints({advanced:[{torch:true}]}); } catch(e) { /* Torch is optional and not supported by every browser/device. */ }
}
async function start(){
  if(running)return;
  if(!navigator.mediaDevices?.getUserMedia){setMessage(t("startError"));return;}
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:640},height:{ideal:480}}});
    video.srcObject=stream; await video.play();
    const track=stream.getVideoTracks()[0]; await enableTorch(track);
    video.classList.add("visible"); $("cameraOverlayText").textContent="";
    running=true; samples=[]; lastBpm=null; startedAt=Date.now();
    $("startBtn").disabled=true; $("stopBtn").disabled=false;
    $("statusText").textContent=t("measuring"); document.querySelector(".live-dot").classList.add("active");
    $("resultHint").textContent=t("collecting"); setMessage(t("place"));
    timerId=setInterval(updateTimer,250); processFrame();
  }catch(err){setMessage(t("startError"));stop(false);}
}
function processFrame(){
  if(!running)return;
  if(video.readyState>=2){
    ctx.drawImage(video,0,0,64,64);
    const data=ctx.getImageData(0,0,64,64).data;
    let r=0,g=0,b=0,n=0;
    // Sample central image area; avoid extreme edge pixels.
    for(let y=12;y<52;y++)for(let x=12;x<52;x++){const i=(y*64+x)*4;r+=data[i];g+=data[i+1];b+=data[i+2];n++;}
    r/=n;g/=n;b/=n;
    const brightness=(r+g+b)/3;
    const redness=r/(g+b+1);
    const now=performance.now();
    // Red-channel variation is a simple educational PPG proxy, not clinical signal processing.
    if(brightness>18 && brightness<250 && redness>0.35) samples.push({time:now,value:r});
    const cutoff=now-20000;samples=samples.filter(s=>s.time>=cutoff);
    const quality=Math.max(0,Math.min(100,Math.round((samples.length/300)*100)));
    $("qualityBar").style.width=quality+"%";
    $("signalQuality").textContent=quality>65?(lang==="ar"?"جيدة":"Good"):quality>25?(lang==="ar"?"متوسطة":"Fair"):(lang==="ar"?"ضعيفة":"Weak");
    if(samples.length>30){
      const bpm=estimateBpm(samples);
      if(bpm){lastBpm=bpm;$("bpmValue").textContent=bpm;}
    }
    if(brightness<=18 || brightness>=250){$("resultHint").textContent=t("weak");}
  }
  rafId=requestAnimationFrame(processFrame);
}
function estimateBpm(data){
  // Remove slow illumination drift with a moving average, then detect separated local peaks.
  const vals=data.map(s=>s.value), times=data.map(s=>s.time);
  const window=15, detrended=[];
  for(let i=0;i<vals.length;i++){
    let sum=0,count=0;
    for(let j=Math.max(0,i-window);j<=Math.min(vals.length-1,i+window);j++){sum+=vals[j];count++;}
    detrended.push(vals[i]-sum/count);
  }
  const mean=detrended.reduce((a,b)=>a+b,0)/detrended.length;
  const variance=detrended.reduce((a,b)=>a+(b-mean)**2,0)/detrended.length;
  const threshold=Math.sqrt(variance)*0.45;
  const peaks=[];
  for(let i=2;i<detrended.length-2;i++){
    if(detrended[i]>detrended[i-1]&&detrended[i]>=detrended[i+1]&&detrended[i]>mean+threshold){
      if(!peaks.length||times[i]-times[peaks[peaks.length-1]]>350)peaks.push(i);
    }
  }
  if(peaks.length<3)return null;
  const intervals=[];
  for(let i=1;i<peaks.length;i++){const d=times[peaks[i]]-times[peaks[i-1]];if(d>350&&d<1500)intervals.push(d);}
  if(intervals.length<2)return null;
  intervals.sort((a,b)=>a-b);
  const median=intervals[Math.floor(intervals.length/2)];
  const bpm=Math.round(60000/median);
  return bpm>=40&&bpm<=180?bpm:null;
}
function stop(save=true){
  running=false;cancelAnimationFrame(rafId);clearInterval(timerId);
  if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}
  video.srcObject=null;video.classList.remove("visible");
  $("startBtn").disabled=false;$("stopBtn").disabled=true;
  $("statusText").textContent=t("stopped");document.querySelector(".live-dot").classList.remove("active");
  if(save&&lastBpm){
    const item={bpm:lastBpm,date:new Date().toLocaleString(lang==="ar"?"ar-IQ":"en-US")};
    const history=JSON.parse(localStorage.getItem("pulseHistory")||"[]");history.unshift(item);localStorage.setItem("pulseHistory",JSON.stringify(history.slice(0,12)));renderHistory();
    $("resultHint").textContent=`${t("estimate")}: ${lastBpm} BPM`;
  }else if(!lastBpm){$("resultHint").textContent=t("weak");}
  setMessage(t("stopped"));
}
function renderHistory(){
  const history=JSON.parse(localStorage.getItem("pulseHistory")||"[]"),list=$("historyList");list.innerHTML="";
  if(!history.length){list.innerHTML=`<p class="empty-state">${t("empty")}</p>`;return;}
  history.forEach(item=>{const row=document.createElement("div");row.className="history-item";const date=document.createElement("small");date.textContent=item.date;const value=document.createElement("strong");value.textContent=`${item.bpm} BPM`;row.append(date,value);list.append(row);});
}
function applyLanguage(){
  document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";
  $("langBtn").textContent=lang==="ar"?"EN":"ع";
  $("statusText").textContent=running?t("measuring"):t("ready");
  $("startBtn").textContent=t("start");$("stopBtn").textContent=t("stop");
  $("timerLabel").textContent=t("duration");$("historyTitle").textContent=t("history");
  $("clearBtn").textContent=t("clear");$("cameraTitle").textContent=t("camera");
  $("signalLabel").textContent=t("signal");$("signalQuality").textContent=t("unavailable");
  $("cameraOverlayText").textContent=t("cameraOverlay");$("tipText").textContent=t("tip");
  $("disclaimer").textContent=t("disclaimer");renderHistory();
}
$("startBtn").addEventListener("click",start);
$("stopBtn").addEventListener("click",()=>stop(true));
$("clearBtn").addEventListener("click",()=>{localStorage.removeItem("pulseHistory");renderHistory();});
$("langBtn").addEventListener("click",()=>{lang=lang==="ar"?"en":"ar";applyLanguage();});
applyLanguage();
if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
