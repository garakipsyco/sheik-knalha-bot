'use strict'
const Database=require('better-sqlite3')
const path=require('path')
const db=new Database(path.join(__dirname,'bot.sqlite'))
db.pragma('journal_mode = WAL'); db.pragma('synchronous = NORMAL')
db.exec(`
CREATE TABLE IF NOT EXISTS suggestions(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 chat_id TEXT NOT NULL DEFAULT '',
 group_name TEXT NOT NULL DEFAULT '',
 user_id TEXT NOT NULL,
 user_name TEXT NOT NULL DEFAULT '',
 text TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending',
 owner_note TEXT NOT NULL DEFAULT '',
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_suggestions_status ON suggestions(status,created_at DESC);
`)
const now=()=>Math.floor(Date.now()/1000)
const safe=(v,n=1500)=>String(v??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n)
function createSuggestion(d){
 const t=now()
 const r=db.prepare(`INSERT INTO suggestions(chat_id,group_name,user_id,user_name,text,status,created_at,updated_at)
 VALUES(?,?,?,?,?,'pending',?,?)`).run(safe(d.chatId,120),safe(d.groupName,200),safe(d.userId,150),safe(d.userName,120),safe(d.text),t,t)
 return getSuggestion(r.lastInsertRowid)
}
function getSuggestion(id){return db.prepare('SELECT * FROM suggestions WHERE id=?').get(Number(id))||null}
function listSuggestions(status='pending',limit=20){
 const n=Math.min(Math.max(Number(limit)||20,1),50)
 return status==='all'
 ? db.prepare('SELECT * FROM suggestions ORDER BY id DESC LIMIT ?').all(n)
 : db.prepare('SELECT * FROM suggestions WHERE status=? ORDER BY id DESC LIMIT ?').all(status,n)
}
function updateSuggestion(id,status,note=''){
 if(!['pending','approved','rejected','done'].includes(status))throw new Error('Status inválido')
 db.prepare('UPDATE suggestions SET status=?,owner_note=?,updated_at=? WHERE id=?').run(status,safe(note,500),now(),Number(id))
 return getSuggestion(id)
}
module.exports={db,createSuggestion,getSuggestion,listSuggestions,updateSuggestion}
