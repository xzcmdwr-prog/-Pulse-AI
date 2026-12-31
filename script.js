
const $ = id => document.getElementById(id);
const video=$("camera"), canvas=$("sampleCanvas"), ctx=canvas.getContext("2d",{willReadFrequently:true});
let stream=null,running=false,frames=[],startedAt=0,raf=0,timer=null,lang="ar",lastEstimate=null,session=0,lastSample=0;
const words={
ar:{ready:"جاهز للقياس",measuring:"جارٍ جمع الإشارة…",place:"ثبّتي الهاتف على باطن المعصم فوق منطقة النبض.",collect:"اجمعي الإشارة 30 ثانية دون حركة أو ضغط قوي.",weak:"الإشارة غير كافية. عدّلي موضع الهاتف وثبّتيه.",quality:"جودة الإشارة",duration:"مدة القياس",normal:"ضمن النطاق المعتاد للبالغين أثناء الراحة",high:"أعلى من النطاق المعتاد أثناء الراحة",low:"أقل من النطاق المعتاد أثناء الراحة",invalid:"لم نحصل على إشارة موثوقة؛ لم تُحفظ قراءة.",danger:"قراءة خارج النطاق المعتاد بوضوح. أعيدي القياس وتحققي بجهاز موثوق.",startError:"تعذر تشغيل الكاميرا. استخدمي HTTPS واسمحي بالوصول.",empty:"لا توجد قياسات محفوظة بعد.",estimate:"تقدير أولي فقط",offline:"التطبيق جاهز للعمل دون اتصال بعد تحميله أول مرة."},
en:{ready:"Ready",measuring:"Collecting signal…",place:"Hold the phone on the inner wrist over the pulse area.",collect:"Collect for 30 seconds. Keep still and avoid firm pressure.",weak:"Signal is insufficient. Reposition and hold still.",quality:"Signal quality",duration:"Duration",normal:"Within the usual adult resting range",high:"Above the usual adult resting range",low:"Below the usual adult resting range",invalid:"No reliable signal; no result was saved.",danger:"Clearly outside the usual range. Repeat and verify with a validated device.",startError:"Camera unavailable. Use HTTPS and allow access.",empty:"No saved measurements yet.",estimate:"Preliminary estimate only",offline:"Ready for offline use after the first load."}
};
function tr(k){return words[lang][k]||k}
function msg(s){$("message").textContent=s}
function setSafety(kind,text){$("safetyStatus").className="safety-status "+kind;$("safetyStatus").textContent=text}
function quality(q){$("signalQuality").textContent=q>=65?(lang==="ar"?"جيدة":"Good"):q>=35?(lang==="ar"?"متوسطة":"Fair"):(lang==="ar"?"ضعيفة":"Weak");$("qualityBar").style.width=q+"%"}
function timerTick(){const remaining=Math.max(0,30000-(Date.now()-startedAt));$("timer").textContent="00:"+String(Math.ceil(remaining/1000)).padStart(2,"0");if(remaining<=0&&running)stop(true)}
async function torch(track){try{await track.applyConstraints({advanced:[{torch:true}]})}catch(e){msg(lang==="ar"?"قد لا يدعم هذا الهاتف تشغيل الفلاش من المتصفح.":"This browser/device may not support torch control.")}}
function resetReading(){$("bpmValue").textContent="--";lastEstimate=null}
async function start(){
if(running)return;if(!navigator.mediaDevices?.getUserMedia){msg(tr("startError"));return}
const id=++session;running=true;frames=[];lastSample=0;resetReading();setSafety("neutral",lang==="ar"?"بانتظار قراءة موثوقة":"Waiting for a reliable reading");quality(0);$("timer").textContent="00:30";$("startBtn").disabled=true;$("stopBtn").disabled=false;$("statusText").textContent=lang==="ar"?"جارٍ تشغيل الكاميرا…":"Starting camera…";$("resultHint").textContent=tr("place");
try{
const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}});
if(id!==session){media.getTracks().forEach(t=>t.stop());return}
stream=media;video.srcObject=media;await video.play();if(id!==session)return;await torch(media.getVideoTracks()[0]);if(id!==session)return;
video.classList.add("visible");$("cameraOverlayText").hidden=true;
/* يبدأ العدّ بعد أن تصبح الكاميرا جاهزة فعلاً */
startedAt=Date.now();timer=setInterval(timerTick,100);$("statusText").textContent=tr("measuring");document.querySelector(".live-dot").classList.add("active");$("resultHint").textContent=tr("collect");sample()
}catch(e){if(id!==session)return;msg(tr("startError"));stop(false)}
}
/* عيّنة واحدة كل ~33ms مهما كان تردد الشاشة (60/90/120Hz) */
function sample(now=performance.now()){
if(!running)return;
if(video.readyState>=2&&now-lastSample>=29){lastSample=now;ctx.drawImage(video,0,0,96,96);const d=ctx.getImageData(24,24,48,48).data;let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];n++}frames.push({t:now,v:(r/n+g/n+b/n)/3,red:r/n,green:g/n});if(frames.length>1500)frames.shift();if(frames.length>=240&&frames.length%30===0)estimate(false)}
raf=requestAnimationFrame(sample)
}
/* إعادة أخذ العينات بمعدل ثابت ثم إزالة انجراف الإضاءة وتنعيم الإشارة */
function prepare(data,key){
const FS=30,t0=data[0].t,len=Math.floor((data.at(-1).t-t0)/1000*FS)+1,x=[];
for(let i=0,j=0;i<len;i++){const t=t0+i*1000/FS;while(j<data.length-2&&data[j+1].t<t)j++;const p=data[j],q=data[j+1],k=q.t>p.t?Math.min(1,Math.max(0,(t-p.t)/(q.t-p.t))):0;x.push(p[key]+(q[key]-p[key])*k)}
const avg=(a,h)=>a.map((_,i)=>{let s=0,c=0;for(let j=Math.max(0,i-h);j<=Math.min(a.length-1,i+h);j++){s+=a[j];c++}return s/c});
const base=avg(x,22);return avg(x.map((v,i)=>v-base[i]),2)
}
/* البحث عن الدورية بالارتباط الذاتي: يرفض الضجيج بدل أن يخمّن رقماً */
function periodicity(x){
const n=x.length,c=[];
for(let lag=8;lag<=52;lag++){let ab=0,aa=0,bb=0;for(let i=lag;i<n;i++){ab+=x[i]*x[i-lag];aa+=x[i]*x[i];bb+=x[i-lag]*x[i-lag]}c[lag]=aa&&bb?ab/Math.sqrt(aa*bb):0}
const peaks=[];for(let l=9;l<=51;l++)if(c[l]>c[l-1]&&c[l]>=c[l+1])peaks.push(l);
if(!peaks.length)return null;
const max=Math.max(...peaks.map(l=>c[l])),lag=peaks.find(l=>c[l]>=max*.85),den=c[lag-1]-2*c[lag]+c[lag+1],shift=den?.5*(c[lag-1]-c[lag+1])/den:0;
return {bpm:Math.round(60*30/(lag+shift)),score:c[lag]}
}
function estimate(final=true){
const fail=()=>{if(final){resetReading();msg(tr("invalid"));$("resultHint").textContent=tr("weak");setSafety("neutral",lang==="ar"?"بانتظار قراءة موثوقة":"Waiting for a reliable reading")}};
const data=frames.slice(-900);if(data.length<2){fail();return}
const span=(data.at(-1).t-data[0].t)/1000,fps=(data.length-1)/span;
if(span<(final?15:8)||fps<10){fail();return}
let best=null;
for(const key of ["v","green"]){const x=prepare(data,key),mean=x.reduce((a,b)=>a+b,0)/x.length,sd=Math.sqrt(x.reduce((a,v)=>a+(v-mean)**2,0)/x.length);if(sd<.05)continue;const p=periodicity(x);if(!p)continue;
/* قراءة موثوقة = نفس الإيقاع في نصفي القياس */
const h=Math.floor(x.length/2),p1=periodicity(x.slice(0,h)),p2=periodicity(x.slice(h)),agree=v=>v&&v.score>=.35&&Math.abs(v.bpm-p.bpm)<=p.bpm*.08;
if(final&&!(agree(p1)&&agree(p2)))continue;
if(!best||p.score>best.score)best=p}
const q=best?Math.max(0,Math.min(100,Math.round(best.score*100))):0;quality(q);
if(!best||best.score<.5||best.bpm<40||best.bpm>200){fail();return}
lastEstimate=best.bpm;$("bpmValue").textContent=best.bpm;$("resultHint").textContent=tr("estimate");if(final){msg(lang==="ar"?"اكتمل القياس وحُفظت القراءة.":"Measurement saved.");classify(best.bpm);save(best.bpm)}
}
function classify(bpm){if(bpm>=60&&bpm<=100)setSafety("normal",tr("normal"));else if(bpm>100&&bpm<=150)setSafety("caution",tr("high"));else if(bpm>=40&&bpm<60)setSafety("caution",tr("low"));else setSafety("danger",tr("danger"));$("safetyText").textContent=lang==="ar"?"النطاق 60–100 مرجع عام للبالغين أثناء الراحة. قد تختلف القراءة حسب العمر واللياقة والأدوية والنشاط. القراءة وحدها لا تشخّص حالة.":"60–100 bpm is a general adult resting reference. Age, fitness, medicines and activity affect pulse. A number alone is not a diagnosis."}
function getHistory(){try{return JSON.parse(localStorage.getItem("pulseHistory")||"[]")}catch(e){return []}}
function save(bpm){const arr=getHistory();arr.unshift({bpm,date:new Date().toLocaleString()});localStorage.setItem("pulseHistory",JSON.stringify(arr.slice(0,30)));renderHistory()}
function historyMarkup(arr){return arr.length?arr.map(x=>`<div class="history-item"><strong>${Number(x.bpm)} BPM</strong><span>${String(x.date)}</span></div>`).join(""):`<p class="empty-state">${tr("empty")}</p>`}
function renderHistory(){const html=historyMarkup(getHistory());$("historyList").innerHTML=html;$("recordsList").innerHTML=html}
function stop(show=true){if(!running)return;running=false;session++;cancelAnimationFrame(raf);clearInterval(timer);timer=null;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}video.classList.remove("visible");$("cameraOverlayText").hidden=false;$("startBtn").disabled=false;$("stopBtn").disabled=true;document.querySelector(".live-dot").classList.remove("active");$("statusText").textContent=tr("ready");if(show)estimate(true);else resetReading()}
/* إذا خرج المستخدم من التطبيق أثناء القياس تتوقف الكاميرا */
document.addEventListener("visibilitychange",()=>{if(document.hidden&&running)stop(false)});
$("startBtn").addEventListener("click",start);
$("stopBtn").addEventListener("click",()=>stop(true));
function clearHistory(){localStorage.removeItem("pulseHistory");renderHistory()}
$("clearBtn").addEventListener("click",clearHistory);
$("clearRecordsBtn").addEventListener("click",clearHistory);
$("langBtn").addEventListener("click",()=>{lang=lang==="ar"?"en":"ar";document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";$("langBtn").textContent=lang==="ar"?"EN":"عربي";$("statusText").textContent=tr("ready");$("resultHint").textContent=tr("place");msg(tr("offline"));renderHistory()});
const pageOrder=["home","pulse","prescription","symptoms","voice","sleep","records","about"];let currentPage="home";
function showPage(name){if(!pageOrder.includes(name))return;if(currentPage==="pulse"&&name!=="pulse"&&running)stop(false);currentPage=name;document.querySelectorAll(".page").forEach(p=>{const active=p.dataset.page===name;p.hidden=!active;p.classList.toggle("active",active)});document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.go===name));window.scrollTo({top:0,behavior:"smooth"});if(name==="records"){renderHistory();renderPrescriptions()}}
document.addEventListener("click",e=>{const button=e.target.closest("[data-go]");if(!button)return;e.preventDefault();showPage(button.dataset.go)});

