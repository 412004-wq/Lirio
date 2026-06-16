// MBTI Werewolf - front-end demo
const MBTIS = ["INTJ","ENTJ","ISTJ","ESTJ","INFP","ENFP","ISFP","ESFP","INTP","ENTP","ISTP","ESTP","INFJ","ENFJ","ISFJ","ESFJ"]

const ROLES_12 = [
  'Villager','Villager','Villager','Villager','Seer','Witch','Hunter','Idiot',
  'Werewolf','Werewolf','Werewolf','WhiteWolf'
]
const ROLES_6 = ['Seer','Witch','Hunter','Werewolf','WolfKing','WolfBeauty']

let state = {
  mode:12, seats:[], humanCount:4, day:true, turnIndex:0, phase:'idle'
}

const seatsEl = document.getElementById('seats')
const chatEl = document.getElementById('chat')
const logEl = document.getElementById('log')
const startBtn = document.getElementById('startBtn')
const modeSelect = document.getElementById('modeSelect')
const humanCountInput = document.getElementById('humanCount')
const toggleDayBtn = document.getElementById('toggleDayBtn')
const messageInput = document.getElementById('messageInput')
const sendBtn = document.getElementById('sendBtn')
const timerEl = document.getElementById('timer')
const turnStatus = document.getElementById('turnStatus')

function log(msg){ const d=document.createElement('div'); d.textContent=msg; logEl.prepend(d)}

function makeSeats(n){
  state.seats = []
  for(let i=1;i<=n;i++) state.seats.push({id:i,slot:i,player:null,alive:true,offline:false})
}

function renderSeats(){
  seatsEl.innerHTML=''
  const n = state.seats.length
  state.seats.forEach(s=>{
    const el = document.createElement('div'); el.className='seat'+(s.offline?' offline':'')
    el.id = 'seat-'+s.id
    el.innerHTML = `<div class="mask">🕶</div><h4>#${s.slot} ${s.player? (s.player.name):'(空位)'} </h4><div class='sub'>${s.player? s.player.summary:''}</div>`
    seatsEl.appendChild(el)
  })
}

function assignRolesHumanFirst(humanCount){
  const total = state.seats.length
  const roles = state.mode===12? [...ROLES_12] : [...ROLES_6]
  // expand roles to match total by filling villagers/werewolves appropriately
  while(roles.length<total){ roles.push('Villager') }
  shuffle(roles)
  // pick human seats
  const indices = [...Array(total).keys()]
  shuffle(indices)
  const humanIndices = indices.slice(0,humanCount)
  for(let i=0;i<total;i++){
    const isHuman = humanIndices.includes(i)
    const mbti = isHuman? null : MBTIS[i%MBTIS.length]
    state.seats[i].player = {
      name: isHuman? `真人${i+1}` : `AI-${i+1}`,
      mbti: mbti,
      role: roles[i],
      isAI: !isHuman
    }
    state.seats[i].summary = state.seats[i].player.isAI? `AI - ${state.seats[i].player.mbti}` : '真人'
  }
}

function shuffle(a){ for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]} }

function startGame(){
  state.mode = parseInt(modeSelect.value)
  const total = state.mode===12?12:6
  makeSeats(total)
  assignRolesHumanFirst(parseInt(humanCountInput.value))
  renderSeats()
  chatEl.innerHTML = ''
  log(`遊戲啟動：${state.mode}人局，真人 ${state.humanCount}（UI設定）`)
  state.day = true; state.phase='speaking'; state.turnIndex = 0
  nextTurn()
}

function nextTurn(){
  if(state.phase!=='speaking') return
  // find next alive
  let idx = state.turnIndex % state.seats.length
  let attempts=0
  while(!state.seats[idx].alive && attempts<state.seats.length){ idx=(idx+1)%state.seats.length; attempts++ }
  state.turnIndex = idx
  const seat = state.seats[idx]
  focusSeat(idx)
  startSpeakingFor(seat)
}

function focusSeat(idx){
  document.querySelectorAll('.seat').forEach(el=>el.classList.remove('focus'))
  const el = document.getElementById('seat-'+state.seats[idx].id)
  if(el) el.classList.add('focus')
}

let speakTimer = null
function startSpeakingFor(seat){
  turnStatus.textContent = `第 ${seat.slot} 號發言中：${seat.player.name}`
  messageInput.value=''
  messageInput.disabled = !(!seat.player.isAI && state.day)
  sendBtn.disabled = true
  const duration = seat.player.isAI? 0.1 : 120
  let remain = duration
  setTimerDisplay(remain)
  if(seat.player.isAI){
    // simulate backend quick generation (0.1s) then frontend typing 1.5s
    setTimeout(()=>{
      const txt = aiGenerateOne(seat.player.mbti, seat)
      showTypingThenSend(seat, txt)
    },100)
  }else{
    // human: enable input, one message only
    messageInput.placeholder = '您本輪唯一的一則訊息（限時）'
    messageInput.addEventListener('input', onInput)
    sendBtn.disabled = true
    sendBtn.onclick = ()=>{ commitMessage(seat, messageInput.value.trim(), false) }
    // timer countdown
    let t = duration
    speakTimer = setInterval(()=>{
      t -= 1
      setTimerDisplay(t)
      if(t<=0){ clearInterval(speakTimer); onHumanTimeout(seat) }
    },1000)
  }
}

