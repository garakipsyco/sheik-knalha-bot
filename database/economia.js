'use strict'

const Database = require('better-sqlite3')
const path = require('path')
const crypto = require('crypto')

const db = new Database(path.join(__dirname, 'bot.sqlite'))
db.pragma('journal_mode = WAL')
db.pragma('synchronous = NORMAL')

db.exec(`
CREATE TABLE IF NOT EXISTS economy_accounts(
  chat_id TEXT NOT NULL,
  user_key TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  wallet INTEGER NOT NULL DEFAULT 500,
  bank INTEGER NOT NULL DEFAULT 0,
  job TEXT NOT NULL DEFAULT 'Desempregado',
  job_level INTEGER NOT NULL DEFAULT 1,
  xp INTEGER NOT NULL DEFAULT 0,
  worked_count INTEGER NOT NULL DEFAULT 0,
  successful_robberies INTEGER NOT NULL DEFAULT 0,
  failed_robberies INTEGER NOT NULL DEFAULT 0,
  last_work INTEGER NOT NULL DEFAULT 0,
  last_rob INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(chat_id,user_key)
);

CREATE TABLE IF NOT EXISTS economy_transactions(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL,
  user_key TEXT NOT NULL,
  type TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  target_key TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS economy_job_history(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL,
  user_key TEXT NOT NULL,
  job_id TEXT NOT NULL,
  job_name TEXT NOT NULL,
  event TEXT NOT NULL,
  rank INTEGER NOT NULL DEFAULT 1,
  details TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_economy_ranking
ON economy_accounts(chat_id,bank DESC,wallet DESC);

CREATE INDEX IF NOT EXISTS idx_economy_transactions
ON economy_transactions(chat_id,created_at DESC);

CREATE INDEX IF NOT EXISTS idx_economy_job_history
ON economy_job_history(chat_id,user_key,created_at DESC);
`)

function hasColumn(table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === column)
}

const migrations = [
  ['job_id', "TEXT NOT NULL DEFAULT ''"],
  ['job_xp', 'INTEGER NOT NULL DEFAULT 0'],
  ['job_worked', 'INTEGER NOT NULL DEFAULT 0'],
  ['job_started_at', 'INTEGER NOT NULL DEFAULT 0'],
  ['last_job_change', 'INTEGER NOT NULL DEFAULT 0'],
  ['total_earned', 'INTEGER NOT NULL DEFAULT 0'],
  ['total_spent', 'INTEGER NOT NULL DEFAULT 0']
]

for (const [column, type] of migrations) {
  if (!hasColumn('economy_accounts', column)) {
    db.exec(`ALTER TABLE economy_accounts ADD COLUMN ${column} ${type}`)
  }
}

