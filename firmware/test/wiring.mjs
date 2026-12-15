import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {connections} = JSON.parse(readFileSync('firmware/wokwi/diagram.json','utf8'))
const source = readFileSync('firmware/SPS_24_Doi_Cong/SPS_24_Doi_Cong.ino','utf8')
for(const [end,pin] of Object.entries({
  'rfidIn:3.3V':'3V3','rfidOut:3.3V':'3V3',
  'slot1:TRIG':27,'slot2:TRIG':26,'slot3:TRIG':25,'echo1high:2':'VP','echo2high:2':'VN','echo3high:2':13,
  'lcd:SDA':21,'lcd:SCL':22,'rfidIn:SDA':5,'rfidIn:RST':16,'rfidOut:SDA':17,'rfidOut:RST':33,
  'servoIn:PWM':4,'servoOut:PWM':32,'irIn:OUT':34,'irOut:OUT':35,'buzzerIn:2':15,'buzzerOut:2':14
})) assert(connections.some(([a,b])=>a===end && b==='esp:'+pin),end)
for(const pattern of ['5, 16, 4, 34, 15','17, 33, 32, 35, 14','27, 26, 25','36, 39, 13','Wire.begin(21, 22)'])
  assert(source.includes(pattern),pattern)
console.log('Day 29 GPIO comparison passed')
