"""Generate synthetic demo sensitivity values, using the same occlusion as the web worker."""
import sys,json,wave
from pathlib import Path
import numpy as np, torch
from features import network,R
torch.set_num_threads(3)
root=Path(sys.argv[1])
net=network('cpu')
q=np.load(R/'model/mixed.npz')
data=json.load(open(root/'sample.json'))
def score(x):
    x=x-x.mean(1,keepdims=True)
    x=x/np.sqrt((x*x).mean(1,keepdims=True)+1e-7)
    with torch.no_grad():
        h=net(torch.from_numpy(x),output_hidden_states=True).hidden_states
        z=torch.stack([v.mean(1) for v in h],1).numpy()
    z=(z-q['mean'])/q['scale']
    logits=np.stack([((z*l[None,:,None]).sum(1)@w.T+b) for l,w,b in zip(q['layer'],q['weight'],q['bias'])]).mean(0)
    return (1/(1+np.exp(-logits)))[:,:5]
def masks(x):
    a=np.tile(x,(11,1))
    for i in range(10):a[i+1,i*4800:(i+1)*4800]=0
    return a
with wave.open(str(root/'sample.wav')) as wav:
    results=[]
    for r in data:
        y=score(masks(np.frombuffer(wav.readframes(48000),'<i2').astype('f')/32768))
        print(np.max(abs(y[0]-r['p'])),flush=True)
        assert np.allclose(y[0],r['p'],atol=1e-4)
        results.append((y[0]-y[1:]).round(6).tolist())
    (root/'demo-mask.json').write_text(json.dumps(results))
