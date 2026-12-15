import mqtt from 'mqtt'
import { readFileSync } from 'node:fs'

const root = 'parking/v1/ESP32-01/'
export function valid(h, now = Date.now()) {
  return h && typeof h.bootId === 'string' &&
    /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(h.bootId) &&
    [h.seq,h.uptimeMs,h.sentAt].every(n => Number.isSafeInteger(n) && n >= 0) &&
    Math.abs(now - h.sentAt) <= 5000 &&
    typeof h.firmwareVersion === 'string' && h.firmwareVersion.length <= 100 &&
    Array.isArray(h.slots) && h.slots.length === 3 &&
    h.slots.every((s,i) => s?.slotId === 'S'+(i+1) && ['FREE','UNKNOWN','OCCUPIED'].includes(s.state))
}

export function connect(user) {
  return mqtt.connect(process.env.BROKER_URL || 'mqtts://localhost:18883', {
    username:user, password: user === 'gateway' ? process.env.GATEWAY_PASSWORD : process.env.MQTT_PASSWORD,
    ca:readFileSync(process.env.CA_FILE || '.runtime/iot/server.crt'),
    clean:true, reconnectPeriod:4000, connectTimeout:3000, queueQoSZero:false,
    protocolVersion:5, resubscribe:false
  })
}

export function start() {
  const client = connect('gateway')
  let busy = false, nextAllowed = 0
  client.on('error', () => console.error('broker unavailable'))
  client.on('connect', () => client.subscribe(root+'heartbeat',{qos:1}))
  client.on('message', async (topic, payload, packet) => {
    if (busy || packet.retain || topic !== root+'heartbeat' || payload.length > 1024) return
    let h
    try { h = JSON.parse(payload) } catch { return }
    if (!valid(h) || performance.now() < nextAllowed) return
    nextAllowed = performance.now() + 250
    busy = true
    const {bootId, seq, uptimeMs, firmwareVersion, slots} = h
    let accepted = false, suggestedSlot = null
    try {
      const res = await fetch(process.env.API_URL+'/api/v1/device/heartbeats',{
        method:'POST', redirect:'error', signal:AbortSignal.timeout(1800),
        headers:{'Content-Type':'application/json','X-Device-Id':'ESP32-01','X-Device-Key':process.env.DEVICE_KEY},
        body:JSON.stringify({bootId,seq,uptimeMs,firmwareVersion,slots})
      })
      const result = res.ok ? await res.json() : null
      accepted = result?.accepted === true
      if (accepted && /^S[123]$/.test(result.suggestedSlot)) suggestedSlot = result.suggestedSlot
    } catch { console.error('heartbeat unconfirmed') }
    finally { busy = false }
    if (client.connected) client.publish(root+'ack', JSON.stringify({bootId,seq,accepted,...(suggestedSlot ? {suggestedSlot} : {})}),{qos:0})
  })
  return client
}