const JOBS = [
  {
    id: 'entregador',
    name: 'Entregador',
    emoji: '🛵',
    requiredLevel: 1,
    salary: [180, 330],
    xp: [28, 48],
    ranks: ['Auxiliar de Entregas','Entregador','Entregador Sênior','Supervisor de Rotas','Coordenador Logístico']
  },
  {
    id: 'garcom',
    name: 'Garçom',
    emoji: '🍽️',
    requiredLevel: 1,
    salary: [190, 350],
    xp: [30, 50],
    ranks: ['Ajudante de Salão','Garçom','Garçom Sênior','Chefe de Salão','Gerente de Atendimento']
  },
  {
    id: 'atendente',
    name: 'Atendente',
    emoji: '🎧',
    requiredLevel: 2,
    salary: [230, 410],
    xp: [32, 54],
    ranks: ['Atendente Júnior','Atendente','Atendente Sênior','Supervisor','Coordenador de Operações']
  },
  {
    id: 'motorista',
    name: 'Motorista',
    emoji: '🚗',
    requiredLevel: 3,
    salary: [300, 520],
    xp: [35, 58],
    ranks: ['Motorista Iniciante','Motorista','Motorista Executivo','Supervisor de Frota','Gerente de Frota']
  },
  {
    id: 'mecanico',
    name: 'Mecânico',
    emoji: '🔧',
    requiredLevel: 3,
    salary: [320, 560],
    xp: [36, 60],
    ranks: ['Aprendiz de Mecânico','Mecânico','Mecânico Especialista','Chefe de Oficina','Dono de Oficina']
  },
  {
    id: 'seguranca',
    name: 'Segurança',
    emoji: '🛡️',
    requiredLevel: 4,
    salary: [360, 620],
    xp: [38, 62],
    ranks: ['Vigia','Segurança','Segurança Sênior','Chefe de Equipe','Coordenador de Segurança']
  },
  {
    id: 'designer',
    name: 'Designer',
    emoji: '🎨',
    requiredLevel: 4,
    salary: [400, 700],
    xp: [40, 65],
    ranks: ['Designer Júnior','Designer','Designer Sênior','Diretor de Arte','Diretor Criativo']
  },
  {
    id: 'programador',
    name: 'Programador',
    emoji: '💻',
    requiredLevel: 5,
    salary: [520, 900],
    xp: [44, 70],
    ranks: ['Dev Júnior','Desenvolvedor','Dev Sênior','Tech Lead','Arquiteto de Software']
  },
  {
    id: 'advogado',
    name: 'Advogado',
    emoji: '⚖️',
    requiredLevel: 6,
    salary: [620, 1050],
    xp: [48, 75],
    ranks: ['Estagiário Jurídico','Advogado','Advogado Sênior','Sócio','Sócio-Diretor']
  },
  {
    id: 'medico',
    name: 'Médico',
    emoji: '🩺',
    requiredLevel: 7,
    salary: [760, 1250],
    xp: [52, 82],
    ranks: ['Residente','Médico','Especialista','Chefe de Equipe','Diretor Clínico']
  },
  {
    id: 'empresario',
    name: 'Empresário',
    emoji: '🏢',
    requiredLevel: 9,
    salary: [1000, 1700],
    xp: [58, 90],
    ranks: ['Microempresário','Empresário','Empresário Sênior','Diretor Executivo','CEO']
  },
  {
    id: 'investidor',
    name: 'Investidor',
    emoji: '📈',
    requiredLevel: 11,
    salary: [1300, 2200],
    xp: [62, 96],
    ranks: ['Analista','Investidor','Investidor Sênior','Gestor de Capital','Magnata']
  }
]

const WORK_COOLDOWN = 60 * 60
const ROB_COOLDOWN = 2 * 60 * 60
const JOB_CHANGE_COOLDOWN = 20 * 60

const PROMOTION_XP = [0, 350, 900, 1700, 2800]

const WORK_EVENTS = [
  { min: 1, max: 7, type: 'bonus', factor: 0.45, text: 'Você recebeu um bônus por desempenho.' },
  { min: 8, max: 11, type: 'bonus', factor: 0.25, text: 'Um cliente elogiou seu trabalho e você ganhou uma gratificação.' },
  { min: 12, max: 14, type: 'penalty', factor: 0.15, text: 'Um imprevisto reduziu parte do pagamento.' }
]

const now = () => Math.floor(Date.now()/1000)
const rnd = (a,b) => crypto.randomInt(a,b+1)

function normalizeIdentity(...values) {
  const vals = values.flat(Infinity).filter(Boolean).map(v=>String(v).trim())
  const pn = vals.find(v=>v.endsWith('@s.whatsapp.net'))
  if (pn) return `pn:${pn.split('@')[0].split(':')[0].replace(/\D/g,'')}`
  const raw = vals.find(v=>!v.includes('@') && v.replace(/\D/g,'').length>=8)
  if (raw) return `pn:${raw.replace(/\D/g,'')}`
  const lid = vals.find(v=>v.endsWith('@lid'))
  if (lid) return `lid:${lid.split('@')[0].split(':')[0].replace(/\D/g,'')}`
  return vals[0] || ''
}

function getAccount(chatId,userKey) {
  return db.prepare('SELECT * FROM economy_accounts WHERE chat_id=? AND user_key=?').get(chatId,userKey)||null
}

function ensureAccount(chatId,userKey,name='') {
  if (!chatId || !userKey) throw new Error('Identidade inválida.')
  const t=now()
  db.prepare(`
    INSERT OR IGNORE INTO economy_accounts(
      chat_id,user_key,display_name,created_at,updated_at
    ) VALUES(?,?,?,?,?)
  `).run(chatId,userKey,String(name||'').slice(0,100),t,t)

  if (name) {
    db.prepare(`
      UPDATE economy_accounts SET display_name=?,updated_at=?
      WHERE chat_id=? AND user_key=?
    `).run(String(name).slice(0,100),t,chatId,userKey)
  }
  return getAccount(chatId,userKey)
}

