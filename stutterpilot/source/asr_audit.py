"""Token-pattern loss and conservative deletion lower bounds for manual reference spans."""
from whisper_run import *
from stats3 import cluster,interval,divide
def tokens(s):
    # Case-insensitive. Collapse internal apostrophes, tokenize English words and digit strings.
    return re.findall(r"[a-z0-9]+",str(s).lower().replace("’","").replace("'",""))
def span(a,kind):
    for i,t in enumerate(a):
        if kind=='filler':
            if t in ('um','uh'):return i,1,1
        else:
            for k in range(min(4,(len(a)-i)//2),0,-1):
                unit=a[i:i+k]
                if unit==a[i+k:i+2*k] and set(unit)-{'um','uh'}:return i,k,2
    return None
def lower(a,b,target):
    # Track which copies ever align diagonally (match OR substitution) over every optimal edit path.
    i0,k,n=target
    prev=[(j,{0}) for j in range(len(b)+1)]
    for i,v in enumerate(a):
        bit=1<<((i-i0)//k) if i0<=i<i0+k*n else 0
        row=[(i+1,{0})]
        for j,w in enumerate(b):
            costs=[prev[j+1][0]+1,row[-1][0]+1,prev[j][0]+int(v!=w)]
            c=min(costs);masks=set()
            if costs[0]==c:masks.update(prev[j+1][1])
            if costs[1]==c:masks.update(row[-1][1])
            if costs[2]==c:masks.update(s|bit for s in prev[j][1])
            row.append((c,masks))
        prev=row
    return int((1<<n)-1 not in prev[-1][1])
def assess(reference,hypothesis,kind):
    a,b=tokens(reference),tokens(hypothesis)
    q=span(a,kind)
    if not q:return
    i,k,n=q;goal=a[i:i+k*n]
    retained=bool(set(b)&{'um','uh'}) if kind=='filler' else any(b[j:j+len(goal)]==goal for j in range(len(b)))
    return dict(lost=int(not retained),certain_deletion=int(not retained and lower(a,b,q)),
                onset=i,width=k,copies=n)
def aggregate(t,where):
    ans=[]
    for kind,g in t.groupby('kind'):
        for value in ['lost','certain_deletion']:
            mat=cluster(np.column_stack([g[value],np.ones(len(g))]),g.episode)
            val=divide(mat[:,0],mat[:,1])
            lo,hi,valid=interval(val[1:])
            ans.append(dict(kind=kind,endpoint=value,count=int(g[value].sum()),n=len(g),episodes=g.episode.nunique(),
                            fraction=float(val[0]),lo=lo,hi=hi,valid_draws=valid))
    out=pd.DataFrame(ans)
    out.to_csv(where,index=False)
    return out
def run():
    z,m=refs();z.close()
    done=json.loads((D/'asr'/'complete.json').read_text())
    out=D/'asr';hyp={}
    for p in out.glob('part*.json'):hyp.update(json.loads(p.read_text()))
    assert set(hyp)==set(done['ids'])
    rows=[];flow={}
    for kind,column,manual in [('repeat','WordRep','manual_wordRep'),('filler','Interjection','manual_interject')]:
        sub=m[m[column]>=2]
        avail=sub[sub['clip'].isin(hyp)]
        got=avail[(avail[manual]==1)&avail.manual_transcription_literal.notna()]
        n=0
        for _,r in got.iterrows():
            a=r.manual_transcription_literal;b=hyp[r['clip']].strip()
            result=assess(a,b,kind)
            if result is None:continue
            rows.append(dict(clip=r['clip'],episode=r.episode,kind=kind,reference=a,output=b,**result));n+=1
        flow[kind]=dict(majority=len(sub),audio=len(avail),manual=len(got),pattern=n)
    t=pd.DataFrame(rows)
    t.to_csv(out/'private_asr.csv',index=False)
    a=aggregate(t,out/'asr.csv')
    counts=dict(both_categories=t['clip'].duplicated().sum().item(),distinct=int(t['clip'].nunique()),union_requested=len(m),union_decoded=len(hyp),flow=flow)
    (out/'flow.json').write_text(json.dumps(counts,indent=2))
    print(counts);print(a.to_string(index=False))
if __name__=='__main__':run()
