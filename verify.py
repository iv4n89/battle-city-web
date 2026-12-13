"""Optional development check. Requires py65 1.2.0 and the local extraction."""
import json
import sys
from pathlib import Path
from py65.devices.mpu6502 import MPU

data = json.loads(Path("public/local.json").read_text())
cpu = MPU()
ram = cpu.memory
ram[0xc000:] = Path(sys.argv[1]).read_bytes()[16:16400]

def run(start, stop):
    cpu.pc = start
    for _ in range(256):
        if cpu.pc == stop:
            return
        cpu.step()
    raise RuntimeError(hex(cpu.pc))

for level, wave in enumerate(data["waves"], 1):
    ram[0x85], ram[0x8f], ram[0x6a] = level, 0, 0
    run(0xc39c, 0xc3b4)
    assert ram[0x84] == 190 - 4*level
    run(0xe42b, 0xe450)
    for position, code in enumerate(wave, 1):
        cpu.x = 2
        ram[0x7f] = 21 - position
        run(0xe363, 0xe3ad)
        assert ram[0x92] == 16 + 16 * data["rules"]["columns"][(position-1)%3]
        assert ram[0x9a] == 24
        run(0xe3b8, 0xe408)
        carrier = position in data["rules"]["carriers"]
        assert ram[0xaa] == code + (4 if carrier else 3 if code == 224 else 0)
    assert not any(ram[0x8b:0x8f])
print("35 oleadas y 700 apariciones verificadas contra las rutinas 6502")

# Compare individual decisions under the same random input. The original RNG
# samples live RAM, so this is not a replay of an entire match.
import subprocess
cases = []
def decision(start, endings, byte):
    cpu.pc = start
    cpu.sp = 0xff
    for _ in range(160):
        if cpu.pc in endings:
            return ram[0xa2]
        if cpu.pc == 0xd44d:
            cpu.a = byte
            cpu.pc = cpu.stPopWord() + 1
        else:
            cpu.step()
    raise RuntimeError(hex(cpu.pc))

ram[0xa0] = 0xa0
ram[0xa1] = 0
cpu.x = 2
for level in range(1,36):
    ram[0x84] = 190-4*level
    for clock in range(256):
        ram[0x0a] = clock
        ram[0xa2] = 0xa0 | (clock&3)
        result = decision(0xde72, [0xe42a,0xde8d], clock)
        cases.append(['target',level,clock,clock&3,clock,result])
for dz in [-1,0,1]:
    for dx in [-1,0,1]:
        for bit in [0,1]:
            ram[0x92],ram[0x9a] = 120,120
            ram[0x71],ram[0x72] = 120+dx*16,120+dz*16
            cases.append(['aim',dx,dz,bit,decision(0xdd9c,[0xdda1],bit)])
for direction in range(4):
    for aligned in [False,True]:
        for byte in range(4):
            ram[0xa2] = 0xa0|direction
            ram[0x92],ram[0x9a] = (120 if aligned else 121),120
            ram[0x5a] = 2
            cases.append(['blocked',direction,aligned,byte,decision(0xdd11,[0xdd2f,0xdd47],byte)])
subprocess.run(['node','--experimental-strip-types','verify-ai.mjs'],input=json.dumps(cases),text=True,check=True)

# Compare the synthesized score data with the NES driver's internal channel
# buffer on each tick, before hardware mixing and envelope processing.
frames=0
for track_id,track in enumerate(data['tracks']):
    ram[:0x800]=[0]*0x800
    ram[0x300+track_id]=1
    pos=0x31c+8*track_id
    for duration,control,sweep,low,high in track['notes']:
        for tick in range(duration):
            cpu.pc=0xea7e
            cpu.sp=0xff
            for _ in range(4096):
                if cpu.pc==0xeb41:
                    break
                cpu.step()
            else:
                raise RuntimeError(hex(cpu.pc))
            assert ram[pos:pos+5]==[track['channel']+(4 if tick else 0),control,sweep,low,high], (track_id,tick,ram[pos:pos+5])
            assert ram[pos+7]==duration-tick
            frames+=1
print(f'{frames} ticks de audio verificados en {len(data["tracks"])} secuencias')

