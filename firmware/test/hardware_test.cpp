// Run the sketch's real gate, reader and sonar logic against deterministic I/O.
#include <cassert>
#include <cmath>
#include <cstdint>
#include <cstdio>
using byte = unsigned char;
static uint32_t tick, duration;
static int ir = 1, angle = -1, reads, absent;
uint32_t millis(){return tick;}
void pinMode(int,int){}
void digitalWrite(int,int){}
void delayMicroseconds(int){}
int digitalRead(int){return ir;}
unsigned long pulseIn(int,int,int){return duration;}
void recordCard(const char*,byte*,byte){++reads;}
void cardAbsent(const char*,bool){++absent;}
struct { template<class... T> void printf(T...){} } Serial;
struct Servo {
 void setPeriodHertz(int){}
 void attach(int,int,int){}
 void write(int n){angle=n;}
 bool attached(){return true;}
};
struct MFRC522 {
 enum {STATUS_OK,STATUS_TIMEOUT};
 MFRC522(int,int){}
 struct {byte size=4; byte uidByte[10]{};} uid;
 void PCD_Init(){}
 void PCD_DumpVersionToSerial(){}
 int PICC_WakeupA(byte*,byte*){return tick ? STATUS_TIMEOUT : STATUS_OK;}
 bool PICC_ReadCardSerial(){return true;}
 void PICC_HaltA(){}
 void PCD_StopCrypto1(){}
};
constexpr int INPUT=0, OUTPUT=1, HIGH=1, LOW=0, MIN_OPEN_MS=3000, CLEAR_MS=1500,
 CLOSING_MS=1000, BEEP_MS=200, IR_DEBOUNCE_MS=50, UNKNOWN=-1, FREE=0, OCCUPIED=1,
 STABLE_READINGS=3, CAR_MIN_CM=2, CAR_MAX_CM=15, ECHO_TIMEOUT_US=30000;
int candidates[3]={-1,-1,-1}, streaks[3]{}, TRIG_PINS[3]{}, ECHO_PINS[3]{};
struct {int slots[3]={-1,-1,-1}; float distanceCm[3]; uint32_t updatedAtMs;} hardware;
#include "../SPS_24_Doi_Cong/include/gate_reader.hpp"
#include "../SPS_24_Doi_Cong/include/sonar.hpp"
#include "../SPS_24_Doi_Cong/include/passage_tracker.hpp"

int main(){
 Gate g("IN",5,16,4,34,15,0,0,0,90);
 g.begin(); g.scan();
 assert(reads==1 && angle==0);
 tick=1; g.scan(); assert(absent==1);
 g.authorize(3000);
 assert(angle==90);
 ir=0; tick=100; g.update(); tick=151; g.update();
 tick=4000; g.update(); assert(g.state()==1);
 ir=1; tick=4050; g.update(); tick=4110; g.update();
 tick=5610; g.update(); assert(g.state()==2 && angle==0);
 ir=0; tick=5620; g.update(); tick=5680; g.update();
 assert(g.state()==1 && angle==90);
 ir=1; tick=5700; g.update(); tick=5760; g.update();
 tick=8700; g.update(); tick=9700; g.update(); assert(g.state()==0);
 duration=58*30; sampleSlot(0); sampleSlot(0);
 assert(hardware.slots[0]==UNKNOWN);
 sampleSlot(0); assert(hardware.slots[0]==FREE);
 duration=58*10; for(int i=0;i<3;++i) sampleSlot(0);
 assert(hardware.slots[0]==OCCUPIED);
 duration=0; sampleSlot(0); assert(hardware.slots[0]==UNKNOWN);
 assert(classifyDistance(NAN)==UNKNOWN && classifyDistance(401)==UNKNOWN);

 parking::PassageTracker tracker;
 assert(!tracker.arm("01960000-0000-4000-8000-000000000001", 1000));
 tracker.setDirectionalEnabled(true);
 // 1. Forward passage: Armed -> SawA -> SawAB -> Clear (300ms)
 assert(tracker.arm("01960000-0000-4000-8000-000000000001", 1000));
 assert(tracker.hasIntent());
 assert(tracker.update(true, false, 1100) == parking::PassageResult::None);
 assert(tracker.state() == parking::PassageState::SawA);
 assert(tracker.update(true, true, 1200) == parking::PassageResult::None);
 assert(tracker.state() == parking::PassageState::SawAB);
 assert(tracker.update(false, false, 1300) == parking::PassageResult::None);
 assert(tracker.update(false, false, 1650) == parking::PassageResult::ForwardConfirmed);
 assert(!tracker.active());

 // 2. Backed-out / aborted: Armed -> SawA -> Clear (no B)
 assert(tracker.arm("01960000-0000-4000-8000-000000000002", 2000));
 assert(tracker.update(true, false, 2100) == parking::PassageResult::None);
 assert(tracker.update(false, false, 2200) == parking::PassageResult::None);
 assert(tracker.update(false, false, 2550) == parking::PassageResult::Aborted);
 assert(!tracker.hasIntent());

 // 3. Wrong-way: B arrives before A while armed
 assert(tracker.arm("01960000-0000-4000-8000-000000000003", 3000));
 assert(tracker.update(false, true, 3100) == parking::PassageResult::WrongWay);
 assert(!tracker.hasIntent());
 assert(tracker.update(false, false, 3200) == parking::PassageResult::None);
 assert(tracker.state() == parking::PassageState::Idle);

 // 4. Timeout after 30s
 assert(tracker.arm("01960000-0000-4000-8000-000000000004", 4000, 30000));
 assert(tracker.update(false, false, 34000) == parking::PassageResult::TimedOut);
 assert(!tracker.active());

 puts("RFID, IR debounce, obstruction reopen, sonar and directional passage passed");
}
