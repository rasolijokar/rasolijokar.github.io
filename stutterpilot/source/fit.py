"""All tuning is confined to development. Test files are never requested by this program."""
from partition import *
from sklearn.metrics import average_precision_score
from scipy.special import expit
from scipy.optimize import minimize
import torch
from torch import nn
SEEDS=[17,42,97]
def targets(t):
    y=t[L].to_numpy()>=2
    return np.column_stack([y,y[:,:4].any(axis=1)]).astype('f')
class Head(nn.Module):
    def __init__(self,mix):
        super().__init__()
        self.mix=mix
        self.a=nn.Parameter(torch.zeros(13),requires_grad=mix)
        self.out=nn.Sequential(nn.Dropout(.30),nn.Linear(768,6))
    def forward(self,x):
        u=(x*self.a.softmax(0)[None,:,None]).sum(1) if self.mix else x[:,-1,:]
        return self.out(u)
def fit_one(tr,y,dev,dy,seed,mix):
    torch.manual_seed(seed)
    model=Head(mix)
    opt=torch.optim.AdamW([dict(params=model.out.parameters(),lr=.001),dict(params=[model.a],lr=.03)],weight_decay=.01)
    pos=y.sum(0);assert (pos>0).all() and (pos<len(y)).all()
    loss=nn.BCEWithLogitsLoss(pos_weight=(len(y)-pos)/pos)
    best=-1;history=[]
    for epoch in range(1,31):
        model.train()
        for ids in torch.randperm(len(tr)).split(64):
            opt.zero_grad(set_to_none=True)
            err=loss(model(tr[ids]),y[ids]);err.backward()
            nn.utils.clip_grad_norm_(model.parameters(),2)
            opt.step()
        model.eval()
        with torch.no_grad():
            v=average_precision_score(dy[:,:5],model(dev).numpy()[:,:5],average='macro')
            history.append(float(v))
            if v>best:
                best=v;chosen=epoch
                a=model.a.softmax(0).numpy().copy() if mix else np.eye(13,dtype='f')[-1]
                pars=(a,model.out[1].weight.numpy().copy(),model.out[1].bias.numpy().copy())
        if epoch-chosen>=6:break
    return pars,dict(seed=seed,epoch=chosen,dev_macro_AP=best,path=history)
def logits(z,w):
    xs=(z-w['mean'])/w['scale']
    return np.stack([(xs*a[None,:,None]).sum(1)@u.T+b for a,u,b in zip(w['layer'],w['weight'],w['bias'])]).mean(0)
def selection(p,y):
    ans=[]
    for j in range(5):
        assert np.unique(y[:,j]).size==2
        a=y[:,j].astype(bool);grid=np.arange(1,101)/100
        b=p[:,j,None]>=grid
        tp=b[a].sum(0);fp=b[~a].sum(0);f1=2*tp/(tp+fp+a.sum())
        ans.append(grid[max(range(len(grid)),key=lambda i:(f1[i],-fp[i],grid[i]))])
    return np.array(ans)
def calibrate(x,y):
    def f(v):
        z=v[0]*x+v[1]
        return np.logaddexp(0,z).sum()-np.dot(y,z)+.5*v[0]**2
    res=minimize(f,[1.,0.],method='L-BFGS-B',bounds=[(0,None),(None,None)])
    if not res.success:raise RuntimeError(res.message)
    return res.x
def predict(z,w):
    a=logits(z,w)
    return expit(a[:,:5]),expit(a[:,5]*w['cal'][0]+w['cal'][1])
def fit(out):
    torch.use_deterministic_algorithms(True);torch.set_num_threads(1)
    out.mkdir(exist_ok=True,parents=True)
    if (out/'seal.json').exists() or (out/'TEST_STARTED').exists():raise ValueError('Already frozen. Preserve this run.')
    x,t=load('train');d,v=load('dev')
    y,dy=targets(t),targets(v)
    mean=x.mean(0);scale=x.std(0).clip(min=1e-5)
    tr=torch.from_numpy((x-mean)/scale);dev=torch.from_numpy((d-mean)/scale)
    a={}
    for method in ['mixed','last']:
        items=[fit_one(tr,torch.from_numpy(y),dev,dy,s,method=='mixed') for s in SEEDS]
        layer,weight,bias=map(np.stack,zip(*(r[0] for r in items)))
        w=dict(mean=mean,scale=scale,layer=layer,weight=weight,bias=bias)
        l=logits(d,w)
        w['threshold']=selection(expit(l),dy)
        w['cal']=calibrate(l[:,5].astype('d'),dy[:,5].astype('d'))
        np.savez(out/(method+'.npz'),**w)
        a[method]=dict(epochs=[r[1] for r in items],threshold=w['threshold'].tolist(),calibration=w['cal'].tolist(),
               weights=layer.tolist(),sha=sha(out/(method+'.npz')))
        print(method,w['threshold'],w['cal'],[q[1]['epoch'] for q in items],flush=True)
    a['files']={k:sha(R/k) for k in ['split.csv','sources.json','PLAN.md','features.py','partition.py','fit.py','evaluate.py','stats3.py','paired.py','whisper_run.py','hashes.json','earlier.json','acquire.py']}
    (out/'seal.json').write_text(json.dumps(a,indent=2))
if __name__=='__main__':fit(D/'run')