# $D85E only needs the buffered CHR reads at $2007, with increment 1.
class PatternMemory(list):
    address=0
    latch=0
    def __setitem__(self,key,value):
        if key==0x2006:
            self.address=((self.address<<8)|value)&0xffff
        super().__setitem__(key,value)
    def __getitem__(self,key):
        if key==0x2007:
            result=self.latch
            self.latch=chr_rom[self.address]
            self.address+=1
            return result
        return super().__getitem__(key)

chr_rom=Path(sys.argv[1]).read_bytes()[0x4010:]
cpu=MPU(memory=PatternMemory(ram))
for name,lines in [('title',[(26,46,0xd299),(60,86,0xd2a0)]),
                   ('over',[(60,70,0xd343),(60,120,0xd348)])]:
    cpu.memory[0x400:0x800]=[0]*1024
    cpu.memory[0x60]=0
    for x,y,address in lines:
        cpu.memory[0x56:0x58]=[x,y]
        cpu.memory[0x13:0x15]=[address&255,address>>8]
        cpu.pc=0xd8d2
        for _ in range(60000):
            if cpu.pc==0xd8f5:
                break
            cpu.step()
        else:
            raise RuntimeError(hex(cpu.pc))
    assert cpu.memory[0x400:0x7c0]==data['presentation'][name]
print("Portada y Game Over verificados contra $D8D2")

# Compare against the native simulation without running a console in the browser.
cpu = MPU()
ram = cpu.memory
ram[0xc000:] = Path(sys.argv[1]).read_bytes()[16:16400]
ram[0xe3ad]=0x60  # Skip the tile clear after the spawn state and coordinates are written.
hits, paths, recovery = [], [], []
for dx in range(-11,12):
    for dz in range(-11,12):
        ram[0x90] = ram[0x98] = 100
        ram[0xbf],ram[0xc9],ram[0xd3],ram[0xa0] = 100+dx,100+dz,0x40,0xa0
        run(0xe70c,0xe77e)
        hits.append([dx,dz,ram[0xa0]==0x73])
for kind in range(0,256,32):
    for direction in range(4):
        cpu.x=0
        ram[0x90]=ram[0x98]=120
        ram[0xcc],ram[0xa0],ram[0xa8]=0,0xa0+direction,kind
        run(0xe08c,0xe0d2 if kind in (32,64,192) else 0xe0d7)
        for t in range(13):
            paths.append([kind,direction,t,ram[0xb8],ram[0xc2]])
            run(0xe051,0xe062)
for phase in range(64):
    ram[0xa0],ram[0x51],ram[0x89]=0x73,3,0
    trace=[]
    for frame in range(phase+1,phase+270):
        cpu.x=ram[0x5a]=0
        ram[0xb]=frame&255
        if not 128<=ram[0xa0]<224:
            run(0xdc05,0xdc38)
        if ram[0x89]:
            run(0xe282,0xe28e)
        state=ram[0xa0]
        trace.append([state>=224,128<=state<224,ram[0x89]>0])
    recovery.append(trace)
subprocess.run(['node','--experimental-strip-types','verify-motion.mjs'],
               input=json.dumps([hits,paths,recovery]),text=True,check=True)

# Campaign across both laps. Stop $F000 before it writes the map to the PPU.
campaign_cases=[]
ram[0x46]=0
for stage in range(1,71):
    ram[0x85]=cpu.a=stage
    run(0xf000,0xf010)
    map_index=cpu.a-1
    run(0xc391,0xc3b4)
    difficulty=(190-ram[0x84])//4
    run(0xe42b,0xe450)
    ram[0x8f]=0
    wave=[]
    for _ in range(20):
        cpu.x=2
        ram[0xaa]=0
        run(0xe3b8,0xe408)
        wave.append(ram[0xaa]&0xf0)
    run(0xc259,0xc273)
    campaign_cases.append([map_index,difficulty,ram[0x85],wave])

ram[0x68],ram[0x51],ram[0x66]=128,3,0
ram[0x15:0x1c]=[0]*7
awards=[]
for score in [19500,19900,20000,20500,40000,99900,100000]:
    ram[0x15:0x1c]=[int(c) for c in f'{score:07d}']
    run(0xd138,0xd169)
    awards.append([score,ram[0x51]])

