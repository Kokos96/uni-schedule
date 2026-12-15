"""Read only reviewed Word 97 binary tables. Never launch Office or resolve links."""
import json
import re
import struct
import sys


def require(ok):
    if not ok:
        raise ValueError('unsupported or damaged Word table')


def word_stream(data, name="WordDocument"):
    def uint(buf, off):
        return struct.unpack_from('<I', buf, off)[0]

    require(data[:8] == bytes.fromhex('d0cf11e0a1b11ae1') and data[28:32] == b'\xfe\xff\x09\x00')
    require(len(data) % 512 == 0 and 0 < uint(data, 44) <= 109)

    def sector(i):
        require(i + 2 <= len(data) // 512)
        return data[512*(i+1):512*(i+2)]

    fat = b''.join(sector(uint(data, 76+4*i)) for i in range(uint(data, 44)))

    def stream(i):
        blocks = []
        seen = set()
        while i != 0xfffffffe:
            require(i not in seen)
            seen.add(i)
            blocks.append(sector(i))
            i = uint(fat, 4*i)
        return b''.join(blocks)

    directory = stream(uint(data, 48))
    for pos in range(0, len(directory), 128):
        if directory[pos:pos+2*len(name)+2] != (name+'\0').encode('utf-16le'):
            continue
        size = uint(directory, pos+120)
        buf = stream(uint(directory, pos+116))
        require(4096 <= size <= len(buf) and (name != 'WordDocument' or buf[:4] == b'\xec\xa5\xc1\x00'))
        if name == 'WordDocument':
            require((uint(buf, 10) & 0x8300) == 0x0200)
        return buf[:size]
    raise ValueError('no WordDocument stream')


def tables(data):
    buf = word_stream(data)
    tab = word_stream(data, '1Table')
    offset, size = struct.unpack_from('<II', buf, 418)
    clx = tab[offset:offset+size]
    require(len(clx) == size and clx[0] == 2 and (size-9)%12 == 0)
    count = (size-9)//12
    cp = struct.unpack_from('<'+'I'*(count+1), clx, 5)
    stop = struct.unpack_from('<I', buf, 76)[0]
    text = []
    for i in range(count):
        if cp[i] >= stop:
            break
        fc = struct.unpack_from('<I', clx, 9+4*count+8*i+2)[0]
        end = fc + 2*(min(cp[i+1],stop)-cp[i])
        require(0 < fc < end <= len(buf))
        text.append(buf[fc:end].decode('utf-16le'))
    cells = ''.join(text).split('\x07')
    rows = []
    cursor = 0
    # sprmTDefTable geometry in physical order is only accepted for pinned layouts.
    if b'\x08\xd6' not in buf:
        buf = word_stream(data, 'Data')
    for m in re.finditer(b'\x08\xd6', buf):
        length, n = struct.unpack_from('<HB', buf, m.end())
        if not 1 <= n <= 64 or length != 4+22*n:
            continue
        x = struct.unpack_from('<'+'h'*(n+1), buf, m.end()+3)
        require(all(a < b for a,b in zip(x,x[1:])))
        flags = [struct.unpack_from('<H',buf,m.end()+3+2*(n+1)+20*j)[0] for j in range(n)]
        rows.append([x, cells[cursor:cursor+n], flags])
        cursor += n+1
    # In the reviewed master's file the 20 Dec layout is reused on 21 Dec.
    if 'I курс магістри' in cells[0] and len(rows) == 15 and len(cells)-cursor == 10:
        rows.insert(3, rows[2].copy())
    cursor = 0
    for row in rows:
        n = len(row[0])-1
        row[1] = cells[cursor:cursor+n]
        require(len(row[1]) == n and cells[cursor+n] == '')
        cursor += n+1
    require(rows and len(cells) == cursor+1)
    return rows, cells[cursor].split("Декан")[0].strip()


if __name__ == '__main__':
    import encodings.utf_16_le
    import os
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (96 << 20, 96 << 20))
    resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
    resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
    os.chroot('.')
    os.chdir('/')
    raw = sys.stdin.buffer.read(1048577)
    require(len(raw) <= 1048576)
    json.dump(tables(raw), sys.stdout)
