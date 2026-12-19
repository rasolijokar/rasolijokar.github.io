"""Membership depends on source availability and metadata, never event outcomes."""
from features import *
def assemble():
    m=meta();parts=[];sources={};counts=[]
    for episode,t in m.groupby('episode',sort=True):
        path=D/'pcm'/(episode+'.npz')
        info=dict(episode=episode,annotations=len(t),decoded=0,quality_pass=0,guest_candidates=int(t.target.sum()))
        if path.exists():
            with np.load(path) as a:
                sources[episode]=str(a['source'])
                info['decoded']=len(a['ids'])
                info['quality_pass']=int((t.valid & t.ClipId.isin(a['ids'])).sum())
                p=eligible(t,a)
                if len(p):parts.append(p)
        counts.append(info)
    t=pd.concat(parts,ignore_index=True).drop_duplicates('pcm').reset_index(drop=True)
    earlier=json.loads((R/'earlier.json').read_text())
    prior=set(m.loc[m.episode.isin(earlier),'pid'])
    groups=t.groupby('pid').agg(n=('clip','size'),gender=('gender','first')).reset_index()
    groups['prior']=groups.pid.isin(prior)
    groups['rank']=groups.pid.map(lambda x:tag('stutterpilot3-dec18-'+x))
    groups['large']=groups.n>=8
    groups['split']='train'
    for _,g in groups[~groups.prior].groupby(['gender','large']):
        for i,j in enumerate(g.sort_values('rank').index):
            groups.loc[j,'split']=['test','test','dev','train','train'][i%5]
    t['split']=t.pid.map(groups.set_index('pid').split)
    cols=['clip','episode','pid','speaker_id','gender','split','Start','pcm']+L
    t=t[cols].sort_values(['split','episode','Start']).reset_index(drop=True)
    for k in ['clip','episode','pid','speaker_id','pcm']:
        assert not t[k].isna().any() and t.groupby(k).split.nunique().max()==1,k
    assert not set(t.loc[t.split!='train','episode'])&set(earlier)
    assert t['clip'].is_unique and t.pcm.is_unique and set(t.split)=={'train','dev','test'}
    assert t[L].isin([0,1,2,3]).all().all()
    return t,sources,pd.DataFrame(counts)
def lock():
    t,s,c=assemble()
    if (R/'sources.json').exists():
        assert json.loads((R/'sources.json').read_text())==s
        ref=pd.read_csv(R/'split.csv')
        pd.testing.assert_frame_equal(t.drop(columns=L),ref)
    else:
        (R/'sources.json').write_text(json.dumps(s,indent=2))
        t.drop(columns=L).to_csv(R/'split.csv',index=False)
        c.to_csv(R/'results/coverage.csv',index=False)
    for part,u in t.groupby('split'):
        u.to_csv(D/f'{part}.csv',index=False)
    print(t.groupby(['split','gender']).agg(clips=('clip','size'),episodes=('episode','nunique'),people=('pid','nunique')))
    print('Inferred guests >=8',t.groupby(['split','pid']).size().ge(8).groupby(level=0).sum())
    print(len(s),'episodes',len(t),'windows')
def load(part):
    m=pd.read_csv(D/(part+'.csv'))
    assert set(m.split)=={part}
    pd.testing.assert_frame_equal(m.drop(columns=L),pd.read_csv(R/'split.csv').query('split==@part').reset_index(drop=True))
    xs=[]
    for ep,t in m.groupby('episode',sort=False):
        with np.load(D/'hidden'/(ep+'.npz')) as data:
            lookup={h:i for i,h in enumerate(data['pcm'])}
            xs.append(data['z'][[lookup[h] for h in t.pcm]])
    x=np.vstack(xs);assert x.shape==(len(m),13,768) and np.isfinite(x).all()
    return x,m
if __name__=='__main__':lock()
