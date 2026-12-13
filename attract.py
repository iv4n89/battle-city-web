"""Generate the native title animation from one controlled run of $C41D."""
import base64
import hashlib
import json
from pathlib import Path
import sys
from py65.devices.mpu6502 import MPU

rom=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(rom).hexdigest()=='166ec235b062aa337045832843e2916f96f12dcf08972ad747016dbe77db761c'
chr_rom=rom[0x4010:]

class Video(list):
    address=latch=0
    def __setitem__(self,key,value):
        if key==0x2006:
            self.address=((self.address<<8)|value)&65535
        if key==0x2007:
            if 0x2000<=self.address<0x2400:
                board[self.address-0x2000]=value
            self.address+=1
        super().__setitem__(key,value)
    def __getitem__(self,key):
        if key==0x2007:
            old=self.latch
            self.latch=chr_rom[self.address]
            self.address+=1
            return old
        return super().__getitem__(key)

board=bytearray(1024)
ram=Video([0]*65536)
ram[0xc000:]=rom[16:16400]
ram[0x2002]=128
ram[0xd8f6]=0x60
cpu=MPU(memory=ram)
cpu.sp=127

def run(entry):
    cpu.pc=entry
    cpu.stPushWord(0x7fff)
    for _ in range(500000):
        if cpu.pc==0x8000:
            return
        if cpu.pc==0xd8f6:
            cpu.pc=0xd8fc
            cpu.nmi()
            cpu.step()
        cpu.step()
    raise RuntimeError(hex(cpu.pc))

run(0xd491)
run(0xd16a)
run(0xc3b5)
frames=[]
previous=bytes(1024)
patterns=set()
palette=0
run(0xd8f6)
for tick in range(6000):
    for addr in [0xc642,0xc2e6,0xe23b,0xdea6,0xe0d8,0xc728]:
        run(addr)
    done=cpu.a
    # The next interrupt transfers the completed sprites and tile queue together.
    if ram[0x4d]<128:
        palette=ram[0x4d]
    oam=ram[512:768]
    run(0xd8f6)
    changes=[(i,x) for i,x in enumerate(board) if x!=previous[i]]
    previous=bytes(board)
    patterns.update(256+x for x in board[:960])
    sprites=[]
    for i in range(4,256,4):
        y,code,attr,x=oam[i:i+4]
        if y>=239:
            continue
        top=(code&1)*256+(code&254)
        patterns.update([top,top+1])
        sprites.extend([y,code,attr,x])
    frames.append([palette,changes,sprites])
    if done:
        break
else:
    raise RuntimeError('No demo ending')

# Store only visible artwork. One palette byte, changed nametable cells
# and the ordered 8×16 sprites per frame. No instructions or CPU state.
stream=bytearray()
for palette,changes,sprites in frames:
    stream.extend([palette,len(changes)>>8,len(changes)&255])
    for offset,value in changes:
        stream.extend([offset>>8,offset&255,value])
    stream.append(len(sprites))
    stream.extend(sprites)
def pixels(code):
    p=code*16
    return ''.join(str(((chr_rom[p+i//8]>>(7-i%8))&1)+
                       2*((chr_rom[p+8+i//8]>>(7-i%8))&1)) for i in range(64))
asset=dict(length=len(frames),patterns={str(code):pixels(code) for code in sorted(patterns)},
           stream=base64.b64encode(stream).decode())
path=Path('demo.json')
if '--check' in sys.argv:
    assert json.loads(path.read_text())==asset
else:
    path.write_text(json.dumps(asset,separators=(',',':'))+'\n')
print(len(frames),'frames',len(patterns),'patterns',len(stream),'bytes')
