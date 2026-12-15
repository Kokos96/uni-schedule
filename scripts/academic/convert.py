"""Offline adapter for the checksum-pinned U59 source inventory."""
import hashlib
import json
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INVENTORY = json.loads((ROOT/'docs/v5/benchmarks/u59/inventory.json').read_text())
MAGIC = bytes.fromhex('d0cf11e0a1b11ae1')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def convert(data, source):
    if len(data) > 1048576 or not data.startswith(MAGIC):
        raise ValueError('not legacy Word or exceeds size limit')
    if source not in INVENTORY['files'] or source['format'] != '.doc' or digest(data) != source['sha']:
        raise ValueError('source not reviewed or checksum changed')
    with tempfile.TemporaryDirectory() as jail:
        result = subprocess.run(
            ['/usr/bin/unshare', '-Urn', '/usr/bin/python3', '-I', '-S', '-B',
             str(Path(__file__).with_name('word97.py'))],
            cwd=jail, env={}, input=data, capture_output=True, timeout=5, check=True)
    return json.loads(result.stdout)
