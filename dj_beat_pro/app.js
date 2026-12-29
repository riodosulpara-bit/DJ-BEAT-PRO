const $ = id => document.getElementById(id);
const decks = {
  a:{audio:$('audioA'), files:[], index:-1, audioCtx:null, source:null, filters:[], gain:null, loop:false, autoPlay:false, analyser:null, dataArray:null, rgbEnabled:true, rgbPower:0, rgbHue:190, rgbPrevious:0, rgbHit:0,fx:null,filter:null,hotCues:[null,null,null],loopIn:null,loopOut:null,pfl:false,scratch:false,scratchWasPlaying:false,trim:null,recordDest:null},
  b:{audio:$('audioB'), files:[], index:-1, audioCtx:null, source:null, filters:[], gain:null, loop:false, autoPlay:false, analyser:null, dataArray:null, rgbEnabled:true, rgbPower:0, rgbHue:190, rgbPrevious:0, rgbHit:0,fx:null,filter:null,hotCues:[null,null,null],loopIn:null,loopOut:null,pfl:false,scratch:false,scratchWasPlaying:false,trim:null,recordDest:null}
};
let musicFiles=[], cueFiles=[], activeTab='music', masterMuted=false, activeDeck='a', visualLevel=0;
const toast = msg => {const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2300)};
const fmt = s => {if(!Number.isFinite(s))return '00:00';let m=Math.floor(s/60),sec=Math.floor(s%60);return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`};
function addFiles(files,kind){const arr=Array.from(files).filter(f=>f.type.startsWith('audio/'));if(!arr.length){toast('Nenhum arquivo de áudio compatível encontrado.');return}if(kind==='music'){musicFiles.push(...arr);renderMusic();}else{cueFiles.push(...arr);renderCues()}toast(`${arr.length} arquivo(s) importado(s).`)}
function renderMusic(){ $('musicCount').textContent=musicFiles.length;$('musicList').innerHTML=musicFiles.length?musicFiles.map((f,i)=>`<div class="track-row"><span class="track-num">${String(i+1).padStart(2,'0')}</span><div class="track-name" title="${esc(f.name)}">${esc(f.name)}<span class="track-sub">${(f.size/1048576).toFixed(1)} MB</span></div><button class="mini-btn" data-load="${i}" data-deck="a">A CARREGAR</button><button class="mini-btn pink" data-load="${i}" data-deck="b">B CARREGAR</button></div>`).join(''):'<div class="empty">Arraste arquivos de áudio ou importe uma pasta para começar.</div>'}
function renderCues(){$('cueCount').textContent=cueFiles.length;$('cueGrid').innerHTML=cueFiles.length?cueFiles.map((f,i)=>`<div class="cue-card"><b>✦ ${esc(f.name)}</b><span>VINHETA ${String(i+1).padStart(2,'0')}</span></div>`).join(''):'<div class="empty">Adicione vinhetas, drops e efeitos sonoros.</div>';renderCueSlots();if(typeof refreshSamplerOptions==='function')refreshSamplerOptions()}
function esc(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function loadDeck(key,file){activeDeck=key;document.querySelectorAll('.deck').forEach(el=>el.classList.toggle('deck-selected',el.dataset.deck===key));const d=decks[key];if(!file)return;d.files=key==='a'?musicFiles.slice():musicFiles.slice();d.index=d.files.indexOf(file);if(d.index<0){d.files.push(file);d.index=d.files.length-1}d.audio.src=URL.createObjectURL(file);d.audio.load();$(`title${key.toUpperCase()}`).textContent=file.name;$(`time${key.toUpperCase()}`).textContent='00:00 / --:--';drawWave(key);toast(`Carregado no Deck ${key.toUpperCase()}: ${file.name}`)}
function ensureAudio(key){const d=decks[key];if(d.audioCtx)return;const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx){toast('Seu navegador não oferece suporte ao mixer de áudio.');return}const ctx=d.audioCtx=new Ctx();const source=ctx.createMediaElementSource(d.audio);d.source=source;const low=ctx.createBiquadFilter();low.type='lowshelf';low.frequency.value=250;const mid=ctx.createBiquadFilter();mid.type='peaking';mid.frequency.value=1000;mid.Q.value=1;const high=ctx.createBiquadFilter();high.type='highshelf';high.frequency.value=4000;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=22000;const trim=ctx.createGain();trim.gain.value=1;const gain=ctx.createGain();const analyser=ctx.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.78;d.analyser=analyser;d.dataArray=new Uint8Array(analyser.frequencyBinCount);d.filters=[low,mid,high];d.filter=filter;d.trim=trim;d.gain=gain;source.connect(low).connect(mid).connect(high).connect(filter).connect(trim).connect(gain);const recordDest=ctx.createMediaStreamDestination();d.recordDest=recordDest;gain.connect(analyser);analyser.connect(ctx.destination);analyser.connect(recordDest);const delay=ctx.createDelay(2);delay.delayTime.value=.28;const feedback=ctx.createGain();feedback.gain.value=.24;const wet=ctx.createGain();wet.gain.value=0;const convolver=ctx.createConvolver();const lfo=ctx.createOscillator();const lfoDepth=ctx.createGain();lfo.frequency.value=.35;lfoDepth.gain.value=0;lfo.connect(lfoDepth).connect(delay.delayTime);lfo.start();const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*.75),ctx.sampleRate);for(let ch=0;ch<2;ch++){const data=impulse.getChannelData(ch);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2.5)}convolver.buffer=impulse;delay.connect(feedback).connect(delay);delay.connect(wet);gain.connect(delay);gain.connect(convolver);convolver.connect(wet);wet.connect(analyser);d.fx={delay,feedback,wet,convolver,lfo,lfoDepth};updateEQ(key);updateFilter(key);updateGain(key)}
function play(key){activeDeck=key;document.querySelectorAll('.deck').forEach(el=>el.classList.toggle('deck-selected',el.dataset.deck===key));const d=decks[key];if(!d.audio.src){toast(`Carregue uma música no Deck ${key.toUpperCase()} primeiro.`);return}ensureAudio(key);if(d.audioCtx&&d.audioCtx.state==='suspended')d.audioCtx.resume();d.audio.play().then(()=>{$(`platter${key.toUpperCase()}`).classList.add('spinning')}).catch(()=>toast('Não foi possível reproduzir este arquivo.'))}
function pause(key){const d=decks[key];d.audio.pause();$(`platter${key.toUpperCase()}`).classList.remove('spinning')}
function updateGain(key){const d=decks[key];if(!d.gain)return;const v=Number($(`volume${key.toUpperCase()}`).value)/100;const cross=Number($('crossfader').value)/100;const pan=key==='a'?Math.cos(cross*Math.PI/2):Math.sin(cross*Math.PI/2);const solo=decks.a.pfl||decks.b.pfl;const pflAllowed=!solo||d.pfl;const master=Number($('masterVolume')?.value??85)/100;d.gain.gain.value=masterMuted||!pflAllowed?0:v*pan*master}
function updateEQ(key){const d=decks[key];if(!d.filters.length)return;['low','mid','high'].forEach((band,i)=>{d.filters[i].gain.value=Number($(`${band}${key.toUpperCase()}`).value);$(`${band}Val${key.toUpperCase()}`).textContent=$(`${band}${key.toUpperCase()}`).value})}
function drawWave(key){const c=$(`wave${key.toUpperCase()}`),ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);const grad=ctx.createLinearGradient(0,0,w,0);grad.addColorStop(0,key==='a'?'#10cfff':'#f32bc7');grad.addColorStop(1,key==='a'?'#80f7ff':'#ff9ce9');ctx.fillStyle=grad;for(let x=0;x<w;x+=4){let v=5+Math.abs(Math.sin(x*.053)*Math.cos(x*.017)*30)+Math.random()*15;ctx.fillRect(x,h/2-v/2,2,v)}}


function updateDeckRGB(key){
 const d=decks[key],deck=document.querySelector(`.deck[data-deck="${key}"]`);
 if(!deck)return;
 if(!d.rgbEnabled){deck.classList.remove('rgb-active');deck.classList.add('rgb-disabled');return}
 deck.classList.add('rgb-active');deck.classList.remove('rgb-disabled');
 let bass=0,mid=0,treble=0;
 if(d.analyser && !d.audio.paused && d.dataArray){
  const n=d.dataArray.length;
  // Frequency bins: bass / mids / highs. The analyser is read independently per deck.
  for(let i=0;i<n;i++){
   const v=d.dataArray[i]/255;
   if(i<Math.max(3,Math.floor(n*.08)))bass+=v;
   else if(i<Math.floor(n*.38))mid+=v;
   else treble+=v;
  }
  bass/=Math.max(1,Math.floor(n*.08));
  mid/=Math.max(1,Math.floor(n*.30));
  treble/=Math.max(1,n-Math.floor(n*.38));
 }
 const raw=Math.min(1,bass*1.35+mid*.38+treble*.22);
 d.rgbPower=d.rgbPower*.48+raw*.52;
 // Detect a new bass transient to trigger a short, powerful light burst.
 const rise=raw-d.rgbPrevious;
 if(!d.audio.paused && bass>.16 && rise>.035) d.rgbHit=1;
 d.rgbHit=Math.max(0,d.rgbHit*.78-.012);
 d.rgbPrevious=raw;
 // Fast full-spectrum rainbow movement; beat energy drives brightness and flash.
 d.rgbHue=(d.rgbHue+1.8+raw*4.2)%360;
 deck.style.setProperty('--rgb-hue',d.rgbHue.toFixed(1));
 deck.style.setProperty('--rgb-power',Math.min(1,d.rgbPower*1.65+.18).toFixed(3));
 deck.style.setProperty('--rgb-flash',d.rgbHit.toFixed(3));
 deck.style.setProperty('--rgb-angle',`${(performance.now()*.09+d.rgbHue)%360}deg`);
 deck.classList.toggle('rgb-hit',d.rgbHit>.24);
}
function setRGBEnabled(key,enabled){
 const d=decks[key];d.rgbEnabled=enabled;
 const btn=$(`rgb${key.toUpperCase()}`);
 if(btn){btn.classList.toggle('active',enabled);btn.setAttribute('aria-pressed',String(enabled));btn.textContent=enabled?'🌈 RGB BEAT ON':'🌈 RGB BEAT OFF'}
 updateDeckRGB(key);
}

function drawMaster(){
 const c=$('masterWave'),ctx=c.getContext('2d'),w=c.width,h=c.height;
 function frame(){
  ctx.clearRect(0,0,w,h);
  let values=[],level=0;
  ['a','b'].forEach(k=>{const d=decks[k];if(d.analyser&& !d.audio.paused){d.analyser.getByteFrequencyData(d.dataArray);values.push(d.dataArray);let sum=0;for(let i=0;i<d.dataArray.length;i++)sum+=d.dataArray[i];level=Math.max(level,sum/d.dataArray.length/255)}updateDeckRGB(k)});
  visualLevel=visualLevel*.78+level*.22;
  const g=ctx.createLinearGradient(0,0,w,0);g.addColorStop(0,'#20dfff');g.addColorStop(.5,'#b5faff');g.addColorStop(1,'#ff39d4');
  ctx.shadowBlur=8+visualLevel*26;ctx.shadowColor='#45ddff';ctx.fillStyle=g;ctx.strokeStyle=g;
  if(values.length){
   const merged=new Uint8Array(values[0].length);
   values.forEach(v=>v.forEach((n,i)=>merged[i]=Math.max(merged[i],n)));
   const barW=w/merged.length;
   for(let i=0;i<merged.length;i++){let bh=Math.max(2,(merged[i]/255)*(h*.7));ctx.globalAlpha=.35+merged[i]/400;ctx.fillRect(i*barW,h/2-bh/2,Math.max(1,barW-2),bh)}
   ctx.globalAlpha=1;
   const pulse=1+visualLevel*.09;document.querySelector('.visualizer').style.setProperty('--music-pulse',pulse);
   document.querySelector('.visualizer').classList.toggle('audio-pulse',visualLevel>.08);
  }else{
   ctx.lineWidth=2;ctx.beginPath();for(let x=0;x<w;x+=3){let y=h/2+Math.sin(x*.035+performance.now()*.001)*3;x===0?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke();
   document.querySelector('.visualizer').classList.remove('audio-pulse');
  }
  ctx.shadowBlur=0;requestAnimationFrame(frame)
 }
 frame()
}
['a','b'].forEach(key=>{const d=decks[key],K=key.toUpperCase();d.audio.addEventListener('timeupdate',()=>{$(`time${K}`).textContent=`${fmt(d.audio.currentTime)} / ${fmt(d.audio.duration)}`});d.audio.addEventListener('ended',()=>{$(`platter${K}`).classList.remove('spinning');if(d.loop){d.audio.currentTime=0;play(key);return}if(d.autoPlay){advanceAutoDJ(key)}});$('volume'+K).addEventListener('input',()=>updateGain(key));$('auto'+K).addEventListener('change',e=>{d.autoPlay=e.target.checked;if(d.autoPlay){if(!musicFiles.length){d.autoPlay=false;e.target.checked=false;toast('Importe uma pasta ou músicas primeiro.');return}if(!d.audio.src)loadDeck(key,musicFiles[0]);if(d.audio.paused)play(key);toast(`Auto DJ do Deck ${K} ativado.`)}else toast(`Auto DJ do Deck ${K} desativado.`)});$('pitch'+K).addEventListener('input',e=>{d.audio.playbackRate=1+Number(e.target.value)/100;$('pitchVal'+K).textContent=`${e.target.value}%`});['low','mid','high'].forEach(band=>$(`${band}${K}`).addEventListener('input',()=>updateEQ(key)));$(`files${K}`).addEventListener('change',e=>{const arr=Array.from(e.target.files).filter(f=>f.type.startsWith('audio/'));if(arr.length){loadDeck(key,arr[0]);if(key==='a')musicFiles.push(...arr);else musicFiles.push(...arr);renderMusic()}})});
document.addEventListener('click',e=>{const a=e.target.closest('[data-action]');if(a){const k=a.dataset.deck,d=decks[k],act=a.dataset.action;if(act==='play'){d.audio.paused?play(k):pause(k)}if(act==='stop'){pause(k);d.audio.currentTime=0}if(act==='cue'){d.audio.currentTime=0;pause(k)}if(act==='back')d.audio.currentTime=Math.max(0,d.audio.currentTime-10);if(act==='forward')d.audio.currentTime=Math.min(d.audio.duration||0,d.audio.currentTime+10);if(act==='loop'){d.loop=!d.loop;a.classList.toggle('active',d.loop);toast(d.loop?'Loop ativado':'Loop desativado')}}const load=e.target.closest('[data-load]');if(load)loadDeck(load.dataset.deck,musicFiles[Number(load.dataset.load)]);});
$('musicFolder').addEventListener('change',e=>addFiles(e.target.files,'music'));$('cueFolder').addEventListener('change',e=>addFiles(e.target.files,'cues'));$('crossfader').addEventListener('input',()=>['a','b'].forEach(updateGain));$('masterMute').addEventListener('click',()=>{masterMuted=!masterMuted;['a','b'].forEach(updateGain);$('masterMute').textContent=masterMuted?'◖ UNMUTE':'◖ MUTE'});$('syncBtn').addEventListener('click',()=>{const a=decks.a.audio,b=decks.b.audio;if(!a.src||!b.src){toast('Carregue músicas nos dois decks para sincronizar.');return}const ba=Number($('bpmA')?.value),bb=Number($('bpmB')?.value);if(ba>0&&bb>0){const rate=ba/bb;b.playbackRate=Math.max(.5,Math.min(2,rate));$('pitchB').value=((b.playbackRate-1)*100).toFixed(1);$('pitchValB').textContent=$('pitchB').value+'%';toast('BPM do Deck B ajustado para acompanhar o Deck A.')}else{b.playbackRate=a.playbackRate;toast('Velocidade do Deck B sincronizada. Informe os BPM para sincronizar as batidas.')}});
$('helpBtn').addEventListener('click',()=>$('helpDialog').showModal());$('closeHelp').addEventListener('click',()=>$('helpDialog').close());document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));t.classList.add('active');activeTab=t.dataset.tab;if(activeTab==='music')renderMusic();else $('musicList').innerHTML='<div class="empty">Suas vinhetas aparecem no painel ao lado.</div>'}));
setInterval(()=>$('clock').textContent=new Date().toLocaleTimeString('pt-BR'),1000);drawWave('a');drawWave('b');drawMaster();



// === INICIAR: importar de uma vez a pasta inteira de músicas ===
$('startLibraryBtn')?.addEventListener('click',()=>{
 const picker=$('startupFolder');
 if(!picker){toast('Seletor de pasta indisponível neste navegador.');return}
 picker.click();
});
$('startupFolder')?.addEventListener('change',e=>{
 const files=Array.from(e.target.files||[]).filter(f=>f.type.startsWith('audio/'));
 if(!files.length){toast('Nenhuma música compatível encontrada na pasta.');return}
 const known=new Set(musicFiles.map(f=>`${f.name}|${f.size}|${f.lastModified}`));
 const fresh=files.filter(f=>!known.has(`${f.name}|${f.size}|${f.lastModified}`));
 musicFiles.push(...fresh);
 renderMusic();
 if(!decks.a.audio.src && musicFiles.length)loadDeck('a',musicFiles[0]);
 if(!decks.b.audio.src && musicFiles.length>1)loadDeck('b',musicFiles[1]);
 toast(`${fresh.length} música(s) adicionada(s). Biblioteca pronta com ${musicFiles.length} faixa(s).`);
 e.target.value='';
});
$('rgbA')?.addEventListener('click',()=>setRGBEnabled('a',!decks.a.rgbEnabled));
$('rgbB')?.addEventListener('click',()=>setRGBEnabled('b',!decks.b.rgbEnabled));

// === Personalização de atalhos: barra de espaço é sempre PLAY/PAUSE do deck ativo ===
const shortcutDefaults={
 playA:'A',playB:'S',cueA:'D',cueB:'F',stopA:'G',stopB:'H',
 nextA:'J',nextB:'K',previousA:'U',previousB:'I',loadInactive:'L',

};
let shortcuts={...shortcutDefaults};
try{const saved=JSON.parse(localStorage.getItem('djBeatProShortcuts')||'{}');delete saved.activeA;delete saved.activeB;delete saved.cue1;delete saved.cue2;delete saved.cue3;delete saved.cue4;shortcuts={...shortcuts,...saved}}catch(e){}
const shortcutLabels={
 playA:'Reproduzir / pausar toca-discos A',playB:'Reproduzir / pausar toca-discos B',cueA:'Voltar ao início — toca-discos A',cueB:'Voltar ao início — toca-discos B',
 stopA:'Parar toca-discos A',stopB:'Parar toca-discos B',nextA:'Próxima faixa — toca-discos A',nextB:'Próxima faixa — toca-discos B',
 previousA:'Faixa anterior — toca-discos A',previousB:'Faixa anterior — toca-discos B',
 loadInactive:'Carregar próxima faixa no toca-discos inativo'
};
let captureAction=null;
function renderKeyboard(){
 const grid=$('keyboardGrid');if(!grid)return;
 grid.innerHTML=Object.keys(shortcutLabels).map(action=>`<div class="keyboard-row"><label>${shortcutLabels[action]}<small>${action.startsWith('cue')&&action.length===4?' • depende da biblioteca':''}</small></label><button class="keyboard-key" type="button" data-capture="${action}">${shortcuts[action]===' '?'ESPAÇO':shortcuts[action]}</button></div>`).join('');
}
function saveShortcuts(){try{localStorage.setItem('djBeatProShortcuts',JSON.stringify(shortcuts))}catch(e){}}
function selectActiveDeck(key){activeDeck=key;document.querySelectorAll('.deck').forEach(el=>el.classList.toggle('deck-selected',el.dataset.deck===key));toast(`Deck ${key.toUpperCase()} selecionado`)}
function playAction(key){const d=decks[key];d.audio.paused?play(key):pause(key)}
function stepTrack(key,dir){
 const d=decks[key];if(!musicFiles.length){toast('Importe músicas primeiro.');return}
 let current=musicFiles.indexOf(d.files[d.index]);if(current<0)current=0;
 current=(current+dir+musicFiles.length)%musicFiles.length;loadDeck(key,musicFiles[current]);
}
function loadInactiveDeck(){
 const target=activeDeck==='a'?'b':'a';
 if(!musicFiles.length){toast('Importe músicas na biblioteca primeiro.');return}
 const other=decks[target],current=musicFiles.indexOf(other.files[other.index]);
 const next=(current+1+musicFiles.length)%musicFiles.length;
 loadDeck(target,musicFiles[next]);selectActiveDeck(target);
}
let cueAssignments={};
try{cueAssignments=JSON.parse(localStorage.getItem('djBeatProCueAssignments')||'{}')||{}}catch(e){cueAssignments={}}
function saveCueAssignments(){try{localStorage.setItem('djBeatProCueAssignments',JSON.stringify(cueAssignments))}catch(e){}}
function renderCueSlots(){
 const pad=$('cueNumberPad');if(!pad)return;
 pad.innerHTML=Array.from({length:9},(_,n)=>{
  const slot=String(n+1),selected=Number.isInteger(cueAssignments[slot])?cueAssignments[slot]:-1;
  const chosen=selected>=0?cueFiles[selected]?.name:'Clique para escolher';
  return `<div class="cue-slot">
    <button type="button" class="cue-pick-btn" data-pick-cue="${slot}" title="Escolher arquivo de vinheta para a tecla ${slot}">
      <b>${slot}</b><span>${esc(chosen||'Clique para escolher')}</span>
    </button>
    <input type="file" accept="audio/*" data-cue-file="${slot}" hidden>
    ${selected>=0?'<small class="cue-assigned">VINHETA CONFIGURADA</small>':'<small class="cue-assigned">SEM ARQUIVO</small>'}
  </div>`;
 }).join('');
}
function fireCueSlot(slot){
 const index=Number(cueAssignments[String(slot)]);
 const file=Number.isInteger(index)?cueFiles[index]:null;
 if(!file){toast(`Escolha uma vinheta para o número ${slot}.`);return}
 const audio=new Audio(URL.createObjectURL(file));audio.volume=masterMuted?0:1;
 audio.play().catch(()=>toast('Não foi possível disparar a vinheta.'));
}
function advanceAutoDJ(key){
 const d=decks[key];if(!d.autoPlay||!musicFiles.length)return;
 let index=musicFiles.indexOf(d.files[d.index]);if(index<0)index=musicFiles.indexOf(d.files[d.index]);
 index=(index+1+musicFiles.length)%musicFiles.length;
 loadDeck(key,musicFiles[index]);play(key);
}
function runShortcut(action){
 const map={
  playA:()=>playAction('a'),playB:()=>playAction('b'),
  cueA:()=>{decks.a.audio.currentTime=0;pause('a')},cueB:()=>{decks.b.audio.currentTime=0;pause('b')},
  stopA:()=>{pause('a');decks.a.audio.currentTime=0},stopB:()=>{pause('b');decks.b.audio.currentTime=0},
  nextA:()=>stepTrack('a',1),nextB:()=>stepTrack('b',1),
  previousA:()=>stepTrack('a',-1),previousB:()=>stepTrack('b',-1),
  loadInactive:loadInactiveDeck
 };
 map[action]?.();
}
$('cueNumberPad')?.addEventListener('click',e=>{
 const button=e.target.closest('[data-pick-cue]');if(!button)return;
 const slot=button.dataset.pickCue;
 const picker=$('cueNumberPad').querySelector(`[data-cue-file="${slot}"]`);
 picker?.click();
});
$('cueNumberPad')?.addEventListener('change',e=>{
 const picker=e.target.closest('[data-cue-file]');if(!picker||!picker.files?.length)return;
 const slot=picker.dataset.cueFile,file=picker.files[0];
 if(!file.type.startsWith('audio/')){toast('Selecione um arquivo de áudio.');picker.value='';return}
 cueFiles.push(file);
 cueAssignments[slot]=cueFiles.length-1;
 saveCueAssignments();renderCues();
 toast(`Tecla ${slot} configurada: ${file.name}`);
});
$('keyboardToggle')?.addEventListener('click',()=>{
 const body=$('keyboardBody');body.hidden=!body.hidden;
 $('keyboardToggle').textContent=body.hidden?'CONFIGURAR TECLAS':'OCULTAR TECLAS';
 if(!body.hidden)renderKeyboard();renderCueSlots();
});
$('keyboardGrid')?.addEventListener('click',e=>{
 const btn=e.target.closest('[data-capture]');if(!btn)return;
 captureAction=btn.dataset.capture;btn.textContent='PRESSIONE...';btn.classList.add('capturing');
});
document.addEventListener('keydown',e=>{
 if(captureAction){
  if(['Shift','Control','Alt','Meta'].includes(e.key))return;
  e.preventDefault();
  const key=e.key===' ' ? ' ' : (e.key.length===1?e.key.toUpperCase():e.key);
  if(key===' '){toast('A barra de espaço é reservada para Play/Pause.');captureAction=null;renderKeyboard();return}
  if(/^[1-9]$/.test(key)){toast('As teclas 1 a 9 são reservadas para disparar vinhetas.');captureAction=null;renderKeyboard();return}
  const duplicate=Object.entries(shortcuts).find(([a,k])=>a!==captureAction&&k===key);
  if(duplicate){toast(`Essa tecla já está atribuída a: ${shortcutLabels[duplicate[0]]}`);captureAction=null;renderKeyboard();return}
  shortcuts[captureAction]=key;saveShortcuts();captureAction=null;renderKeyboard();toast('Atalho personalizado salvo.');return;
 }
 if(e.target.matches('input,textarea,select,[contenteditable="true"]'))return;
 if(e.repeat)return;
 if(e.code==='Space'){e.preventDefault();playAction(activeDeck);return}
 if(/^[1-9]$/.test(e.key)){e.preventDefault();fireCueSlot(e.key);return}
 const key=e.key.length===1?e.key.toUpperCase():e.key;
 const action=Object.keys(shortcuts).find(a=>shortcuts[a]===key);
 if(action){e.preventDefault();runShortcut(action)}
});
$('keyboardReset')?.addEventListener('click',()=>{shortcuts={...shortcutDefaults};saveShortcuts();renderKeyboard();toast('Atalhos padrão restaurados.')});

// Mark the last interacted deck as active, and expose auto-load to the inactive deck.
document.querySelectorAll('.deck').forEach(el=>el.addEventListener('pointerdown',()=>selectActiveDeck(el.dataset.deck)));
document.querySelectorAll('[data-load]').forEach(()=>{});
document.addEventListener('click',e=>{
 const load=e.target.closest('[data-load]');if(load)selectActiveDeck(load.dataset.deck);
});

// === Painel eletrônico: textos grandes com fundos e animações internas ===
const display=$('ledTextDisplay'),output=$('ledTextOutput');
$('ledTextToggle')?.addEventListener('click',()=>{
 const controls=$('ledTextControls');controls.hidden=!controls.hidden;
 $('ledTextToggle').textContent=controls.hidden?'ABRIR PAINEL':'OCULTAR PAINEL';
});
$('ledTextShow')?.addEventListener('click',()=>{
 const value=$('ledTextInput').value.trim();if(!value){toast('Digite um texto para exibir no painel.');return}
 output.textContent=value;output.style.color=$('ledTextColor').value;
 display.className='led-text-display visible effect-'+$('ledEffectSelect').value+' bg-'+$('ledBgSelect').value+' anim-'+$('ledTextAnimation').value;
 toast('Texto exibido no Master Visualizer.');
});
$('ledTextHide')?.addEventListener('click',()=>{display.classList.remove('visible');toast('Texto ocultado.')});
$('ledTextInput')?.addEventListener('keydown',e=>{if(e.key==='Enter')$('ledTextShow').click()});
renderKeyboard();renderCueSlots();

setRGBEnabled('a',true);setRGBEnabled('b',true);


// Biblioteca compartilhada: abre/fecha no espaço logo abaixo dos decks.
document.querySelectorAll('[data-open-shared]').forEach(button=>{
 button.setAttribute('aria-expanded','false');
 button.addEventListener('click',()=>{
  const panel=document.getElementById('cloudLibraryPanel');
  if(!panel)return;
  const willOpen=panel.hidden;
  panel.hidden=!willOpen;
  document.querySelectorAll('[data-open-shared]').forEach(btn=>btn.setAttribute('aria-expanded',String(willOpen)));
  if(willOpen){
   panel.scrollIntoView({behavior:'smooth',block:'nearest'});
   const refresh=document.getElementById('cloudRefresh');
   if(refresh)refresh.click();
  }
 });
});



// === Recursos completos dos decks: BPM, hot cues, efeitos, sampler, loop, filtro, PFL e scratch ===
function addDeckFeaturePanels(){
 ['a','b'].forEach(key=>{
  const deck=document.querySelector(`.deck[data-deck="${key}"]`); if(!deck||deck.querySelector('.deck-pro-tools'))return;
  const K=key.toUpperCase();
  const panel=document.createElement('div'); panel.className='deck-pro-tools'; panel.innerHTML=`
   <div class="deck-info-strip"><label>BPM <input id="bpm${K}" type="number" min="40" max="240" step="0.1" placeholder="BPM" title="Informe o BPM da faixa"></label><label>TOM <input id="key${K}" type="text" maxlength="5" placeholder="--" title="Tonalidade da faixa"></label><span id="remain${K}">RESTANTE --:--</span><button type="button" class="keylock-btn active" id="keylock${K}" aria-pressed="true">🔒 KEYLOCK</button></div>
   <div class="deck-tool-row"><div class="tool-group hotcue-group"><b>HOT CUE</b>${[1,2,3].map(n=>`<button type="button" class="hotcue-btn" data-hotcue="${n}" data-deck="${key}" title="Clique para marcar ou voltar ao ponto ${n}">${n}</button>`).join('')}<small>1º clique marca • próximos retornam</small></div>
   <div class="tool-group gain-group"><b>GANHO</b><input id="gain${K}" type="range" min="0" max="200" value="100" aria-label="Ganho do canal"><small id="gainLabel${K}">100%</small></div><div class="tool-group effect-group"><b>EFEITOS</b><select id="effect${K}" aria-label="Efeito de áudio"><option value="off">Desligado</option><option value="echo">Eco</option><option value="reverb">Reverb leve</option><option value="flanger">Flanger</option></select><input id="effectMix${K}" type="range" min="0" max="100" value="35" aria-label="Intensidade do efeito"><button type="button" id="effectOn${K}" class="tool-toggle">ATIVAR</button></div>
   <div class="tool-group sampler-group"><b>SAMPLER</b><select id="sampler${K}" aria-label="Selecionar vinheta"><option value="">Escolher vinheta...</option></select><button type="button" id="samplerPlay${K}" class="tool-toggle">▶ DISPARAR</button></div>
   <div class="tool-group loop-group"><b>LOOP</b><select id="loopSize${K}" aria-label="Tamanho do loop"><option value="1">1 tempo</option><option value="2">2 tempos</option><option value="4" selected>4 tempos</option><option value="8">8 tempos</option><option value="16">16 tempos</option></select><button type="button" id="loopIn${K}">IN</button><button type="button" id="loopOut${K}">OUT</button><button type="button" id="loopClear${K}">SAIR</button></div>
   <div class="tool-group filter-group"><b>FILTRO</b><input id="filter${K}" type="range" min="0" max="100" value="50" aria-label="Filtro passa baixa e passa alta"><small id="filterLabel${K}">NEUTRO</small></div>
   <div class="tool-group pfl-group"><button type="button" id="pfl${K}" class="pfl-btn" aria-pressed="false">SOLO / PFL</button><span>Isola o deck na saída principal. Pré-escuta em fone exige saída de áudio separada.</span></div></div>`;
  const wave=deck.querySelector('.wave-box');wave.insertAdjacentElement('afterend',panel);
 });
}
function updateFilter(key){const d=decks[key],el=$('filter'+key.toUpperCase());if(!d.filter||!el)return;const v=Number(el.value);if(v===50){d.filter.type='lowpass';d.filter.frequency.value=22000;$('filterLabel'+key.toUpperCase()).textContent='NEUTRO'}else if(v<50){d.filter.type='lowpass';d.filter.frequency.value=200+Math.pow(v/50,2)*21800;$('filterLabel'+key.toUpperCase()).textContent='PASSA-BAIXA'}else{d.filter.type='highpass';d.filter.frequency.value=20+Math.pow((v-50)/50,2)*9000;$('filterLabel'+key.toUpperCase()).textContent='PASSA-ALTA'}}
function refreshSamplerOptions(){['a','b'].forEach(k=>{const s=$('sampler'+k.toUpperCase());if(!s)return;const keep=s.value;s.innerHTML='<option value="">Escolher vinheta...</option>'+cueFiles.map((f,i)=>`<option value="${i}">${esc(f.name)}</option>`).join('');if([...s.options].some(o=>o.value===keep))s.value=keep})}
function triggerSampler(key){const select=$('sampler'+key.toUpperCase()),idx=Number(select?.value);if(!select||select.value===''||!cueFiles[idx]){toast('Escolha uma vinheta na biblioteca primeiro.');return}const a=new Audio(URL.createObjectURL(cueFiles[idx]));a.volume=masterMuted?0:Number($('masterVolume')?.value||85)/100;a.play().catch(()=>toast('Não foi possível disparar a vinheta.'))}
function refreshDeckTime(key){const d=decks[key],K=key.toUpperCase(),el=$('remain'+K);if(el){const left=Number.isFinite(d.audio.duration)?Math.max(0,d.audio.duration-d.audio.currentTime):NaN;el.textContent='RESTANTE '+fmt(left)}}
function setupDeckFeatures(){
 addDeckFeaturePanels();refreshSamplerOptions();
 ['a','b'].forEach(key=>{const K=key.toUpperCase(),d=decks[key];
  $('filter'+K).addEventListener('input',()=>updateFilter(key));$('gain'+K).addEventListener('input',e=>{if(d.trim)d.trim.gain.value=Number(e.target.value)/100;$('gainLabel'+K).textContent=e.target.value+'%'});
  $('keylock'+K).addEventListener('click',e=>{const on=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',String(on));e.currentTarget.classList.toggle('active',on);e.currentTarget.textContent=on?'🔒 KEYLOCK':'🔓 KEYLOCK';d.audio.preservesPitch=on;d.audio.mozPreservesPitch=on;d.audio.webkitPreservesPitch=on;toast(on?'Keylock ativado: preserva o tom ao alterar a velocidade.':'Keylock desativado: o tom acompanha a velocidade.')});
  $('effect'+K).addEventListener('change',e=>{if(d.fx){const fx=e.target.value;d.fx.wet.gain.value=fx==='off'||$('effectOn'+K).dataset.on!=='1'?0:Number($('effectMix'+K).value)/100*.55;d.fx.delay.delayTime.value=fx==='flanger'?.012:fx==='echo'?.28:.0001;d.fx.feedback.gain.value=fx==='flanger'?.12:fx==='echo'?.24:0;d.fx.convolver.normalize=fx==='reverb';d.fx.lfoDepth.gain.value=fx==='flanger'?.004:0;d.fx.delay.delayTime.value=fx==='flanger'?.007:fx==='echo'?.28:.0001}toast('Efeito selecionado: '+e.target.options[e.target.selectedIndex].text)});
  $('effectMix'+K).addEventListener('input',e=>{if(d.fx&&$('effect'+K).value!=='off')d.fx.wet.gain.value=Number(e.target.value)/100*.55});
  $('effectOn'+K).addEventListener('click',e=>{ensureAudio(key);const on=e.currentTarget.dataset.on!=='1';e.currentTarget.dataset.on=on?'1':'0';e.currentTarget.classList.toggle('active',on);e.currentTarget.textContent=on?'ATIVO':'ATIVAR';if(d.fx)d.fx.wet.gain.value=on&&$('effect'+K).value!=='off'?Number($('effectMix'+K).value)/100*.55:0});
  $('samplerPlay'+K).addEventListener('click',()=>triggerSampler(key));
  $('loopIn'+K).addEventListener('click',()=>{if(!d.audio.src){toast('Carregue uma faixa primeiro.');return}d.loopIn=d.audio.currentTime;toast('Ponto IN definido em '+fmt(d.loopIn))});
  $('loopOut'+K).addEventListener('click',()=>{if(d.loopIn===null){toast('Defina o ponto IN primeiro.');return}const bpm=Number($('bpm'+K).value)||120,beats=Number($('loopSize'+K).value);d.loopOut=d.loopIn+beats*60/bpm;if(Number.isFinite(d.audio.duration)&&d.loopOut>d.audio.duration){toast('O loop selecionado ultrapassa o fim da faixa.');return}d.audio.currentTime=d.loopIn;d.loop=true;d.loopMode='manual';$('loopOut'+K).classList.add('active');if(d.audio.paused)play(key);toast('Loop de '+beats+' tempo(s) ativado.')});
  $('loopClear'+K).addEventListener('click',()=>{d.loop=false;d.loopMode='';d.loopIn=d.loopOut=null;$('loopOut'+K).classList.remove('active');toast('Loop desativado.')});
  $('pfl'+K).addEventListener('click',e=>{d.pfl=!d.pfl;e.currentTarget.setAttribute('aria-pressed',String(d.pfl));e.currentTarget.classList.toggle('active',d.pfl);['a','b'].forEach(updateGain);toast(d.pfl?'Solo/PFL ativado na saída principal. Para pré-escuta independente, configure uma segunda saída de áudio.':'Solo/PFL desativado.')});
  $('bpm'+K).addEventListener('change',()=>toast('BPM do Deck '+K+' definido manualmente.'));
  deck.querySelectorAll('[data-hotcue]').forEach(btn=>btn.addEventListener('click',()=>{const n=Number(btn.dataset.hotcue)-1;if(!d.audio.src){toast('Carregue uma faixa primeiro.');return}if(d.hotCues[n]===null){d.hotCues[n]=d.audio.currentTime;btn.classList.add('set');toast('Hot Cue '+(n+1)+' marcado em '+fmt(d.audio.currentTime))}else{d.audio.currentTime=d.hotCues[n];if(d.audio.paused)play(key);toast('Voltando ao Hot Cue '+(n+1))}}));
  const platter=$('platter'+K);let drag=null;platter.addEventListener('pointerdown',e=>{if(!d.scratch)return;ensureAudio(key);drag={x:e.clientX,time:d.audio.currentTime,wasPlaying:!d.audio.paused};if(drag.wasPlaying)pause(key);platter.setPointerCapture(e.pointerId);platter.classList.add('scratching')});platter.addEventListener('pointermove',e=>{if(!drag)return;const delta=e.clientX-drag.x;d.audio.currentTime=Math.max(0,Math.min(d.audio.duration||1,drag.time-delta*.035));});const endScratch=()=>{if(!drag)return;const resume=drag.wasPlaying;drag=null;platter.classList.remove('scratching');if(resume)play(key)};platter.addEventListener('pointerup',endScratch);platter.addEventListener('pointercancel',endScratch);
  d.audio.addEventListener('timeupdate',()=>{refreshDeckTime(key);if(d.loop&&d.loopIn!==null&&d.loopOut!==null&&d.audio.currentTime>=d.loopOut)d.audio.currentTime=d.loopIn});
 });
 const master=$('masterVolume');master?.addEventListener('input',()=>['a','b'].forEach(updateGain));
 document.querySelectorAll('[data-mixer-tab]').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('[data-mixer-tab]').forEach(x=>x.classList.toggle('active',x===btn));const tab=btn.dataset.mixerTab;$('videoMixerPanel').hidden=tab!=='video';$('scratchMixerPanel').hidden=tab!=='scratch';document.querySelectorAll('.mixer>.master-knobs,.mixer>.channel,.mixer>.cross-area,.mixer>.master-actions').forEach(el=>el.hidden=tab!=='mix')}));
 $('scratchToggle')?.addEventListener('click',e=>{const enabled=e.currentTarget.dataset.on!=='1';e.currentTarget.dataset.on=enabled?'1':'0';['a','b'].forEach(k=>{decks[k].scratch=enabled;$('platter'+k.toUpperCase()).classList.toggle('scratch-ready',enabled)});e.currentTarget.textContent=enabled?'DESATIVAR SCRATCH':'ATIVAR SCRATCH';toast(enabled?'Scratch ativado nos dois pratos.':'Scratch desativado.')});
 $('videoFile')?.addEventListener('change',e=>{const f=e.target.files?.[0];if(!f)return;$('videoPreview').src=URL.createObjectURL(f);toast('Vídeo carregado no painel de vídeo.')});
}
setupDeckFeatures();
['a','b'].forEach(key=>{const canvas=$('wave'+key.toUpperCase());canvas?.addEventListener('click',e=>{const d=decks[key];if(!d.audio.src||!Number.isFinite(d.audio.duration))return;const r=canvas.getBoundingClientRect();const ratio=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));d.audio.currentTime=ratio*d.audio.duration;toast('Posição da faixa ajustada.')})});

// === Navegador, busca, playlists simples e gravação da sessão ===
let librarySearch='', selectedFolder='';
function installBrowserAndRecorder(){
 const lib=document.querySelector('.library.panel');
 if(lib&&!$('librarySearch')){
  const bar=document.createElement('div');bar.className='browser-toolbar';bar.innerHTML='<input id="librarySearch" type="search" placeholder="⌕ Pesquisar músicas..." aria-label="Pesquisar músicas"><select id="folderFilter" aria-label="Filtrar pasta"><option value="">Todas as pastas</option></select><select id="playlistSelect" aria-label="Playlists"><option value="">Playlists...</option></select><button type="button" id="playlistCreate">+ PLAYLIST</button><button type="button" id="clearLibrarySearch">LIMPAR</button>';
  lib.querySelector('.library-tabs').insertAdjacentElement('afterend',bar);
  $('librarySearch').addEventListener('input',e=>{librarySearch=e.target.value.toLocaleLowerCase('pt-BR');renderMusic()});
  $('folderFilter').addEventListener('change',e=>{selectedFolder=e.target.value;renderMusic()});
  $('clearLibrarySearch').addEventListener('click',()=>{$('librarySearch').value='';$('folderFilter').value='';librarySearch='';selectedFolder='';renderMusic()});$('playlistCreate').addEventListener('click',()=>{if(!musicFiles.length){toast('Importe músicas antes de criar uma playlist.');return}const name=prompt('Nome da nova playlist:');if(!name?.trim())return;const playlists=loadPlaylists();playlists[name.trim()]=musicFiles.map(f=>f.name);savePlaylists(playlists);refreshPlaylistOptions();$('playlistSelect').value=name.trim();toast('Playlist criada com as músicas atuais.')});$('playlistSelect').addEventListener('change',e=>{const names=loadPlaylists()[e.target.value];if(!names)return;librarySearch='';$('librarySearch').value='';selectedFolder='';$('folderFilter').value='';const allowed=new Set(names);const matches=musicFiles.filter(f=>allowed.has(f.name));$('musicList').innerHTML=matches.length?matches.map(f=>{const i=musicFiles.indexOf(f);return `<div class="track-row"><span class="track-num">♫</span><div class="track-name">${esc(f.name)}</div><button class="mini-btn" data-load="${i}" data-deck="a">CARREGAR A</button><button class="mini-btn pink" data-load="${i}" data-deck="b">CARREGAR B</button></div>`}).join(''):'<div class="empty">As músicas desta playlist ainda não foram importadas nesta sessão.</div>'});
 }
 const record=document.createElement('section');record.className='panel record-panel';record.id='recordPanel';record.innerHTML='<div class="panel-head"><div><span class="eyebrow">GRAVAÇÃO DA SESSÃO</span><h2>Gravar mixagem</h2></div><span id="recordStatus" class="record-status">PRONTO PARA GRAVAR</span></div><div class="record-actions"><button type="button" id="recordStart" class="outline-btn">● INICIAR GRAVAÇÃO</button><button type="button" id="recordStop" class="outline-btn" disabled>■ PARAR E SALVAR</button><span id="recordHint">A gravação captura o áudio dos decks compatíveis com captura de mídia do navegador.</span></div>';
 if(!$('recordPanel'))document.querySelector('.library-grid')?.insertAdjacentElement('afterend',record);
 const tabbar=document.createElement('div');tabbar.className='workspace-tabs';tabbar.innerHTML='<button type="button" data-workspace="browser" class="active">NAVEGADOR</button><button type="button" data-workspace="sampler">SAMPLER</button><button type="button" data-workspace="effects">EFEITOS</button><button type="button" data-workspace="record">GRAVAÇÃO</button>';
 if(!document.querySelector('.workspace-tabs'))document.querySelector('.library-grid')?.insertAdjacentElement('beforebegin',tabbar);
 tabbar.querySelectorAll('button').forEach(btn=>btn.addEventListener('click',()=>{tabbar.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===btn));const target=btn.dataset.workspace;const el=target==='browser'?$('biblioteca'):target==='sampler'?document.querySelector('.cues'):target==='effects'?document.querySelector('.deck-pro-tools'): $('recordPanel');el?.scrollIntoView({behavior:'smooth',block:'center'});if(target==='effects')toast('Os efeitos estão disponíveis separadamente em cada deck.')}));
 $('recordStart').addEventListener('click',startSessionRecording);$('recordStop').addEventListener('click',stopSessionRecording);
 refreshFolderOptions();
}
function loadPlaylists(){try{return JSON.parse(localStorage.getItem('djBeatProPlaylists')||'{}')||{}}catch(e){return {}}}
function savePlaylists(p){try{localStorage.setItem('djBeatProPlaylists',JSON.stringify(p))}catch(e){toast('Não foi possível salvar a playlist neste navegador.')}}
function refreshPlaylistOptions(){const sel=$('playlistSelect');if(!sel)return;const keep=sel.value,items=loadPlaylists();sel.innerHTML='<option value="">Playlists...</option>'+Object.keys(items).map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');if(items[keep])sel.value=keep}
function refreshFolderOptions(){const select=$('folderFilter');if(!select)return;const current=selectedFolder;const folders=[...new Set(musicFiles.map(f=>f.webkitRelativePath?.split('/').slice(0,-1).join('/')||'Arquivos avulsos').filter(Boolean))].sort();select.innerHTML='<option value="">Todas as pastas</option>'+folders.map(f=>`<option value="${esc(f)}">${esc(f)}</option>`).join('');select.value=folders.includes(current)?current:''}
const originalRenderMusic=renderMusic;
renderMusic=function(){
 const list=$('musicList');if(!list)return;$('musicCount').textContent=musicFiles.length;
 const filtered=musicFiles.map((f,i)=>({f,i})).filter(({f})=>(!librarySearch||f.name.toLocaleLowerCase('pt-BR').includes(librarySearch))&&(!selectedFolder||(f.webkitRelativePath?.split('/').slice(0,-1).join('/')||'Arquivos avulsos')===selectedFolder));
 list.innerHTML=filtered.length?filtered.map(({f,i})=>`<div class="track-row"><span class="track-num">${String(i+1).padStart(2,'0')}</span><div class="track-name" title="${esc(f.name)}">${esc(f.name)}<span class="track-sub">${(f.size/1048576).toFixed(1)} MB</span></div><button class="mini-btn" data-load="${i}" data-deck="a">CARREGAR A</button><button class="mini-btn pink" data-load="${i}" data-deck="b">CARREGAR B</button></div>`).join(''):'<div class="empty">Nenhuma música corresponde à pesquisa ou pasta selecionada.</div>';
 refreshFolderOptions();
};
let sessionRecorder=null,recordedChunks=[];
function startSessionRecording(){
 if(sessionRecorder&&sessionRecorder.state==='recording')return;
 try{['a','b'].forEach(k=>{if(decks[k].audio.src)ensureAudio(k)});const recCtx=new (window.AudioContext||window.webkitAudioContext)();const destination=recCtx.createMediaStreamDestination();let connected=0;['a','b'].forEach(k=>{const stream=decks[k].recordDest?.stream;if(stream?.getAudioTracks().length){const src=recCtx.createMediaStreamSource(stream);src.connect(destination);connected++}});if(!connected){toast('Carregue e reproduza uma faixa antes de gravar.');recCtx.close();return}const stream=destination.stream;const mime=['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));sessionRecorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);recordedChunks=[];sessionRecorder.ondataavailable=e=>{if(e.data?.size)recordedChunks.push(e.data)};sessionRecorder.onstop=()=>{const blob=new Blob(recordedChunks,{type:sessionRecorder.mimeType||'audio/webm'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='DJ-Beat-Pro-gravacao-'+new Date().toISOString().replace(/[:.]/g,'-')+'.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);$('recordStatus').textContent='GRAVAÇÃO SALVA';$('recordStart').disabled=false;$('recordStop').disabled=true};sessionRecorder.start(500);$('recordStatus').textContent='● GRAVANDO';$('recordStart').disabled=true;$('recordStop').disabled=false;toast('Gravação iniciada.');}catch(err){toast('Não foi possível iniciar a gravação neste navegador.')}}
function stopSessionRecording(){if(sessionRecorder&&sessionRecorder.state==='recording'){sessionRecorder.stop();toast('Finalizando gravação...')}}
installBrowserAndRecorder();
