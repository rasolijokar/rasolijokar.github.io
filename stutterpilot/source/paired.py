"""Exploratory, selected overlap with a later human review. No reuse of cached ASR text."""
from whisper_run import *
from stats3 import agreement
def paired(m,risk,out):
    z,_=refs()
    name=next(k for k in z.namelist() if k.endswith('/benchmark_dataset.csv'))
    cols=['manual_block','manual_prolongation','manual_soundRep','manual_wordRep']
    later=pd.read_csv(io.BytesIO(z.read(name)),usecols=['audio_clip_name']+cols).dropna().set_index('audio_clip_name')
    files={Path(k).stem:k for k in z.namelist() if k.endswith('.wav')}
    pairs=[];overlap=0
    for ep,sub in m.groupby('episode'):
        with np.load(D/'pcm'/(ep+'.npz')) as data:
            lut={x:i for i,x in enumerate(data['hashes'])};pcm=data['x']
        for j,r in sub.iterrows():
            k=r['clip']
            if k not in files or k not in later.index:continue
            overlap+=1
            with wave.open(io.BytesIO(z.read(files[k]))) as w:
                if w.getparams()[:4]!=(1,2,16000,48000):continue
                x=np.frombuffer(w.readframes(48000),'<i2').astype(float)
            y=pcm[lut[r.pcm]]
            if x.std()<1 or np.corrcoef(x,y)[0,1]<.98:continue
            pairs.append([r.pid,100*int((r[L[:4]]>=2).any()),100*int(later.loc[k,cols].max()==1),100*float(risk[j])])
    z.close()
    t=pd.DataFrame(pairs,columns=['pid','sep','review','model'])
    agg=t.groupby('pid').agg(n=('pid','size'),sep=('sep','mean'),review=('review','mean'),model=('model','mean'))
    eligible=agg[agg.n>=3]
    summary={'overlap':overlap,'waveform_match':len(t),'guests':len(agg),'eligible_guests':len(eligible),'eligible_clips':int(eligible.n.sum())}
    if len(eligible)>=3:
        for name,a,b in [('review_vs_sep','sep','review'),('model_vs_sep','sep','model'),('model_vs_review','review','model')]:
            summary[name]=agreement(eligible[a],eligible[b])
    (out/'overlap.json').write_text(json.dumps(summary,indent=2,allow_nan=False))
