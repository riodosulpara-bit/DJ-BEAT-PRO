const $ = id => document.getElementById(id);
const decks = {
  a:{audio:$('audioA'), files:[], index:-1, audioCtx:null, source:null, filters:[], gain:null, loop:false, autoPlay:false, analyser:null, dataArray:null, rgbEnabled:true, rgbPower:0, rgbHue:190, rgbPrevious:0, rgbHit:0},
  b:{audio:$('audioB'), files:[], index:-1, audioCtx:null, source:null, filters:[], gain:null, loop:false, autoPlay:false, analyser:null, dataArray:null, rgbEnabled:true, rgbPower:0, rgbHue:190, rgbPrevious:0, rgbHit:0}
};
let musicFiles=[], cueFiles=[], activeTab='music', masterMuted=false, activeDeck='a', visualLevel=0;
const toast = msg => {const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2300)};
const fmt = s => {if(!Number.isFinite(s))return '00:00';let m=Math.floor(s/60),sec=Math.floor(s%60);return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`};
function addFiles(files,kind){const arr=Array.from(files).filter(f=>f.type.startsWith('audio/'));if(!arr.length){toast('Nenhum arquivo de áudio compatível encontrado.');return}if(kind==='music'){musicFiles.push(...arr);renderMusic();}else{cueFiles.push(...arr);renderCues()}toast(`${arr.length} arquivo(s) importado(s).`)}
function renderMusic(){ $('musicCount').textContent=musicFiles.length;$('musicList').innerHTML=musicFiles.length?musicFiles.map((f,i)=>`<div class="track-row"><span class="track-num">${String(i+1).padStart(2,'0')}</span><div class="track-name" title="${esc(f.name)}">${esc(f.name)}<span class="track-sub">${(f.size/1048576).toFixed(1)} MB</span></div><button class="mini-btn" data-load="${i}" data-deck="a">A CARREGAR</button><button class="mini-btn pink" data-load="${i}" data-deck="b">B CARREGAR</button></div>`).join(''):'<div class="empty">Arraste arquivos de áudio ou importe uma pasta para começar.</div>'}
function renderCues(){$('cueCount').textContent=cueFiles.length;$('cueGrid').innerHTML=cueFiles.length?cueFiles.map((f,i)=>`<div class="cue-card"><b>✦ ${esc(f.name)}</b><span>VINHETA ${String(i+1).padStart(2,'0')}</span></div>`).join(''):'<div class="empty">Adicione vinhetas, drops e efeitos sonoros.</div>';renderCueSlots()}
function esc(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function loadDeck(key,file){activeDeck=key;document.querySelectorAll('.deck').forEach(el=>el.classList.toggle('deck-selected',el.dataset.deck===key));const d=decks[key];if(!file)return;d.files=key==='a'?musicFiles.slice():musicFiles.slice();d.index=d.files.indexOf(file);if(d.index<0){d.files.push(file);d.index=d.files.length-1}d.audio.src=URL.createObjectURL(file);d.audio.load();$(`title${key.toUpperCase()}`).textContent=file.name;$(`time${key.toUpperCase()}`).textContent='00:00 / --:--';drawWave(key);toast(`Carregado no Deck ${key.toUpperCase()}: ${file.name}`)}
function ensureAudio(key){const d=decks[key];if(d.audioCtx)return;const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx){toast('Seu navegador não oferece suporte ao mixer de áudio.');return}const ctx=d.audioCtx=new Ctx();const source=ctx.createMediaElementSource(d.audio);d.source=source;const low=ctx.createBiquadFilter();low.type='lowshelf';low.frequency.value=250;const mid=ctx.createBiquadFilter();mid.type='peaking';mid.frequency.value=1000;mid.Q.value=1;const high=ctx.createBiquadFilter();high.type='highshelf';high.frequency.value=4000;const gain=ctx.createGain();const analyser=ctx.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.32;d.analyser=analyser;d.dataArray=new Uint8Array(analyser.frequencyBinCount);d.filters=[low,mid,high];d.gain=gain;source.connect(low).connect(mid).connect(high).connect(gain).connect(analyser).connect(ctx.destination);updateEQ(key)}
function play(key){activeDeck=key;document.querySelectorAll('.deck').forEach(el=>el.classList.toggle('deck-selected',el.dataset.deck===key));const d=decks[key];if(!d.audio.src){toast(`Carregue uma música no Deck ${key.toUpperCase()} primeiro.`);return}ensureAudio(key);if(d.audioCtx&&d.audioCtx.state==='suspended')d.audioCtx.resume();d.audio.play().then(()=>{$(`platter${key.toUpperCase()}`).classList.add('spinning')}).catch(()=>toast('Não foi possível reproduzir este arquivo.'))}
function pause(key){const d=decks[key];d.audio.pause();$(`platter${key.toUpperCase()}`).classList.remove('spinning')}
function updateGain(key){const d=decks[key];if(!d.gain)return;const v=Number($(`volume${key.toUpperCase()}`).value)/100;const cross=Number($('crossfader').value)/100;const pan=key==='a'?Math.cos(cross*Math.PI/2):Math.sin(cross*Math.PI/2);d.gain.gain.value=masterMuted?0:v*pan}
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
  // Separação mais precisa por bandas: graves recebem prioridade para o pulso visual.
  const bassEnd=Math.max(5,Math.floor(n*.035));
  const midEnd=Math.max(bassEnd+1,Math.floor(n*.22));
  let bassPeak=0;
  for(let i=0;i<n;i++){
   const v=d.dataArray[i]/255;
   if(i<bassEnd){bass+=v;if(v>bassPeak)bassPeak=v;}
   else if(i<midEnd)mid+=v;
   else treble+=v;
  }
  bass=(bass/Math.max(1,bassEnd))*.55+bassPeak*.45;
  mid/=Math.max(1,midEnd-bassEnd);
  treble/=Math.max(1,n-midEnd);
 }
 const raw=Math.min(1,bass*2.15+mid*.30+treble*.12);
 d.rgbPower=d.rgbPower*.30+raw*.70;
 // Detect a new bass transient to trigger a short, powerful light burst.
 const rise=raw-d.rgbPrevious;
 if(!d.audio.paused && bass>.10 && rise>.018) d.rgbHit=Math.min(1, .72 + bass*.65);
 d.rgbHit=Math.max(0,d.rgbHit*.68-.018);
 d.rgbPrevious=raw;
 // Fast full-spectrum rainbow movement; beat energy drives brightness and flash.
 d.rgbHue=(d.rgbHue+1.2+raw*5.5)%360;
 deck.style.setProperty('--rgb-hue',d.rgbHue.toFixed(1));
 deck.style.setProperty('--rgb-power',Math.min(1,d.rgbPower*2.0+.24).toFixed(3));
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
$('musicFolder').addEventListener('change',e=>addFiles(e.target.files,'music'));$('cueFolder').addEventListener('change',e=>addFiles(e.target.files,'cues'));$('crossfader').addEventListener('input',()=>['a','b'].forEach(updateGain));$('masterMute').addEventListener('click',()=>{masterMuted=!masterMuted;['a','b'].forEach(updateGain);$('masterMute').textContent=masterMuted?'◖ UNMUTE':'◖ MUTE'});$('syncBtn').addEventListener('click',()=>{const a=decks.a.audio,b=decks.b.audio;if(!a.src||!b.src){toast('Carregue músicas nos dois decks para sincronizar.');return}b.playbackRate=a.playbackRate;toast('Velocidade do Deck B sincronizada com o Deck A.')});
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
 playA:'Play / pause Deck A',playB:'Play / pause Deck B',cueA:'Cue Deck A',cueB:'Cue Deck B',
 stopA:'Stop Deck A',stopB:'Stop Deck B',nextA:'Próxima música Deck A',nextB:'Próxima música Deck B',
 previousA:'Música anterior Deck A',previousB:'Música anterior Deck B',
 loadInactive:'Carregar próxima música no deck inativo'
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