function log(chatId,userKey,type,amount=0,targetKey='',details='') {
  db.prepare(`
    INSERT INTO economy_transactions(
      chat_id,user_key,type,amount,target_key,details,created_at
    ) VALUES(?,?,?,?,?,?,?)
  `).run(
    chatId,userKey,type,Math.trunc(amount),targetKey,String(details).slice(0,500),now()
  )
}

function jobLog(chatId,userKey,job,event,rank=1,details='') {
  db.prepare(`
    INSERT INTO economy_job_history(
      chat_id,user_key,job_id,job_name,event,rank,details,created_at
    ) VALUES(?,?,?,?,?,?,?,?)
  `).run(
    chatId,userKey,job?.id||'',job?.name||'',event,rank,String(details).slice(0,500),now()
  )
}

function playerLevel(account) {
  return Math.max(1, Math.floor(Number(account?.xp||0)/500)+1)
}

function jobById(value) {
  const q=String(value||'').trim().toLowerCase()
  if (!q) return null
  return JOBS.find(j =>
    j.id===q ||
    j.name.toLowerCase()===q ||
    j.name.toLowerCase().startsWith(q)
  ) || null
}

function careerRankFromXp(jobXp) {
  const xp=Math.max(0,Number(jobXp)||0)
  let rank=1
  for (let i=0;i<PROMOTION_XP.length;i++) {
    if (xp>=PROMOTION_XP[i]) rank=i+1
  }
  return Math.min(rank,5)
}

function careerRankName(account) {
  const job=jobById(account?.job_id) || JOBS.find(j=>j.name===account?.job)
  if (!job) return 'Sem cargo'
  const rank=Math.min(Math.max(Number(account?.job_level)||1,1),job.ranks.length)
  return job.ranks[rank-1]
}

function promotionProgress(account) {
  const rank=Math.min(Math.max(Number(account?.job_level)||1,1),5)
  if (rank>=5) return { current:Number(account?.job_xp)||0, next:null, percent:100 }
  const currentReq=PROMOTION_XP[rank-1]
  const nextReq=PROMOTION_XP[rank]
  const xp=Number(account?.job_xp)||0
  const percent=Math.max(0,Math.min(100,Math.floor(((xp-currentReq)/(nextReq-currentReq))*100)))
  return {current:xp,next:nextReq,percent}
}

function jobAvailability(account) {
  const lvl=playerLevel(account)
  return JOBS.map(job=>({...job,unlocked:lvl>=job.requiredLevel}))
}

function setJob(chatId,userKey,jobId) {
  const account=getAccount(chatId,userKey)
  if (!account) return {error:'account'}
  const job=jobById(jobId)
  if (!job) return {error:'job'}

  const lvl=playerLevel(account)
  if (lvl<job.requiredLevel) {
    return {error:'level',requiredLevel:job.requiredLevel,currentLevel:lvl,job}
  }

  if (account.job_id===job.id) return {error:'same',job}

  const remaining=JOB_CHANGE_COOLDOWN-(now()-Number(account.last_job_change||0))
  if (Number(account.last_job_change||0)>0 && remaining>0) {
    return {error:'cooldown',remaining}
  }

  const previous=jobById(account.job_id)
  db.prepare(`
    UPDATE economy_accounts SET
      job_id=?,job=?,job_level=1,job_xp=0,job_worked=0,
      job_started_at=?,last_job_change=?,updated_at=?
    WHERE chat_id=? AND user_key=?
  `).run(job.id,job.name,now(),now(),now(),chatId,userKey)

  if (previous) jobLog(chatId,userKey,previous,'left',account.job_level,'Troca de emprego')
  jobLog(chatId,userKey,job,'hired',1,'Contratação')

  return {account:getAccount(chatId,userKey),job,previous}
}

