"""Run a single paired evaluation. Keep all model text and IDs local."""
from fit_adapter import *
from asr_audit import assess,span
from stats3 import interval,divide,resamples
@torch.no_grad()
def greedy(net,proc,enc,adapter):
    ids=torch.tensor([prompt]*len(enc))
    done=torch.zeros(len(enc),dtype=torch.bool)
    blocked=net.generation_config.suppress_tokens
    for j in range(48):
        h=net.model.decoder(input_ids=ids,encoder_hidden_states=enc,use_cache=False).last_hidden_state[:,-1]
        v=net.proj_out(adapter(h))
        v[:,blocked]=-torch.inf
        if j==0:v[:,[220,eos]]=-torch.inf
        nxt=v.argmax(-1)
        done|=nxt>=eos
        ids=torch.cat([ids,nxt.masked_fill(done,eos)[:,None]],1)
        if done.all():break
    return [s.strip() for s in proc.batch_decode(ids[:,4:],skip_special_tokens=True)]
def distance(a,b):
    d=list(range(len(b)+1))
    for i,u in enumerate(a,1):
        e=[i]
        for j,v in enumerate(b,1):
            e.append(min(e[-1]+1,d[j]+1,d[j-1]+int(u!=v)))
        d=e
    return d[-1]
def metrics(ref,out):
    a,b=tokens(ref),tokens(out)
    m={'wer':(distance(a,b),len(a))}
    for k in ['repeat','filler']:
        v=assess(ref,out,k)
        m[k+'_kept']=(1-v['lost'],1) if v else (0,0)
        m[k+'_deletion']=(v['certain_deletion'],1) if v else (0,0)
        m[k+'_extra']=(int(span(b,k)!=None),1) if not v else (0,0)
    return m
def summarize(df):
    rows=[]
    for r in df.itertuples():
        a,b=metrics(r.ref,r.base),metrics(r.ref,r.adapted)
        for k in a:
            rows.append([k,r.episode,a[k][0],b[k][0],a[k][1]])
    table=pd.DataFrame(rows,columns=['metric','episode','base','adapted','n'])
    report={}
    for k,g in table.groupby('metric'):
        m=g.groupby('episode')[['base','adapted','n']].sum().to_numpy()
        raw=m.sum(0)
        a,b,n=np.vstack([raw,resamples(len(m))@m]).T
        q=divide(a,n);p=divide(b,n)
        report[k]=dict(n=int(raw[2]),base_count=int(raw[0]),adapted_count=int(raw[1]),episodes=int((m[:,2]>0).sum()))
        for name,x in [('base',q),('adapted',p),('delta',p-q)]:
            report[k][name]=[float(x[0]),*interval(x[1:])]
    return report
def run():
    data=listing()
    assert data.groupby('split').size().to_dict()==dict(train=555,dev=23,test=64)
    meta=json.loads((dest/'fit.json').read_text())
    assert sha(dest/'adapter.safetensors')==meta['sha256']
    adapter=Adapter().eval()
    adapter.load_state_dict(load_file(dest/'adapter.safetensors'))
    net,proc=model()
    test=data[data.split=='test'].drop(columns='x').copy()
    inputs=sorted(dest.glob('test-*.pt'))
    assert len(inputs)==8
    with (dest/'paired.lock').open('x') as f:f.write(meta['sha256'])
    base=[];adapted=[]
    for i,p in enumerate(inputs):
        batch=torch.load(p,weights_only=True)
        assert list(test.iloc[i*8:i*8+8].digest)==batch['digests']
        base.extend(greedy(net,proc,batch['enc'],nn.Identity()))
        adapted.extend(greedy(net,proc,batch['enc'],adapter))
        print(len(base),flush=True)
    test['base']=base;test['adapted']=adapted
    test.to_csv(dest/'paired.csv',index=False)
    report=dict(name='StutterPilot ASR pilot',baseline='Whisper Base',fit=meta,
        torch=str(torch.__version__),clips=len(test),episodes=test.episode.nunique(),inferred_guests=test.pid.nunique(),
        intervals='95% paired episode bootstrap, 10000 draws. Arrays: estimate, low, high, valid draws. Delta = adapted minus base.',
        metrics=summarize(test))
    (dest/'comparison.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
    print(json.dumps(report))
if __name__=='__main__':run()
