"""Run a deterministic single-player stage from the first gameplay tick."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from py65.devices.mpu6502 import MPU

parser=argparse.ArgumentParser()
parser.add_argument("rom", type=Path)
parser.add_argument("--sweep",action="store_true",help="run the scenario on each of the 35 maps")
parser.add_argument("--stage",type=int,default=1,choices=range(1,36))
source=parser.add_mutually_exclusive_group()
source.add_argument("--case",choices=["patrol","fire","idle","defeat","turns","crossing"],default="patrol")
source.add_argument("--inputs",type=Path,help="JSON array of NES button masks, one per frame")
parser.add_argument("--trace",type=Path,help="save the reference trace locally")
mode=parser.add_mutually_exclusive_group()
mode.add_argument("--native",action="store_true",default=True,help="read game memory independently (default)")
mode.add_argument("--assisted",action="store_false",dest="native",help="diagnose gameplay using reference RAM operands")
parser.add_argument("--limit",type=int,help="stop after this many gameplay ticks")
args=parser.parse_args()
if args.limit is not None and args.limit<1:
    parser.error("--limit debe ser positivo")
if args.sweep:
    if args.trace or args.inputs:
        parser.error("--sweep requiere un escenario integrado y no guarda trazas")
    failed=[]
    for level in range(1,36):
        result=subprocess.run([sys.executable,__file__,str(args.rom),"--stage",str(level),"--case",args.case,
            *([] if args.native else ["--assisted"]),*(["--limit",str(args.limit)] if args.limit else [])])
        if result.returncode:
            failed.append(level)
    print("Fases con diferencias:",failed)
    raise SystemExit(bool(failed))
rom=args.rom.read_bytes()
if hashlib.sha256(rom).hexdigest()!='166ec235b062aa337045832843e2916f96f12dcf08972ad747016dbe77db761c':
    parser.error("Copia incompatible")
scenarios={
    "patrol":[0]*40+[16]*120+[0]*80+[32]*120+[0]*140+[128]*8+
             [1 if i%16==0 else 0 for i in range(160)],
    "fire":[0]*40+[16+(1 if i%24==0 else 0) for i in range(760)],
    "idle":[0]*1000,
    "turns":[0]*40+([16]*43+[0]*9+[128]*25+[0]*17+[64]*35+[32]*21+[0]*35)*4,
    "crossing":[0]*40+[pad|(i%19==0) for i,pad in enumerate(
        ([16]*53+[64]*33+[16]*47+[128]*94+[32]*63+[64]*61+[0]*45)*4)],
    "defeat":[0]*9000
}
buttons=json.loads(args.inputs.read_text()) if args.inputs else scenarios[args.case]
if not isinstance(buttons,list) or not buttons or not all(type(v)==int and 0<=v<=255 and not v&12 for v in buttons):
    parser.error("Se esperan máscaras de mando sin Start ni Select")
cpu=MPU()
r=cpu.memory
r[0xc000:]=rom[16:16400]
# Replace only the wait for video sync. The harness advances the clock.
r[0xd8f6]=0x60
def call(address):
    cpu.pc=address
    cpu.stPushWord(0x7fff)
    for _ in range(100000):
        if cpu.pc==0x8000:
            return
        if cpu.pc==0xd8f6:
            r[12]=0
        if cpu.pc==0xd45e:
            random.append([cpu.x,r[cpu.x]])
        if cpu.pc==0xd466:
            random[-1].append(cpu.a)
        cpu.step()
    raise RuntimeError(hex(cpu.pc))

random=[]
r[0x51],r[0x6c],r[0x85]=3,5,args.stage
call(0xc9b0)
cpu.a=args.stage
call(0xf000)
call(0xcaf5)
call(0xc331)
# Controlled sprite-buffer phase. $DA93 reverses the write direction
# each frame. $D491 initializes the priority mask used under trees.
r[0x0d],r[0x0e],r[0x6e]=0,4,32
frames=[]
previous=0
for frame,pad in enumerate(buttons[:args.limit],1):
    random=[]
    r[6],r[8]=pad,pad&~previous
    previous=pad
    r[10],r[11],r[12]=(frame>>6)&255,frame&255,0
    # Video interrupt, palette and OAM preparation. Audio remains isolated.
    if r[0x4d]<128:
        cpu.a=r[0x4d]
        call(0xd50e)
    call(0xda93)
    call(0xc2e6)
    call(0xe23b)
    # $C206 and $C209 draw shots and tanks. They also affect RNG reads.
    call(0xe0d8)
    call(0xdea6)
    state=r[0xa0]
    walls=[]
    for y in range(26):
        for x in range(26):
            value=r[0x442+y*32+x]
            if 0<value<=18:
                walls.append([26*y+x,value])
    snapshot=dict(player=[r[0x90],r[0x98],state&3 if 128<=state<224 else -1],
        slide=r[0x103]&127,tread=r[0xb0] if 128<=state<224 else None,
        lives=r[0x51],shield=bool(r[0x89]),power=r[0x101]>>5,
        score=int(''.join(map(str,r[0x15:0x1c]))),reserve=r[0x7f],
        enemies=[[i,r[0x90+i],r[0x98+i],r[0xa0+i] if r[0xa0+i]<224 else -1]
                 for i in range(2,6) if r[0xa0+i]>=128],
        shots=sorted([[int(2<=i<=7),r[0xb8+i],r[0xc2+i]] for i in range(10) if r[0xcc+i]>>4==4]),
        walls=walls,base=r[0x68]==128,
        item=[r[0x86],r[0x87],r[0x88]] if r[0x86] and not r[0x62] else None)
    frames.append([pad,random,snapshot])
    if not snapshot['base'] or not r[0x51] or not r[0x80]:
        break
outcome=('BASE DESTRUIDA' if not snapshot['base'] else 'FIN DE PARTIDA' if not r[0x51]
         else 'VICTORIA' if not r[0x80] else '')
trace=json.dumps(dict(stage=args.stage,frames=frames,outcome=outcome))
if args.trace:
    if not args.trace.name.endswith(".trace.json"):
        parser.error("La traza debe terminar en .trace.json")
    with args.trace.open("x") as output:
        output.write(trace)
result=subprocess.run(['node','--experimental-strip-types','replay.mjs',str(args.rom),*([] if args.native else ['--assisted'])],input=trace,text=True)
raise SystemExit(result.returncode)