function quitJob(chatId,userKey) {
  const a=getAccount(chatId,userKey)
  if (!a) return {error:'account'}
  if (!a.job_id || a.job==='Desempregado') return {error:'unemployed'}

  const job=jobById(a.job_id)
  db.prepare(`
    UPDATE economy_accounts SET
      job_id='',job='Desempregado',job_level=1,job_xp=0,job_worked=0,
      job_started_at=0,last_job_change=?,updated_at=?
    WHERE chat_id=? AND user_key=?
  `).run(now(),now(),chatId,userKey)

  jobLog(chatId,userKey,job,'quit',a.job_level,'Demissão voluntária')
  return {account:getAccount(chatId,userKey),job}
}

function deposit(c,u,n) {
  const a=getAccount(c,u); n=Math.floor(Number(n))
  if(!a||!Number.isFinite(n)||n<=0||a.wallet<n)return null
  db.transaction(()=>{
    db.prepare('UPDATE economy_accounts SET wallet=wallet-?,bank=bank+?,updated_at=? WHERE chat_id=? AND user_key=?').run(n,n,now(),c,u)
    log(c,u,'deposit',n)
  })()
  return getAccount(c,u)
}

function withdraw(c,u,n) {
  const a=getAccount(c,u); n=Math.floor(Number(n))
  if(!a||!Number.isFinite(n)||n<=0||a.bank<n)return null
  db.transaction(()=>{
    db.prepare('UPDATE economy_accounts SET bank=bank-?,wallet=wallet+?,updated_at=? WHERE chat_id=? AND user_key=?').run(n,n,now(),c,u)
    log(c,u,'withdraw',n)
  })()
  return getAccount(c,u)
}

function transfer(c,a,b,n) {
  if(a===b)return{error:'self'}
  const x=getAccount(c,a),y=getAccount(c,b); n=Math.floor(Number(n))
  if(!x||!y||!Number.isFinite(n)||n<=0)return{error:'invalid'}
  if(x.wallet<n)return{error:'funds'}
  db.transaction(()=>{
    db.prepare('UPDATE economy_accounts SET wallet=wallet-?,total_spent=total_spent+?,updated_at=? WHERE chat_id=? AND user_key=?').run(n,n,now(),c,a)
    db.prepare('UPDATE economy_accounts SET wallet=wallet+?,total_earned=total_earned+?,updated_at=? WHERE chat_id=? AND user_key=?').run(n,n,now(),c,b)
    log(c,a,'transfer_out',n,b); log(c,b,'transfer_in',n,a)
  })()
  return{from:getAccount(c,a),to:getAccount(c,b)}
}

function work(chatId,userKey) {
  const a=getAccount(chatId,userKey)
  if(!a)return{error:'account'}
  if(!a.job_id || a.job==='Desempregado')return{error:'unemployed'}

  const job=jobById(a.job_id)
  if(!job)return{error:'job'}

  const remaining=WORK_COOLDOWN-(now()-Number(a.last_work||0))
  if(remaining>0)return{error:'cooldown',remaining}

  const oldRank=Math.min(Math.max(Number(a.job_level)||1,1),5)
  const rankFactor=1 + ((oldRank-1)*0.12)
  let earned=Math.round(rnd(job.salary[0],job.salary[1])*rankFactor)
  const xpGain=rnd(job.xp[0],job.xp[1])
  const jobXpGain=rnd(65,105)

  const roll=rnd(1,100)
  const event=WORK_EVENTS.find(e=>roll>=e.min&&roll<=e.max)||null
  let eventDelta=0

  if(event?.type==='bonus'){
    eventDelta=Math.max(1,Math.round(earned*event.factor))
    earned+=eventDelta
  } else if(event?.type==='penalty'){
    eventDelta=-Math.max(1,Math.round(earned*event.factor))
    earned=Math.max(1,earned+eventDelta)
  }

  const newJobXp=Number(a.job_xp||0)+jobXpGain
  const newRank=careerRankFromXp(newJobXp)
  const promoted=newRank>oldRank

  db.prepare(`
    UPDATE economy_accounts SET
      wallet=wallet+?,
      xp=xp+?,
      job_xp=?,
      job_level=?,
      job_worked=job_worked+1,
      worked_count=worked_count+1,
      total_earned=total_earned+?,
      last_work=?,
      updated_at=?
    WHERE chat_id=? AND user_key=?
  `).run(
    earned,xpGain,newJobXp,newRank,earned,now(),now(),chatId,userKey
  )

  log(chatId,userKey,'work',earned,'',`${job.name}; cargo ${newRank}`)
  if(promoted){
    jobLog(chatId,userKey,job,'promotion',newRank,job.ranks[newRank-1])
  }

  return{
    account:getAccount(chatId,userKey),
    earned,xpGain,jobXpGain,job,
    event,eventDelta,promoted,
    oldRank,newRank,
    newRankName:job.ranks[newRank-1]
  }
}

