import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import WebSocket from 'ws'
import { connect } from './gateway.mjs'

const origin = 'https://localhost:18443'
let cookie = ''
async function request(path, options = {}) {
  const res = await fetch(origin+'/api/v1/'+path, {
    ...options, signal:AbortSignal.timeout(5000),
    headers:{cookie,origin,...options.headers}
  })
  assert.equal(res.status,200,path+' '+res.status)
  for(const c of res.headers.getSetCookie()) if(c.startsWith('JSESSIONID=')) cookie=c.split(';')[0]
  return res.json()
}
const csrf = await request('auth/csrf')
await request('auth/login',{method:'POST',headers:{[csrf.headerName]:csrf.token,'Content-Type':'application/json'},
  body:JSON.stringify({username:process.env.ADMIN_USERNAME,password:process.env.ADMIN_PASSWORD})})
const denied = new WebSocket('wss://localhost:18443/api/v1/realtime/parking',{origin:'https://other.invalid',headers:{cookie},handshakeTimeout:5000})
const [failure] = await once(denied,'error')
assert.match(failure.message,/403/)
const ws = new WebSocket('wss://localhost:18443/api/v1/realtime/parking',{origin,headers:{cookie}})
const timeout = setTimeout(()=>{throw Error('E2E timeout')},45000)
let d
try {
  await once(ws,'open')
  console.log('HTTPS login + WSS connected')
  d = connect('ESP32-01')
  await once(d,'connect')
  await d.subscribeAsync('parking/v1/ESP32-01/ack')
  const bootId=crypto.randomUUID()
  async function report(seq) {
    const ack=once(d,'message')
    await d.publishAsync('parking/v1/ESP32-01/heartbeat',JSON.stringify({
      bootId,seq,uptimeMs:seq*10000,sentAt:Date.now(),firmwareVersion:'sim-e2e',
      slots:['FREE','FREE','OCCUPIED'].map((state,i)=>({slotId:'S'+(i+1),state}))
    }),{qos:0})
    const [,data]=await ack
    assert.deepEqual(JSON.parse(data),{bootId,seq,accepted:true,suggestedSlot:'S1'})
    const snapshot=await request('parking/occupancy')
    assert.equal(snapshot.stale,false)
    assert.equal(snapshot.freeCount,2)
    assert.equal((await request('devices/summary')).status,'ONLINE')
    return snapshot
  }
  let changed=false
  ws.on('message', raw=>{const e=JSON.parse(raw);if(e.eventType==='parking.slot.updated') changed=true})
  await report(1)
  await delay(16500)
  const stale=await request('parking/occupancy')
  assert(stale.stale && stale.unknownCount===3 && stale.freeCount===0 && !stale.suggestedSlot)
  assert.equal((await request('devices/summary')).status,'OFFLINE')
  const fresh=await report(2)
  assert(changed)
  assert.equal(fresh.suggestedSlot,'S1')
  console.log('Day 35 WebSocket event, stale, offline and recovery passed',fresh.suggestedSlot)
} finally {
  clearTimeout(timeout)
  ws.terminate()
  if(d) await d.endAsync(true)
}
