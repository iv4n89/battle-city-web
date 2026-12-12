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
