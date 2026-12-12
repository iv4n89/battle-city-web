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
