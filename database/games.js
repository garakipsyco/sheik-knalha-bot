'use strict'

const Database = require('better-sqlite3')
const path = require('path')
const crypto = require('crypto')

const db = new Database(path.join(__dirname, 'bot.sqlite'))
db.pragma('journal_mode = WAL')
db.pragma('synchronous = NORMAL')

db.exec(`
CREATE TABLE IF NOT EXISTS game_sessions(
  chat_id TEXT NOT NULL,
  game TEXT NOT NULL,
  code TEXT NOT NULL DEFAULT '',
  state_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(chat_id,game)
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_code
ON game_sessions(game,code);

CREATE TABLE IF NOT EXISTS game_stats(
  chat_id TEXT NOT NULL,
  user_key TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  plays INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(chat_id,user_key)
);

CREATE TABLE IF NOT EXISTS game_cooldowns(
  scope TEXT NOT NULL,
  user_key TEXT NOT NULL,
  action TEXT NOT NULL,
  until_at INTEGER NOT NULL,
  PRIMARY KEY(scope,user_key,action)
);

CREATE TABLE IF NOT EXISTS game_rpg(
  chat_id TEXT NOT NULL,
  user_key TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  class TEXT NOT NULL DEFAULT 'Aventureiro',
  level INTEGER NOT NULL DEFAULT 1,
  xp INTEGER NOT NULL DEFAULT 0,
  hp INTEGER NOT NULL DEFAULT 100,
  max_hp INTEGER NOT NULL DEFAULT 100,
  atk INTEGER NOT NULL DEFAULT 12,
  def INTEGER NOT NULL DEFAULT 5,
  gold INTEGER NOT NULL DEFAULT 100,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(chat_id,user_key)
);
`)

const now = () => Math.floor(Date.now()/1000)
const randomInt = (a,b) => crypto.randomInt(a,b+1)
const pick = arr => arr[randomInt(0,arr.length-1)]
const code = () => crypto.randomBytes(3).toString('hex').toUpperCase()

function normalizeIdentity(...values){
  const vals=values.flat(Infinity).filter(Boolean).map(v=>String(v).trim())
  const pn=vals.find(v=>v.endsWith('@s.whatsapp.net'))
  if(pn)return `pn:${pn.split('@')[0].split(':')[0].replace(/\D/g,'')}`
  const raw=vals.find(v=>!v.includes('@')&&v.replace(/\D/g,'').length>=8)
  if(raw)return `pn:${raw.replace(/\D/g,'')}`
  const lid=vals.find(v=>v.endsWith('@lid'))
  if(lid)return `lid:${lid.split('@')[0].split(':')[0].replace(/\D/g,'')}`
  return vals[0]||''
}

function getSession(chatId,game){
  const row=db.prepare('SELECT * FROM game_sessions WHERE chat_id=? AND game=?').get(chatId,game)
  if(!row)return null
  try{return {...row,state:JSON.parse(row.state_json)}}catch{return null}
}

function getSessionByCode(game,sessionCode){
  const row=db.prepare('SELECT * FROM game_sessions WHERE game=? AND code=?').get(game,String(sessionCode||'').toUpperCase())
  if(!row)return null
  try{return {...row,state:JSON.parse(row.state_json)}}catch{return null}
}

function setSession(chatId,game,state,sessionCode=''){
  const t=now()
  const current=getSession(chatId,game)
  const c=sessionCode || current?.code || code()
  db.prepare(`
    INSERT INTO game_sessions(chat_id,game,code,state_json,created_at,updated_at)
    VALUES(?,?,?,?,?,?)
    ON CONFLICT(chat_id,game) DO UPDATE SET
      code=excluded.code,state_json=excluded.state_json,updated_at=excluded.updated_at
  `).run(chatId,game,c,JSON.stringify(state),current?.created_at||t,t)
  return getSession(chatId,game)
}

function deleteSession(chatId,game){
  db.prepare('DELETE FROM game_sessions WHERE chat_id=? AND game=?').run(chatId,game)
}

function touchStat(chatId,userKey,name='',delta={}){
  const t=now()
  db.prepare(`
    INSERT OR IGNORE INTO game_stats(chat_id,user_key,display_name,updated_at)
    VALUES(?,?,?,?)
  `).run(chatId,userKey,String(name||'').slice(0,100),t)
  db.prepare(`
    UPDATE game_stats SET
      display_name=CASE WHEN ?<>'' THEN ? ELSE display_name END,
      plays=MAX(0,plays+?),
      wins=MAX(0,wins+?),
      losses=MAX(0,losses+?),
      points=MAX(0,points+?),
      updated_at=?
    WHERE chat_id=? AND user_key=?
  `).run(name,name,delta.plays||0,delta.wins||0,delta.losses||0,delta.points||0,t,chatId,userKey)
}

function ranking(chatId,limit=10){
  return db.prepare(`
    SELECT * FROM game_stats WHERE chat_id=?
    ORDER BY points DESC,wins DESC,plays DESC LIMIT ?
  `).all(chatId,Math.min(Math.max(Number(limit)||10,1),20))
}