deaths=[]
for code in range(128,256,32):
    for slot in range(2,6):
        ram[0xa0+slot],ram[0xa8+slot]=0x73,code
        trace=[]
        for frame in range(1,49):
            ram[0x0b],ram[0x5a],cpu.x=frame,slot,slot
            run(0xdc05,0xdc38)
            state=ram[0xa0+slot]
            if state>>4==1:
                run(0xdf01,0xdf14)
                trace.append(ram[0x53])
            else:
                trace.append(bool(state))
        deaths.append([code,slot,trace])
# Compare two active slots on an empty field, including off-grid contacts.
contacts=[]
ram[:0x800]=[0]*0x800
for direction in range(4):
    for offset in range(8):
        for along in [8,12,15,16,17,20,23,24]:
            for across in [-16,-9,-8,-1,0,7,8,15,16]:
                ram[0x400:0x800]=[0]*1024
                ram[0xa0],ram[0xa2]=0xa0+direction,0xa0
                x,z=120+offset*(direction%2),120+offset*(1-direction%2)
                dx,dz=[0,-1,0,1][direction],[ -1,0,1,0][direction]
                bx,bz=x+dx*along+dz*across,z+dz*along+dx*across
                ram[0x90],ram[0x98],ram[0x92],ram[0x9a]=x,z,bx,bz
                run(0xe181,0xe1f2)
                cpu.x=ram[0x5a]=0
                run(0xdc97,0xdd2f)
                contacts.append([x,z,bx,bz,dx,dz,ram[0x90],ram[0x98]])
subprocess.run(['node','--experimental-strip-types','verify-contact.mjs'],
               input=json.dumps(contacts),text=True,check=True)

# $E972 consumes its caller's return address before dispatching the pickup.
# Supply two return addresses and let the actual effect return to $8000.
pickups=[]
for kind in range(6):
    for power in range(4):
        for phase in range(64):
            ram[:0x800]=[0]*0x800
            ram[0x0b],ram[0x51],ram[0x68]=phase,3,128
            ram[0x86],ram[0x87],ram[0x88]=96,96,kind
            ram[0x90],ram[0x98],ram[0xa0]=96,96,0xa0
            ram[0xa2],ram[0xa3]=0xa2,0xf2
            ram[0x101]=ram[0xa8]=power*32
            cpu.sp=255
            cpu.stPushWord(0x7fff)
            cpu.stPushWord(0x7fff)
            cpu.pc=0xe972
            for _ in range(4096):
                if cpu.pc==0x8000:
                    break
                cpu.step()
            else:
                raise RuntimeError(hex(cpu.pc))
            def remaining(address):
                return max(0,ram[address]*64-phase)
            pickups.append([kind,power,phase,ram[0x51],ram[0x101]>>5,
                            remaining(0x89),remaining(0x100),remaining(0x45),
                            ram[0xa2]>=128,ram[0xa3]>=128,ram[0x62],
                            int(''.join(map(str,ram[0x15:0x1c])))])
subprocess.run(['node','--experimental-strip-types','verify-pickups.mjs'],
               input=json.dumps(pickups),text=True,check=True)

