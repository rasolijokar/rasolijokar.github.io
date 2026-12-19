"""Generate the aggregate release from saved detector scores, sealed fits and the paired audit."""
from stats3 import *
from features import D,R,L,sha
from sklearn.metrics import average_precision_score
import json,hashlib
from pathlib import Path
out=D/'extension';base=D/'run'
def ap_draws(y,p,ep):
    # Reweight tied score groups together. Non-interpolated average precision.
    groups,ix=np.unique(ep,return_inverse=True)
    w=np.vstack([np.ones(len(groups)),resamples(len(groups))])
    order=np.argsort(-p,kind='stable')
    ps=p[order];ys=y[order]
    i=np.r_[0,np.flatnonzero(np.diff(ps))+1]
    vals=[]
    for m in np.array_split(w,30):
        u=m[:,ix[order]]
        nt=np.add.reduceat(u*ys,i,axis=1)
        cum=np.cumsum(np.add.reduceat(u,i,axis=1),axis=1)
        precision=np.cumsum(nt,axis=1)/np.maximum(cum,1)
        vals.append(divide((nt*precision).sum(1),nt.sum(1)))
    v=np.concatenate(vals)
    assert abs(v[0]-average_precision_score(y,p))<1e-7
    return v
def ci(draw):
    return [float(draw[0]),*interval(draw[1:])]
def rows(m,p,cut):
    ans={}
    for group in ['all','f','m']:
        mask=np.ones(len(m),bool) if group=='all' else m.gender.to_numpy()==group
        t=m.loc[mask];u=p[mask];e=t.episode.values;y=t[L].values.astype(int)
        f=f1draw(y,u>=cut,e)
        ap=np.stack([ap_draws(y[:,j],u[:,j],e) for j in range(5)],axis=1)
        ap=np.column_stack([ap,ap.mean(1)])
        ans[group]=dict(n=len(t),episodes=t.episode.nunique(),guests=t.pid.nunique(),events={k:dict(F1=ci(f[:,j]),AP=ci(ap[:,j])) for j,k in enumerate(L+['macro'])})
    return ans
def core():
    assert (base/'TEST_STARTED').read_text()==sha(base/'seal.json')
    checks=json.loads((base/'completed.json').read_text())
    assert all(sha(base/'results'/k)==v for k,v in checks.items())
    t=pd.read_csv(D/'test.csv');m=pd.read_csv(base/'local_predictions.csv')
    assert m['clip'].equals(t['clip']) and np.array_equal(m[L].values,t[L].values)
    m[L]=(m[L]>=2).astype(int)
    p=m[['p_'+l for l in L]].values
    cut=np.array(json.loads((base/'seal.json').read_text())['mixed']['threshold'])
    a={'WavLM':rows(m,p,cut),'All positive':rows(m,np.ones_like(p),np.ones(5))}
    for name in ['mfcc','wav2vec']:
        with np.load(out/(name+'_scores.npz')) as q:
            assert list(q['pcm'])==list(t.pcm)
            a[name]=rows(m,q['p'],q['cut'])
    existing=pd.read_csv(base/'results/detection.csv')
    for r in existing[existing.system=='mixed'].itertuples():
        for k in ['F1','AP']:
            assert abs(a['WavLM'][r.group]['events'][r.event][k][0]-getattr(r,k))<.000001
    agg=pd.DataFrame(dict(pid=m.pid,reference=m.reference*100,model=100*(p[:,:4]>=cut[:4]).any(1))).groupby('pid').agg(n=('reference','size'),consensus=('reference','mean'),model=('model','mean'))
    guest={str(n):agreement(g.consensus,g.model) for n in [8,1,15] for g in [agg[agg.n>=n]]}
    assert len(agg)==55
    obj=dict(version='2026-12-18.1',design='Locked V3 detector. MFCC, wav2vec, hard guest rates and paired ASR added after the original test.',checkpoint='microsoft/wavlm-base-plus',metrics='[estimate, percentile 95% lower, upper, usable draws]. 10000 episode draws or guest draws for agreement.',event_order=L,thresholds=cut.tolist(),detection=a,guest_thresholded=guest,guest_calibrated=json.loads((base/'results/agreement.json').read_text()),vote_agreement=pd.read_csv(base/'results/votes_test.csv').to_dict('records'),source_checks=checks,seal=sha(base/'seal.json'),extension=json.loads((out/'config.json').read_text()))
    (out/'core.json').write_text(json.dumps(obj,allow_nan=False))
    print('Hard',guest['8'])
    for k,v in a.items():print(k,v['all']['events']['macro'])
def combine():
    data=json.loads((out/'core.json').read_text())
    data['asr']={}
    for s in ['base','small']:
        data['asr'][s]=pd.read_csv(D/'pair'/(s+'.csv')).to_dict('records')
    data['asr_design']='196 distinct 3s clips, 100 targets per category, four shared. English forced, greedy, fixed metadata hash ranking. Clip-level target loss and alignment-required deletion are distinct.'
    data['paired_contrast_small_minus_base']={}
    for k in ('repeat','filler'):
        a,b=[pd.read_csv(D/'pair'/(s+'_local.csv')).query('kind==@k').sort_values('clip') for s in ['base','small']]
        assert np.array_equal(a['clip'],b['clip']) and len(a)==100
        for metric in ('lost','certain_deletion'):
            v=cluster(np.column_stack([b[metric].values-a[metric].values,np.ones(len(a))]),a.episode)
            data['paired_contrast_small_minus_base'][k+'_'+metric]=ci(v[:,0]/v[:,1])
    path=out/'StutterPilot_results.json'
    with path.open('x') as f:json.dump(data,f,indent=2,allow_nan=False)
    (out/'SHA256SUMS').write_text(sha(path)+'  '+path.name+'\n')
if __name__=='__main__':
    import sys
    if '--combine' not in sys.argv:core()
    if '--core' not in sys.argv:combine()
