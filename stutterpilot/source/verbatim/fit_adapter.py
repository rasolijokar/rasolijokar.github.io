"""Learn a compact residual decoder adapter from cached teacher-forced states."""
from prepare import *
from torch import nn
from torch.nn.functional import cross_entropy
from safetensors.torch import save_file,load_file
class Adapter(nn.Module):
    def __init__(self):
        super().__init__()
        self.down=nn.Linear(512,16)
        self.up=nn.Linear(16,512)
        nn.init.zeros_(self.up.weight)
        nn.init.zeros_(self.up.bias)
    def forward(self,h):
        # Bounded features keep the decoder's very large layer-norm outliers in check.
        return h+4*self.up(self.down((h/4).tanh()).tanh())
def data(part):
    batches=[torch.load(p,weights_only=True) for p in sorted(dest.glob(part+'-*.pt'))]
    assert sum(len(b['ids']) for b in batches)==dict(train=555,dev=23)[part]
    return [torch.cat([b[k] for b in batches]) for k in ['h','y']]
def fit():
    torch.manual_seed(191226)
    torch.use_deterministic_algorithms(True)
    net,proc=model()
    h,y=data('train');hv,yv=data('dev')
    proj=net.proj_out
    mod=Adapter()
    opt=torch.optim.AdamW(mod.parameters(),lr=.005,weight_decay=.02)
    record={'seed':191226,'device':str(h.device),'parameters':sum(p.numel() for p in mod.parameters()),'train_tokens':len(y),'dev_tokens':len(yv),'dev_nll':[]}
    for epoch in range(11):
        if epoch:
            for idx in torch.randperm(len(y)).split(192):
                opt.zero_grad()
                loss=cross_entropy(proj(mod(h[idx])),y[idx])
                loss.backward()
                nn.utils.clip_grad_norm_(mod.parameters(),1.)
                opt.step()
        with torch.no_grad():
            v=cross_entropy(proj(mod(hv)),yv).item()
        print(epoch,v,flush=True)
        assert np.isfinite(v)
        record['dev_nll'].append(v)
        if epoch>0 and v==min(record['dev_nll'][1:]):
            record['epoch']=epoch
            save_file(mod.state_dict(),dest/'adapter.safetensors')
    record['sha256']=sha(dest/'adapter.safetensors')
    (dest/'fit.json').write_text(json.dumps(record,indent=2))
if __name__=='__main__':fit()