/* Prescription image -> Cloudflare Worker -> Gemini */
const WORKER_URL="https://misty-credit-7623.zhwalwrd3.workers.dev";
let selectedPrescription=null,prescriptionPreviewUrl=null;
const fileInput=$("prescriptionFile"),cameraInput=$("prescriptionCamera"),analyzeBtn=$("runPrescriptionBtn");
function setPrescriptionStatus(message){$("prescriptionStatus").textContent=message}
function resetPrescriptionResult(){$("prescriptionResult").hidden=true;$("prescriptionResultText").textContent="";$("prescriptionWarning").hidden=true;$("prescriptionWarning").textContent=""}
function onPrescriptionPick(e){
const file=e.target.files&&e.target.files[0];e.target.value="";if(!file)return;resetPrescriptionResult();selectedPrescription=null;analyzeBtn.disabled=true;
if(!["image/jpeg","image/png","image/webp"].includes(file.type)){$("prescriptionPreview").textContent="نوع الصورة غير مدعوم. اختاري JPG أو PNG أو WEBP.";setPrescriptionStatus("نوع الملف غير مدعوم.");return}
if(file.size>15*1024*1024){$("prescriptionPreview").textContent="حجم الصورة كبير. اختاري صورة أصغر من 15 ميغابايت.";setPrescriptionStatus("حجم الصورة كبير جداً.");return}
selectedPrescription=file;if(prescriptionPreviewUrl)URL.revokeObjectURL(prescriptionPreviewUrl);prescriptionPreviewUrl=URL.createObjectURL(file);
const img=document.createElement("img");img.src=prescriptionPreviewUrl;img.alt="معاينة صورة الوصفة";$("prescriptionPreview").replaceChildren(img);
analyzeBtn.disabled=false;setPrescriptionStatus("تم اختيار الصورة. اضغطي تحليل الوصفة للمتابعة.");
}
fileInput.addEventListener("change",onPrescriptionPick);
cameraInput.addEventListener("change",onPrescriptionPick);
$("changePrescriptionBtn").addEventListener("click",()=>fileInput.click());
async function makeImagePayload(file){
let bitmap;try{bitmap=await createImageBitmap(file)}catch(e){throw new Error("تعذر فتح الصورة. جرّبي صورة أخرى أو التقطيها من جديد.")}
const maxSide=1800,scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height)),w=Math.max(1,Math.round(bitmap.width*scale)),h=Math.max(1,Math.round(bitmap.height*scale));
const c=document.createElement("canvas");c.width=w;c.height=h;const cctx=c.getContext("2d");cctx.fillStyle="#fff";cctx.fillRect(0,0,w,h);cctx.drawImage(bitmap,0,0,w,h);bitmap.close?.();
const blob=await new Promise(resolve=>c.toBlob(resolve,"image/jpeg",.86));if(!blob)throw new Error("تعذر تجهيز الصورة للتحليل.");
const buffer=await blob.arrayBuffer(),bytes=new Uint8Array(buffer);let binary="";const chunk=0x8000;for(let i=0;i<bytes.length;i+=chunk)binary+=String.fromCharCode(...bytes.subarray(i,i+chunk));
return {imageBase64:btoa(binary),mimeType:"image/jpeg"};
}
analyzeBtn.addEventListener("click",async()=>{
if(!selectedPrescription)return;
analyzeBtn.disabled=true;analyzeBtn.textContent="جارٍ تحليل الوصفة…";resetPrescriptionResult();setPrescriptionStatus("يتم تجهيز الصورة وإرسالها بأمان للتحليل.");
try{
const payload=await makeImagePayload(selectedPrescription);
setPrescriptionStatus("يتحقق الذكاء الاصطناعي من أسماء الأدوية ومعلومات الوصفة…");
const response=await fetch(WORKER_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
let data={};try{data=await response.json()}catch(e){throw new Error(`وصل رد غير مفهوم من خدمة التحليل (HTTP ${response.status}).`)}
if(!response.ok||data.success===false){
const details=[data.error,data.details,data.message,`HTTP ${response.status}`].filter(Boolean).join(" | ");
throw new Error(details||"تعذر التحليل لسبب غير معروف.");
}
const analysis=typeof data.analysis==="string"?data.analysis:"";
if(!analysis.trim())throw new Error("لم تصل نتيجة تحليل واضحة. أعيدي المحاولة بصورة أوضح.");
$("prescriptionResultText").textContent=analysis;
$("prescriptionWarning").textContent=data.warning||"راجعي الصيدلي لتأكيد أسماء الأدوية والجرعات قبل استخدامها.";
$("prescriptionWarning").hidden=false;$("prescriptionResult").hidden=false;
setPrescriptionStatus("اكتمل التحليل. راجعي النتيجة والتنبيه الصحي أدناه.");
if(!savePrescription(analysis,$("prescriptionWarning").textContent))setPrescriptionStatus("اكتمل التحليل، لكن تعذر حفظه في السجل.");
}catch(error){
console.error("Pulse AI prescription analysis error:",error);
setPrescriptionStatus("تعذّر تحليل الوصفة: "+(error.message||"تحققي من الاتصال بالإنترنت ثم حاولي مجدداً."));
}finally{analyzeBtn.disabled=!selectedPrescription;analyzeBtn.textContent="تحليل الوصفة بالذكاء الاصطناعي"}
});
/* سجل تحليلات الوصفات: النص فقط (بدون الصورة)، محلياً على الجهاز */
function getPrescriptions(){try{const a=JSON.parse(localStorage.getItem("prescriptionHistory")||"[]");return Array.isArray(a)?a:[]}catch(e){return []}}
function savePrescription(analysis,warning){try{const a=getPrescriptions();a.unshift({analysis,warning,date:new Date().toLocaleString()});localStorage.setItem("prescriptionHistory",JSON.stringify(a.slice(0,10)));renderPrescriptions();return true}catch(e){return false}}
function renderPrescriptions(){
const box=$("prescriptionHistoryList"),items=getPrescriptions();
const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
if(!items.length){box.replaceChildren(el("p","empty-state","لا توجد تحليلات محفوظة بعد."));return}
box.replaceChildren(...items.map(x=>{const d=el("details","rx-item","");d.append(el("summary","","تحليل وصفة • "+x.date),el("div","prescription-result-text",x.analysis),el("div","prescription-warning",x.warning));return d}))
}
$("clearPrescriptionsBtn").addEventListener("click",()=>{localStorage.removeItem("prescriptionHistory");renderPrescriptions()});
$("speakBtn").addEventListener("click",()=>{if(!("speechSynthesis"in window)){$("voiceText").textContent="المتصفح لا يدعم القراءة الصوتية على هذا الجهاز.";return}window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance("مرحباً بك في نبض الذكاء الاصطناعي. هذا شرح صوتي تجريبي. ستتمكنين لاحقاً من الاستماع إلى شرح معلوماتك الصحية بلغة عربية واضحة.");utterance.lang="ar";utterance.rate=.9;window.speechSynthesis.speak(utterance)});
$("stopSpeakBtn").addEventListener("click",()=>{if("speechSynthesis"in window)window.speechSynthesis.cancel()});
window.addEventListener("pagehide",()=>{if(running)stop(false);if("speechSynthesis"in window)window.speechSynthesis.cancel();if(prescriptionPreviewUrl)URL.revokeObjectURL(prescriptionPreviewUrl)});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
renderHistory();renderPrescriptions();msg(tr("offline"));setSafety("neutral","بانتظار قراءة موثوقة");