function rob(c,a,b) {
  if(a===b)return{error:'self'}
  const thief=getAccount(c,a),target=getAccount(c,b)
  if(!thief||!target)return{error:'account'}
  const rem=ROB_COOLDOWN-(now()-thief.last_rob)
  if(rem>0)return{error:'cooldown',remaining:rem}
  if(target.wallet<200)return{error:'poor'}
  const success=rnd(1,100)<=42
  let amount=0
  db.transaction(()=>{
    if(success){
      const max=Math.min(target.wallet,Math.max(100,Math.floor(target.wallet*.25)))
      amount=rnd(Math.min(80,max),max)
      db.prepare('UPDATE economy_accounts SET wallet=wallet+?,total_earned=total_earned+?,successful_robberies=successful_robberies+1,last_rob=?,updated_at=? WHERE chat_id=? AND user_key=?')
        .run(amount,amount,now(),now(),c,a)
      db.prepare('UPDATE economy_accounts SET wallet=MAX(0,wallet-?),total_spent=total_spent+?,updated_at=? WHERE chat_id=? AND user_key=?')
        .run(amount,amount,now(),c,b)
      log(c,a,'rob_success',amount,b);log(c,b,'robbed',-amount,a)
    }else{
      amount=Math.min(thief.wallet,rnd(80,240))
      db.prepare('UPDATE economy_accounts SET wallet=MAX(0,wallet-?),total_spent=total_spent+?,failed_robberies=failed_robberies+1,last_rob=?,updated_at=? WHERE chat_id=? AND user_key=?')
        .run(amount,amount,now(),now(),c,a)
      log(c,a,'rob_fail',-amount,b)
    }
  })()
  return{success,amount,thief:getAccount(c,a),target:getAccount(c,b)}
}

function ranking(c,l=10) {
  return db.prepare(`
    SELECT *,(wallet+bank) total
    FROM economy_accounts
    WHERE chat_id=?
    ORDER BY total DESC,xp DESC
    LIMIT ?
  `).all(c,Math.min(Math.max(Number(l)||10,1),20))
}

function careerRanking(c,l=10) {
  return db.prepare(`
    SELECT *,
      (job_level * 100000 + job_xp) career_score
    FROM economy_accounts
    WHERE chat_id=? AND job_id <> ''
    ORDER BY job_level DESC,job_xp DESC,worked_count DESC
    LIMIT ?
  `).all(c,Math.min(Math.max(Number(l)||10,1),20))
}

function statement(c,u,l=10) {
  return db.prepare(`
    SELECT * FROM economy_transactions
    WHERE chat_id=? AND user_key=?
    ORDER BY id DESC LIMIT ?
  `).all(c,u,Math.min(Math.max(Number(l)||10,1),20))
}

function jobHistory(c,u,l=10) {
  return db.prepare(`
    SELECT * FROM economy_job_history
    WHERE chat_id=? AND user_key=?
    ORDER BY id DESC LIMIT ?
  `).all(c,u,Math.min(Math.max(Number(l)||10,1),20))
}

const fmt=n=>`G$ ${Number(n||0).toLocaleString('pt-BR')}`
const timeLeft=s=>{
  s=Math.max(0,Math.ceil(Number(s)||0))
  const h=Math.floor(s/3600),m=Math.ceil((s%3600)/60)
  return h?`${h}h ${m}min`:`${m}min`
}

module.exports={
  db,JOBS,WORK_COOLDOWN,ROB_COOLDOWN,JOB_CHANGE_COOLDOWN,PROMOTION_XP,
  normalizeIdentity,ensureAccount,getAccount,
  playerLevel,jobById,jobAvailability,careerRankFromXp,careerRankName,promotionProgress,
  setJob,quitJob,deposit,withdraw,transfer,work,rob,ranking,careerRanking,
  statement,jobHistory,fmt,timeLeft
}
