"""Open the sealed test sample once. Do not overwrite an existing evaluation."""
from fit import *
from stats3 import *
from sklearn.metrics import precision_recall_fscore_support
def csvfile(directory,name,rows):
    pd.DataFrame(rows).to_csv(directory/name,index=False,float_format='%.9g')
def report(m,systems,out,overlap=False):
    y=targets(m)
    metrics=[];comparisons=[];pairs=[]
    for name,(p,risk,cut) in systems.items():
        assert np.isfinite(p).all() and ((p>=0)&(p<=1)).all()
        pred=p>=cut
        for subset in ['all','f','m']:
            mask=(m.gender.values==subset) if subset!='all' else np.ones(len(m),dtype=bool)
            g=m.loc[mask];n=len(g)
            if not n:continue
            a=y[mask,:5].astype(bool);b=pred[mask]
            draws=f1draw(a,b,g.episode)
            if name=='mixed':
                for later in ['last','all_positive']:
                    if later not in systems:continue
                    other=systems[later]
                    dx=draws[:,-1]-f1draw(a,other[0][mask]>=other[2],g.episode)[:,-1]
                    lo,hi,v=interval(dx[1:])
                    comparisons.append([subset,name,later,dx[0],lo,hi,v])
            prec,rec,f,s=precision_recall_fscore_support(a,b,average=None,zero_division=0)
            ap=np.array([average_precision_score(a[:,j],p[mask,j]) if s[j] else np.nan for j in range(5)])
            for j,k in enumerate(L+['macro']):
                lo,hi,v=interval(draws[1:,j])
                metrics.append(dict(system=name,group=subset,clips=n,episodes=g.episode.nunique(),guests=g.pid.nunique(),event=k,
                    positives=int(s[j]) if j<5 else None,threshold=cut[j] if j<5 else None,
                    precision=prec[j] if j<5 else prec.mean(),recall=rec[j] if j<5 else rec.mean(),F1=draws[0,j],lo=lo,hi=hi,valid_draws=v,
                    AP=ap[j] if j<5 else ap.mean(),fp=int(np.sum(b[:,j]&~a[:,j])) if j<5 else None,
                    fn=int(np.sum(~b[:,j]&a[:,j])) if j<5 else None))
        if name=='mixed':
            for j,k in enumerate(L):
                for key,stats in human(m[k].to_numpy(),m.episode,pred[:,j]).items():
                    pairs.append([k,key,*stats])
            if overlap:
                from paired import paired
                paired(m,risk,out)
            rates=m[['pid','episode','gender']].copy()
            rates['consensus']=100*y[:,5].astype(float)
            rates['model']=100*risk.astype(float)
            people=rates.groupby('pid').agg(n=('episode','size'),episodes=('episode','nunique'),consensus=('consensus','mean'),model=('model','mean')).reset_index()
            people['diff']=people.model-people.consensus
            people['pair_mean']=(people.model+people.consensus)/2
            people['primary']=people.n>=8
            analyses={}
            for size in [8,1,15]:
                u=people[people.n>=size]
                analyses[str(size)]=agreement(u.consensus,u.model)
            (out/'agreement.json').write_text(json.dumps(analyses,indent=2,allow_nan=False))
            # Release plot coordinates without IDs or linkage to the split table.
            csvfile(out,'guest_rates.csv',people.drop(columns='pid').sample(frac=1,random_state=84))
            private=m[['clip','pid','episode','gender']+L].copy()
            private[['p_'+k for k in L]]=p
            private['risk']=risk;private['reference']=y[:,5]
            private.to_csv(out.parent/'local_predictions.csv',index=False)
    csvfile(out,'detection.csv',metrics)
    csvfile(out,'contrasts.csv',pd.DataFrame(comparisons,columns=['group','system','reference','contrast','lo','hi','valid_draws']))
    csvfile(out,'votes_test.csv',pd.DataFrame(pairs,columns=['event','statistic','estimate','lo','hi','valid_draws']))
def full_counts(out):
    m=meta();r=[]
    for k in L:
        for name,v in human(m[k].to_numpy(),m.episode).items():r.append([k,name,*v])
    csvfile(out,'votes_full.csv',pd.DataFrame(r,columns=['event','statistic','estimate','lo','hi','valid_draws']))
def evaluate(folder):
    seal=json.loads((folder/'seal.json').read_text())
    assert all(sha(R/k)==v for k,v in seal['files'].items())
    assert all(sha(folder/(k+'.npz'))==seal[k]['sha'] for k in ['mixed','last'])
    out=folder/'results';out.mkdir(exist_ok=True)
    with (folder/'TEST_STARTED').open('x') as f:f.write(sha(folder/'seal.json'))
    z,m=load('test')
    systems={}
    for kind in ['mixed','last']:
        with np.load(folder/(kind+'.npz')) as w:
            systems[kind]=(*predict(z,w),w['threshold'])
    systems['all_positive']=(np.ones((len(m),5)),np.ones(len(m)),np.ones(5)*.5)
    report(m,systems,out,True)
    full_counts(out)
    done={f.name:sha(f) for f in sorted(out.glob('*'))}
    (folder/'completed.json').write_text(json.dumps(done,indent=2))
    print('Evaluation complete',len(m),'windows,',m.pid.nunique(),'inferred guests')
if __name__=='__main__':evaluate(D/'run')
