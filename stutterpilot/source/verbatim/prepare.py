"""Local, fixed-split speech features. Do not publish the cache or any transcripts."""
from whisper_pair import cache,refs,D,R,sha,tokens
import os,io,wave,hashlib,json,time
from pathlib import Path
import numpy as np,pandas as pd,torch
from transformers import WhisperProcessor, WhisperForConditionalGeneration
dest=D/'verbatim'
dest.mkdir(exist_ok=True)
prompt=[50258,50259,50359,50363]
eos=50257
def model():
    torch.set_num_threads(6)
    p=cache('base')
    net=WhisperForConditionalGeneration.from_pretrained(p,local_files_only=True,attn_implementation='sdpa').eval().requires_grad_(False)
    return net,WhisperProcessor.from_pretrained(p,local_files_only=True)
def listing():
    split=Path(os.getenv('VERBATIM_SPLIT',R/'split.csv'))
    assert sha(split)==json.loads((R/'model/seal.json').read_text())['files']['split.csv']
    z,_=refs()
    files={Path(k).stem:k for k in z.namelist() if k.endswith('.wav')}
    a=pd.read_csv(z.open(next(k for k in z.namelist() if k.endswith('/benchmark_dataset.csv'))),usecols=['audio_clip_name','manual_transcription_literal']).dropna()
    a=a.rename(columns={'audio_clip_name':'clip','manual_transcription_literal':'ref'})
    a=a.merge(pd.read_csv(split),validate='one_to_one').sort_values('clip')
    rows=[]; seen=set()
    for r in a.itertuples():
        if r.clip not in files or not tokens(r.ref):continue
        with wave.open(io.BytesIO(z.read(files[r.clip]))) as w:
            if w.getparams()[:4]!=(1,2,16000,48000):continue
            b=w.readframes(48000)
        h=hashlib.sha256(b).hexdigest()
        x=np.frombuffer(b,'<i2').astype('f')/32768
        if h in seen or x.std()<1/32768:continue
        seen.add(h);rows.append(dict(clip=r.clip,episode=r.episode,pid=r.pid,speaker_id=r.speaker_id,split=r.split,ref=' '.join(tokens(r.ref)),digest=h,x=x))
    z.close()
    df=pd.DataFrame(rows)
    for k in ['episode','pid','speaker_id','clip','digest']:assert df.groupby(k).split.nunique().max()==1
    return df
def batches(a,n):
    for j in range(0,len(a),n):yield a.iloc[j:j+n]
@torch.no_grad()
def prepare():
    df=listing()
    print(df.groupby('split').agg(n=('clip','size'),guests=('pid','nunique'),episodes=('episode','nunique')))
    net,proc=model()
    start=time.time()
    for part in ['train','dev','test']:
        i=0
        for j,g in enumerate(batches(df[df.split==part],8)):
            p=dest/f'{part}-{j:03d}.pt';i+=len(g)
            if p.exists():
                a=torch.load(p,weights_only=True)
                assert a['ids']==list(g['clip']) and a['digests']==list(g.digest)
                continue
            m=proc.feature_extractor(list(g.x),sampling_rate=16000,return_tensors='pt').input_features
            enc=net.model.encoder(m).last_hidden_state
            info=dict(ids=list(g['clip']),digests=list(g.digest))
            if part!='train':info['enc']=enc
            if part!='test':
                seq=[torch.tensor(prompt+proc.tokenizer.encode(' '+r,add_special_tokens=False)+[eos]) for r in g.ref]
                inp=torch.nn.utils.rnn.pad_sequence(seq,batch_first=True,padding_value=eos)
                hidden=net.model.decoder(input_ids=inp[:,:-1],encoder_hidden_states=enc,use_cache=False).last_hidden_state
                info.update(h=torch.cat([a[3:len(s)-1] for a,s in zip(hidden,seq)]),y=torch.cat([s[4:] for s in seq]))
            torch.save(info,p.with_suffix('.tmp'));p.with_suffix('.tmp').replace(p)
            print(part,i,round(time.time()-start,1),flush=True)
if __name__=='__main__':prepare()
