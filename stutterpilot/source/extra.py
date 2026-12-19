"""Additional post hoc comparators. No tuning of the original detector."""
from fit import *
from scipy.fft import dct,rfft
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from transformers import AutoModel
F=D/'extension'
F.mkdir(exist_ok=True)
def audio(t):
    x=np.empty((len(t),48000),dtype='<i2')
    for ep,g in t.reset_index(drop=True).groupby('episode'):
        with np.load(D/'pcm'/(ep+'.npz')) as a:
            lut=dict(zip(a['hashes'],range(len(a['ids']))))
            x[g.index]=a['x'][[lut[h] for h in g.pcm]]
    return x
def mfcc(x):
    hz=np.linspace(0,8000,257)
    c=700*(10**np.linspace(0,np.log10(1+8000/700),42)-1)
    m=np.stack([np.maximum(0,np.minimum((hz-a)/(b-a),(d-hz)/(d-b))) for a,b,d in zip(c,c[1:],c[2:])]).T.astype('f')
    res=[]
    for i in range(0,len(x),20):
        v=x[i:i+20].astype('f')/32768
        v=(v-v.mean(1,keepdims=True))/np.sqrt(v.var(1,keepdims=True)+1e-7)
        y=np.lib.stride_tricks.sliding_window_view(v,400,axis=1)[:,::160]*np.hanning(400).astype('f')
        h=np.abs(rfft(y,n=512))**2
        z=dct(np.log(np.maximum(h@m,1e-9)),norm='ortho',axis=-1)[...,:20]
        res.append(np.concatenate([z.mean(1),z.std(1)],1))
    return np.concatenate(res)
def wavnet():
    path=Path(os.getenv('MODEL_PATH',str(D)))/'base'
    path.mkdir(exist_ok=True)
    for k,h in [('config.json','4937977e24d12d1bba70cdce8709c3c04807a8e4ae8ddac4229c48c436ae99ae'),('pytorch_model.bin','3249fe98bfc62fcbc26067f724716a6ec49d12c4728a2af1df659013905dff21')]:
        get('https://huggingface.co/facebook/wav2vec2-base/resolve/main/'+k,path/k,h)
    return AutoModel.from_pretrained(path,local_files_only=True,attn_implementation='eager').eval().requires_grad_(False)
def vec(t,key,net):
    # Reuse the exactly matched small frozen probe cache if present.
    path=D/'v4'/('base_'+key+'.npz')
    if key!='test' and path.exists():
        with np.load(path) as a:
            assert list(a['pcm'])==list(t.pcm)
            return a['z']
    x=audio(t);out=[]
    for j in range(0,len(x),8):
        if j%80==0:print(key,j,len(x),flush=True)
        out.append(encode(net,x[j:j+8],'cpu')[:,-1].copy())
    return np.concatenate(out)
def probe(x,y,d,v):
    sc=StandardScaler().fit(x);z=sc.transform(x)
    models=[LogisticRegression(C=.01,class_weight='balanced',solver='liblinear',max_iter=1000,random_state=17).fit(z,a) for a in y.T]
    q=dict(mu=sc.mean_,sd=sc.scale_,coef=np.vstack([a.coef_ for a in models]),b=np.array([a.intercept_[0] for a in models]))
    q['cut']=selection(predict5(d,q),v)
    return q
def predict5(d,q):return expit(((d-q['mu'])/q['sd'])@q['coef'].T+q['b'])
def run():
    torch.set_num_threads(3)
    if (F/'opened').exists():raise RuntimeError('Extension already evaluated')
    net=wavnet()
    ts=[pd.read_csv(D/(k+'.csv')) for k in ['train','dev']]
    small=[g.assign(rank=g['clip'].map(lambda a:tag('v4B/'+a))).sort_values('rank').head(n).reset_index(drop=True) for g,n in zip(ts,[400,120])]
    for name,data in [('mfcc',ts),('wav2vec',small)]:
        x,d=[mfcc(audio(u)) if name=='mfcc' else vec(u,k,net) for u,k in zip(data,['smalltrain','smalldev'])]
        y,v=[targets(g)[:,:5] for g in data]
        q=probe(x,y,d,v)
        np.savez(F/(name+'.npz'),**q)
    (F/'config.json').write_text(json.dumps({p.name:sha(p) for p in [Path(__file__),F/'mfcc.npz',F/'wav2vec.npz',D/'run/mixed.npz']}))
    (F/'opened').touch(exist_ok=False)
    t=pd.read_csv(D/'test.csv')
    for name in ['mfcc','wav2vec']:
        d=mfcc(audio(t)) if name=='mfcc' else vec(t,'test',net)
        with np.load(F/(name+'.npz')) as q:np.savez(F/(name+'_scores.npz'),p=predict5(d,q),cut=q['cut'],pcm=t.pcm.to_numpy(str))
if __name__=='__main__':run()
