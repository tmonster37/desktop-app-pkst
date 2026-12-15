import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { connect, valid } from './gateway.mjs'

const h = {bootId: crypto.randomUUID(), seq:1, uptimeMs:100, sentAt:Date.now(),
  firmwareVersion:'simulation', slots:['FREE','OCCUPIED','UNKNOWN'].map((state,i)=>({slotId:'S'+(i+1),state}))}
assert(valid(h))
assert(!valid(h,h.sentAt+5001))
assert(!valid({...h,slots:[...h.slots].reverse()}))
assert(!valid({...h,seq:-1}))
const d = connect('ESP32-01')
const topic = 'parking/v1/ESP32-01/'
const deadline = setTimeout(()=>{throw Error('broker timeout')},25000)
try {
  await once(d,'connect')
  for (const path of ['parking/v1/ESP32-02/heartbeat',topic+'ack',topic+'command']) {
    await assert.rejects(d.publishAsync(path,'{}',{qos:1}),e=>e.code===135)
  }
  console.log('Day 27 TLS, schema and publish ACL passed')
  if(process.argv.includes('--integration')){
    await d.subscribeAsync(topic+'ack')
    async function send(seq,accepted){
      await delay(310)
      const ack = once(d,'message')
      await d.publishAsync(topic+'heartbeat',JSON.stringify({...h,seq,sentAt:Date.now()}),{qos:1})
      const [name,bytes] = await ack
      assert.equal(name,topic+'ack')
      assert.deepEqual(JSON.parse(bytes),{bootId:h.bootId,seq,accepted})
    }
    await send(1,true)
    await send(1,false)
    await send(2,true)
    const old = h.bootId
    h.bootId = crypto.randomUUID()
    await send(0,true)
    h.bootId = old
    await send(3,false)
    console.log('Day 33/35 heartbeat, duplicate, recovery, reboot and obsolete boot passed')
  }
} finally {clearTimeout(deadline);await d.endAsync(true)}