function setTimerDisplay(s){
  const mm = Math.floor(s/60).toString().padStart(2,'0')
  const ss = Math.floor(s%60).toString().padStart(2,'0')
  timerEl.textContent = `${mm}:${ss}`
}

function onInput(e){
  const v = e.target.value.trim()
  sendBtn.disabled = v.length===0
}

function commitMessage(seat, text, isAI){
  // single message rule: lock input
  if(!isAI){ messageInput.disabled=true; sendBtn.disabled=true; messageInput.removeEventListener('input', onInput); clearInterval(speakTimer) }
  const el = document.createElement('div'); el.className='message '+(isAI?'ai':'')
  el.innerHTML = `<strong>#${seat.slot} ${seat.player.name}：</strong> <span>${escapeHtml(text)}</span>`
  chatEl.appendChild(el); chatEl.scrollTop = chatEl.scrollHeight
  log(`#${seat.slot} 發言：${text}`)
  // move to next
  state.turnIndex = (state.turnIndex+1) % state.seats.length
  setTimeout(()=>nextTurn(), isAI?1600:600)
}

function onHumanTimeout(seat){
  const sys = document.createElement('div'); sys.className='message sys'; sys.textContent = `${seat.slot}號玩家超時未發言`;
  chatEl.appendChild(sys); chatEl.scrollTop = chatEl.scrollHeight
  log(`${seat.slot} 超時未發言`) 
  messageInput.disabled=true; sendBtn.disabled=true; messageInput.removeEventListener('input', onInput)
  state.turnIndex = (state.turnIndex+1) % state.seats.length
  nextTurn()
}

function aiGenerateOne(mbti, seat){
  // simplified templates per mbti family
  const templates = {
    'INTJ':'票型不合，懷疑 '+randSlot(seat), 'ENTJ':'聽我歸票，跟我投'+randSlot(seat),'ISTJ':'1. '+randSlot(seat)+' 可疑','INFP':'我覺得...但也可能我錯',
    'ENFP':'直覺推 '+randSlot(seat),'ISTP':'出他，過','INTP':'這樣看起來像是策略性迷惑','ESFP':'我超喜歡當場控場'
  }
  return templates[mbti] || (`我選擇投 ${randSlot(seat)}`)
}

function randSlot(seat){
  const alive = state.seats.filter(s=>s.alive && s.id!==seat.id)
  if(alive.length===0) return '1'
  return alive[Math.floor(Math.random()*alive.length)].slot
}

function showTypingThenSend(seat, txt){
  const typing = document.createElement('div'); typing.className='message ai'; typing.innerHTML = `<strong>#${seat.slot} ${seat.player.name}：</strong> <span class='typing'>${escapeHtml(txt)}</span>`
  chatEl.appendChild(typing); chatEl.scrollTop = chatEl.scrollHeight
  // keep typing for 1.5s
  setTimeout(()=>{ // replace with final
    typing.querySelector('.typing').outerHTML = `<span>${escapeHtml(txt)}</span>`
    state.turnIndex = (state.turnIndex+1) % state.seats.length
    setTimeout(()=>nextTurn(),600)
  },1500)
}

function escapeHtml(s){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') }

function onToggleDay(){ state.day = !state.day; document.body.classList.toggle('night',!state.day); log('切換至 '+(state.day?'白天':'黑夜')) }

function revealAll(){
  const overlay = document.getElementById('revealOverlay'); overlay.classList.remove('hidden');
  overlay.innerHTML=''
  const grid = document.createElement('div'); grid.className='reveal-grid'
  overlay.appendChild(grid)
  state.seats.forEach(s=>{
    const card = document.createElement('div'); card.className='card'
    card.innerHTML = `<div class='front'>面具</div><div class='back'>${s.player? (s.player.isAI? 'AI - '+s.player.mbti : s.player.name):''}<div style='font-size:12px;margin-top:8px'>${s.player? s.player.role:''}</div></div>`
    grid.appendChild(card)
  })
  // flip sequentially
  let i=0
  const itv = setInterval(()=>{
    const c = grid.children[i]
    if(!c){ clearInterval(itv); setTimeout(()=>overlay.classList.add('hidden'),1500); return }
    c.classList.add('flipped')
    i++
  },500)
}

startBtn.onclick = ()=>{ state.humanCount = parseInt(humanCountInput.value)||0; startGame() }
toggleDayBtn.onclick = ()=>{ onToggleDay() }

// simple keyboard send for demo
messageInput.addEventListener('keydown',(e)=>{
  if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); if(!sendBtn.disabled) sendBtn.click() }
})

// helper to expose reveal
window.revealAll = revealAll

// initial render
makeSeats(12); renderSeats(); log('載入完成')