function setCooldown(scope,userKey,action,seconds){
  const until=now()+Math.max(1,Number(seconds)||1)
  db.prepare(`
    INSERT INTO game_cooldowns(scope,user_key,action,until_at)
    VALUES(?,?,?,?)
    ON CONFLICT(scope,user_key,action) DO UPDATE SET until_at=excluded.until_at
  `).run(scope,userKey,action,until)
  return until
}

function cooldownLeft(scope,userKey,action){
  const row=db.prepare('SELECT until_at FROM game_cooldowns WHERE scope=? AND user_key=? AND action=?').get(scope,userKey,action)
  return row?Math.max(0,row.until_at-now()):0
}

function mentionFromInfo(info){
  const c=info?.message?.extendedTextMessage?.contextInfo
  return c?.mentionedJid?.[0] || c?.participant || null
}

function memberKey(member,target){
  return normalizeIdentity(member?.phoneNumber,member?.pn,member?.jid,member?.id,member?.lid,target)
}

function findMember(groupMembers,target){
  if(!target)return null
  return (groupMembers||[]).find(m=>[m.id,m.jid,m.lid,m.phoneNumber,m.pn].filter(Boolean).includes(target))||null
}

function displayMember(member,target){
  return member?.notify||member?.name||member?.verifiedName||String(target||'Usuário').split('@')[0]
}

function formatSeconds(sec){
  sec=Math.max(0,Math.ceil(Number(sec)||0))
  const m=Math.floor(sec/60),s=sec%60
  return m?`${m}m ${s}s`:`${s}s`
}

function economyModule(){
  try{return require('./economia.js')}catch{return null}
}

function economyKey(...values){
  const eco=economyModule()
  return eco?.normalizeIdentity ? eco.normalizeIdentity(...values) : normalizeIdentity(...values)
}

function economyAccount(chatId,userKey,name=''){
  const eco=economyModule()
  if(!eco?.ensureAccount)return null
  return eco.ensureAccount(chatId,userKey,name)
}

function economyBalance(chatId,userKey){
  const eco=economyModule()
  const a=eco?.getAccount?.(chatId,userKey)
  return a?Number(a.wallet)||0:null
}

function economyMove(chatId,fromKey,toKey,amount){
  const eco=economyModule()
  if(!eco?.transfer)return {error:'unavailable'}
  return eco.transfer(chatId,fromKey,toKey,amount)
}

function economyReward(chatId,userKey,name,amount){
  const eco=economyModule()
  if(!eco?.ensureAccount)return false
  const a=eco.ensureAccount(chatId,userKey,name)
  try{
    db.prepare(`
      UPDATE economy_accounts
      SET wallet=wallet+?,total_earned=COALESCE(total_earned,0)+?,updated_at=?
      WHERE chat_id=? AND user_key=?
    `).run(Math.max(0,Math.trunc(amount)),Math.max(0,Math.trunc(amount)),now(),chatId,userKey)
    return true
  }catch{
    try{
      db.prepare(`UPDATE economy_accounts SET wallet=wallet+?,updated_at=? WHERE chat_id=? AND user_key=?`)
        .run(Math.max(0,Math.trunc(amount)),now(),chatId,userKey)
      return true
    }catch{return false}
  }
}

function getRpg(chatId,userKey,name=''){
  const t=now()
  db.prepare(`INSERT OR IGNORE INTO game_rpg(chat_id,user_key,display_name,updated_at) VALUES(?,?,?,?)`)
    .run(chatId,userKey,String(name||'').slice(0,100),t)
  if(name)db.prepare(`UPDATE game_rpg SET display_name=?,updated_at=? WHERE chat_id=? AND user_key=?`)
    .run(String(name).slice(0,100),t,chatId,userKey)
  return db.prepare('SELECT * FROM game_rpg WHERE chat_id=? AND user_key=?').get(chatId,userKey)
}

function updateRpg(chatId,userKey,changes={}){
  const allowed=['class','level','xp','hp','max_hp','atk','def','gold','wins','losses']
  const parts=[],vals=[]
  for(const k of allowed){
    if(changes[k]!==undefined){parts.push(`${k}=?`);vals.push(changes[k])}
  }
  if(!parts.length)return getRpg(chatId,userKey)
  parts.push('updated_at=?');vals.push(now(),chatId,userKey)
  db.prepare(`UPDATE game_rpg SET ${parts.join(',')} WHERE chat_id=? AND user_key=?`).run(...vals)
  return getRpg(chatId,userKey)
}

module.exports={
  db,now,randomInt,pick,code,normalizeIdentity,getSession,getSessionByCode,setSession,deleteSession,
  touchStat,ranking,setCooldown,cooldownLeft,mentionFromInfo,findMember,memberKey,displayMember,formatSeconds,
  economyKey,economyAccount,economyBalance,economyMove,economyReward,getRpg,updateRpg
}
