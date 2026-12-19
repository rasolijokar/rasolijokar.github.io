"""Rebuild row-level metadata locally. Verify the original seal before persisting."""
from partition import *
def rebuild():
    p=R/'split.csv'
    seal=json.loads((R/'model/seal.json').read_text())
    t,s,_=assemble()
    if json.loads((R/'sources.json').read_text())!=s:raise ValueError('Incomplete source set')
    raw=t.drop(columns=L).to_csv(index=False,lineterminator='\n').encode()
    if hashlib.sha256(raw).hexdigest()!=seal['files']['split.csv']:raise ValueError('Split changed. Check media and decoder versions.')
    if p.exists():
        if raw!=p.read_bytes():raise ValueError('A different split is already present')
    else:
        with p.open('xb') as f:f.write(raw)
    print('Verified local split against sealed SHA-256')
if __name__=='__main__':rebuild()