# $E604 samples the two tiles on opposite sides of a shot. Exercise every
# brick mask, steel, water and empty space, at both depths in each direction.
terrain=[]
ram[:0x800]=[0]*0x800
for direction in range(4):
    for depth in (0,4):
        x,z=(120+depth,120) if direction%2 else (120,120+depth)
        key=0x400+(z//8)*32+x//8
        adjacent=key-(32 if direction%2 else 1)
        for power in (0,3):
            for left in [*range(17),18]:
                for right in [*range(17),18]:
                    ram[adjacent],ram[key]=left,right
                    ram[0xb8],ram[0xc2],ram[0xcc],ram[0xd6]=x,z,0x40+direction,power
                    ram[0x0b],ram[0x0c]=1,0
                    ram[0x30c]=ram[0x30d]=0
                    cpu.pc=0xe604
                    for _ in range(1500):
                        if cpu.pc==0xe692:
                            break
                        cpu.step()
                    else:
                        raise RuntimeError(hex(cpu.pc))
                    terrain.append([direction,depth,power,left,right,ram[adjacent],ram[key],
                                    ram[0xcc]==0x33,bool(ram[0x30c]),bool(ram[0x30d])])
subprocess.run(['node','--experimental-strip-types','verify-terrain.mjs'],
               input=json.dumps(terrain),text=True,check=True)

# Four fast enemies converge on the same player. Vary gap, side offset
# and random choices. $E181 freezes occupancy for the entire movement pass.
crossings=[]
for gap in range(14,22):
    for offset in range(-8,9):
        for seed in range(4):
            ram[:0x800]=[0]*0x800
            ram[0x0b],ram[0x0f],ram[0x84]=1,seed,186
            ram[0x90],ram[0x98],ram[0xa0]=120,120,0xa0
            before=[]
            for slot,(dx,dz) in enumerate([(0,-1),(-1,0),(0,1),(1,0)],2):
                x,z=120-dx*gap+dz*offset,120-dz*gap-dx*offset
                ram[0x90+slot],ram[0x98+slot]=x,z
                ram[0xa0+slot],ram[0xa8+slot]=0xa0+slot-2,0xa0
                before.append([slot,x,z,slot-2])
            draws=[]
            for pc in (0xe181,0xdbf1):
                cpu.pc=pc
                cpu.sp=255
                cpu.stPushWord(0x7fff)
                for _ in range(5000):
                    if cpu.pc==0x8000:
                        break
                    if cpu.pc==0xd466:
                        draws.append(cpu.a)
                    cpu.step()
                else:
                    raise RuntimeError(hex(cpu.pc))
            after=[[ram[a+slot] for a in (0x90,0x98,0xa0,0xb0)] for slot in range(2,6)]
            crossings.append([before,draws,after])

# In the one-pixel overlap of two hit boxes, check which slot takes damage.
overlaps=[]
for first in range(2,6):
    for second in range(2,6):
        if first==second:
            continue
        for x in range(117,124):
            ram[:0x800]=[0]*0x800
            ram[0xb8],ram[0xc2],ram[0xcc]=x,120,0x40
            for slot,col in [(first,112),(second,128)]:
                ram[0x90+slot],ram[0x98+slot]=col,120
                ram[0xa0+slot],ram[0xa8+slot]=0xa2,0xe3
            cpu.pc=0xe77e
            for _ in range(2000):
                if cpu.pc==0xe83f:
                    break
                cpu.step()
            else:
                raise RuntimeError(hex(cpu.pc))
            overlaps.append([first,second,x,ram[0xa8+first]-0xdf,ram[0xa8+second]-0xdf])
subprocess.run(['node','--experimental-strip-types','verify-crossings.mjs'],
               input=json.dumps([crossings,overlaps]),text=True,check=True)

# $CCD4, single-player results. Skip video setup, retain the waits, sound
# requests and buffered nametable writes. Compare their frame numbers.
results=[]
for kills in ([0,0,0,0],[2,0,1,3],[18,2,0,0],[0,0,0,20],[5,5,5,5]):
    cpu=MPU()
    ram=cpu.memory
    ram[0xc000:]=Path(sys.argv[1]).read_bytes()[16:16400]
    for addr in (0xd8f6,0xd470,0xd47e,0xd7b4,0xd467):
        ram[addr]=0x60
    ram[0x73:0x77]=kills
    ram[0x85]=1
    for addr in range(0x1c,0x45,8):
        ram[addr]=255
    cpu.pc=0xccd4
    cpu.stPushWord(0x7fff)
    frame=0
    sounds=[]
    writes=[]
    for _ in range(500000):
        if cpu.pc==0x8000:
            break
        if cpu.pc==0xd8f6:
            frame+=1
            buffer=ram[384:384+ram[12]]
            while buffer:
                end=buffer.index(255,2)
                y,x=divmod(buffer[1]+256*(buffer[0]-0x28),32)
                if y in (12,15,18,21,23) and x+end-2==14:
                    writes.append([frame,y,int(bytes(buffer[2:end]))])
                buffer=buffer[end+1:]
            ram[12]=ram[13]=0
        if cpu.pc==0xcd2a:
            sounds.append(frame)
        cpu.step()
    else:
        raise RuntimeError(hex(cpu.pc))
    results.append([kills,sounds,writes,frame])
subprocess.run(['node','--experimental-strip-types','verify-tally.mjs'],
               input=json.dumps(results),text=True,check=True)


# $C223 runs the post-clear clock even when the last enemy is gone.
# Isolate four cases with neutral input, an open approach to the base
# and one existing upgrade. Record the state at the entrance to $C253.
endings=[]
for mode in ['clean','player','base','star']:
    cpu=MPU()
    ram=cpu.memory
    ram[0xc000:]=Path(sys.argv[1]).read_bytes()[16:16400]
    ram[0xd8f6]=0x60
    ram[0x51],ram[0x68],ram[0x6c],ram[0x85]=3,128,5,35
    ram[0x90],ram[0x98],ram[0xa0]=88,216,160
    ram[0xa8]=ram[0x101]=32
    ram[0x1c]=0xff
    ram[0x74e:0x750]=[0xc8,0xc9]
    ram[0x76e:0x770]=[0xca,0xcb]
    if mode=='star':
        ram[0x86:0x89]=[88,216,3]
    if mode in ('player','base'):
        ram[0xba],ram[0xc4],ram[0xce]=88 if mode=='player' else 120,184,0x42
    ticks=0
    cpu.pc=0xc223
    for _ in range(600000):
        if cpu.pc==0xc253:
            break
        if cpu.pc==0xd8f6:
            ticks+=1
            ram[10],ram[11],ram[12]=ticks>>6,ticks&255,0
        cpu.step()
    else:
        raise RuntimeError(hex(cpu.pc))
    score=int(''.join(map(str,ram[0x15:0x1c])))
    endings.append([mode,ticks,ram[0x51],ram[0x68]==128,ram[0x101]>>5,score])
subprocess.run(['node','--experimental-strip-types','verify-campaign.mjs'],
               input=json.dumps([campaign_cases,awards,deaths,endings]),text=True,check=True)

# $C7C8–$C8C0 write the sidebar to the PPU queue. Capture $C8F9
# and $C972 separately with an empty OAM buffer on each tick.
cpu=MPU()
ram=cpu.memory
ram[0xc000:]=Path(sys.argv[1]).read_bytes()[16:16400]
ram[0xd8f6]=0x60
ram[5]=28
def hud_call(address,a=0):
    ram[12:15]=[0,0,4]
    cpu.a=a
    cpu.pc=address
    cpu.stPushWord(0x7fff)
    for _ in range(10000):
        cpu.step()
        if cpu.pc==0x8000:
            return ram[384:384+ram[12]]
    raise RuntimeError(hex(cpu.pc))

def sidebar_writes(cells,addr,a=0):
    buf=hud_call(addr,a)
    while buf:
        end=buf.index(255,2)
        y,x=divmod(buf[0]*256+buf[1]-0x2000,32)
        assert 29<=x and x+end-2<=31
        start=2*y+x-29
        cells[start:start+end-2]=buf[2:end]
        buf=buf[end+1:]

states=[]
for stage in range(1,71):
    for lives in [1,3,11]:
        ram[0x85],ram[0x51]=stage,lives
        cells=[17]*60
        for routine in (0xc8c0,0xc830,0xc859,0xc7c8):
            sidebar_writes(cells,routine)
        states.append([20,lives,stage,cells.copy()])
        if stage==1 and lives==3:
            for remaining in reversed(range(20)):
                sidebar_writes(cells,0xc8b1,remaining)
                states.append([remaining,lives,stage,cells.copy()])
ram[0x105:0x109]=[112,240,0,17]
ram[0x6d]=1
frames=[]
for frame in range(1,257):
    ram[11]=frame&255
    for name,routine in [('pause',0xc8f9),('ending',0xc972)]:
        hud_call(routine)
        frames.append([name,frame,ram[512:512+ram[13]]])
subprocess.run(['node','--experimental-strip-types','verify-hud.mjs'],
               input=json.dumps([states,frames]),text=True,check=True)

# $D97D checks the final score. $C44B and $D951 build the record screen.
records=[]
for score in [19900,20000,20100,98760,100000,1234567]:
    cpu=MPU(memory=PatternMemory([0]*65536))
    ram=cpu.memory
    ram[0xc000:]=Path(sys.argv[1]).read_bytes()[16:16400]
    ram[0x15:0x1d]=list(map(int,f'{score:07d}'))+[255]
    ram[0x3d:0x45]=[0,0,2,0,0,0,0,255]
    hud_call(0xd97d)
    assert bool(cpu.y)==(score>20000)
    if cpu.y:
        cpu.pc=0xc45b
        for _ in range(120000):
            if cpu.pc==0xc471:
                break
            cpu.step()
        else:
            raise RuntimeError(hex(cpu.pc))
        records.append([score,ram[0x400:0x7c0]])
subprocess.run(['node','--experimental-strip-types','verify-record.mjs'],
               input=json.dumps(records),text=True,check=True)
print('6 comparaciones de récord y 4 pantallas verificadas')
# Read the background directly from the nametable and attribute bytes.
rom=Path(sys.argv[1]).read_bytes()
maps=[]
for stage in range(1,36):
    cpu=MPU()
    ram=cpu.memory
    ram[0xc000:]=rom[16:16400]
    ram[0xd8f6]=0x60
    ram[0x51],ram[0x6c],ram[0x85]=3,5,stage
    for addr in [0xc9b0,0xf000,0xcaf5,0xc331,0xc2e6]:
        cpu.pc=addr
        cpu.a=stage
        cpu.stPushWord(0x7fff)
        for _ in range(100000):
            if cpu.pc==0x8000:
                break
            if cpu.pc==0xd8f6:
                ram[12]=0
            cpu.step()
        else:
            raise RuntimeError(hex(cpu.pc))
    maps.append(ram[1024:2048])
subprocess.run(['node','--experimental-strip-types','verify-picture.mjs',sys.argv[1]],
               input=json.dumps(maps),text=True,check=True)

# Compare channel writes after arbitration, including idle and held channels.
mixes=[]
for events,duration in [
    ({0:[1,2,3],12:[15,12,10],30:[0],75:[0],120:[4,5,6],240:[7,8,11]},360),
    ({0:[17],10:[13],12:[14],23:[9],30:[6],75:[7,8],115:[4,5]},195),
    ({0:[18],15:[15,16],20:[12,13,14],40:[6,10],50:[0],70:[0]},130),
    ({0:[21,22,23],129:[6,9,10],240:[19,20],320:[24,25,26]},510),
    ({0:[18],18:[17],44:[-17],54:[17],75:[-17],90:[0],100:[0]},145),
    ({0:[27],8:[27],20:[19,20],21:[19,20]},70)
]:
    cpu=MPU()
    ram=cpu.memory
    ram[0xc000:]=rom[16:16400]
    ticks=[]
    for frame in range(duration):
        requests=events.get(frame,[])
        if 0 in requests:
            ram[0x6d]^=1
        for track in requests:
            ram[0x300+abs(track)]=int(track>0 or (track==0 and ram[0x6d]))
        output=['hold']*4
        cpu.pc=0xea7e
        cpu.sp=255
        for _ in range(6000):
            if cpu.pc==0xeb41:
                break
            if cpu.pc==0xeadb and not cpu.x%4:
                track=ram[0xf4]
                start=0x31d+track*8
                output[cpu.x//4]=[track,*ram[start:start+4]]
            if cpu.pc==0xeb07:
                output[cpu.x//4]=None
            cpu.step()
        else:
            raise RuntimeError(hex(cpu.pc))
        ticks.append([requests,ram[0x6d],output])
    mixes.append(ticks)
subprocess.run(['node','--experimental-strip-types','verify-channels.mjs'],
               input=json.dumps(mixes),text=True,check=True)

# Compare the construction loop with synthetic controller input at $C0EA.
cpu=MPU()
ram=cpu.memory
ram[0xc000:]=rom[16:16400]
ram[0xd8f6]=0x60
ram[0x2002]=128
ram[5],ram[14]=28,4
def until_pc(address):
    for _ in range(100000):
        if cpu.pc==address:
            return
        cpu.step()
    raise RuntimeError(hex(cpu.pc))

cpu.pc=0xc0ae
until_pc(0xc0ea)
initial=[ram[0x442+y*32+x] for y in range(26) for x in range(26)]
buttons=[0,64,0,16,0,128,0,32,0]+[1,0]*16+[2,0]*16+[129]*89+[34]*93+[64]*91+[16]*92+[0,240,0,48,0,3]
ticks=[]
previous=0
for frame,pad_input in enumerate(buttons,1):
    ram[6],ram[8]=pad_input,pad_input&~previous
    previous=pad_input
    ram[11:15]=[frame&255,0,0,4]
    cpu.step()
    until_pc(0xc0ea)
    x,y=ram[144],ram[152]
    addr=0x400+(y//8-1)*32+x//8-1
    tile=[ram[addr+k] for k in (0,1,32,33)] if pad_input&3 else []
    ticks.append([pad_input,x,y,ram[0x5c],tile,ram[512:512+ram[13]]])
directions=[]
for d in range(4):
    cpu.x=0
    ram[0xcc],ram[0x90],ram[0x98],ram[0xa0]=0,120,120,128+d
    cpu.pc=0xe08c
    until_pc(0xe0d7)
    directions.append([(ram[0xb8]-120)//8,(ram[0xc2]-120)//8])
subprocess.run(['node','--experimental-strip-types','verify-editor.mjs',sys.argv[1]],
               input=json.dumps([initial,ticks,directions]),text=True,check=True)

# Co-op spawn, contact, friendly fire and the two independent score columns.
rom=Path(sys.argv[1]).read_bytes()[16:16400]
def duo_init():
    global cpu,ram
    cpu=MPU()
    ram=cpu.memory
    ram[0xc000:]=rom
    ram[0x83]=ram[0x85]=1
    ram[0x51:0x53]=[3,3]
    for addr in range(0x1c,0x45,8):
        ram[addr]=255
    for addr in (0xd8f6,0xd470,0xd47e,0xd7b4,0xd467):
        ram[addr]=0x60

def duo_run(addr):
    cpu.pc=addr
    cpu.stPushWord(0x7fff)
    for _ in range(50000):
        if cpu.pc==0x8000:
            return
        cpu.step()
    raise RuntimeError(hex(cpu.pc))

duo_init()
ram[0xca78]=0x60
duo_run(0xca58)
last_slot=ram[0x6c]
delays=[]
for level in range(1,36):
    ram[0x85]=level
    duo_run(0xc391)
    delays.append(ram[0x84])
duo_init()
duo_run(0xc331)
spawns=[[ram[0x90+i],ram[0x98+i]] for i in [0,1]]
contacts=[]
for target in [0,1]:
    for shield in [0,1]:
        for dx in range(-11,12):
            duo_init()
            ram[0x90+target]=ram[0x98+target]=120
            ram[0xa0+target]=160
            ram[0x89+target]=shield
            other=1-target
            ram[0xcc+other]=64
            ram[0xb8+other],ram[0xc2+other]=120+dx,120
            duo_run(0xe83f)
            contacts.append([target,shield,dx,ram[0x6f+target],ram[0xcc+other]])
tallies=[]
for first,second,alive,base_alive in [
    ([1,2,0,0],[1,1,0,0],3,128),([0,2,1,0],[2,1,1,1],3,128),
    ([1,0,0,0],[0,0,1,0],3,128),([2,0,0,0],[0,0,0,0],0,128),
    ([1,2,0,0],[1,1,0,0],3,0)]:
    duo_init()
    ram[0x68],ram[0x51]=base_alive,alive
    ram[0x73:0x7b]=first+second
    cpu.pc=0xccd4
    cpu.stPushWord(0x7fff)
    frame=0
    sounds=set()
    bonus=None
    for _ in range(500000):
        if cpu.pc==0x8000:
            break
        if cpu.pc==0xd8f6:
            frame+=1
            ram[12]=ram[13]=0
        if cpu.pc in [0xcd2a,0xcd48]:
            sounds.add(frame)
        if cpu.pc in [0xce7e,0xced9]:
            bonus=frame
        cpu.step()
    else:
        raise RuntimeError(hex(cpu.pc))
    scores=[int(''.join(map(str,ram[i:i+7]))) for i in (0x15,0x1d)]
    tallies.append([first,second,alive,base_alive,frame,sorted(sounds),bonus,scores])
subprocess.run(['node','--experimental-strip-types','verify-coop.mjs'],
               input=json.dumps([spawns,contacts,tallies,last_slot,delays]),text=True,check=True)
