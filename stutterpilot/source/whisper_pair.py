"""Fixed, paired secondary audit. Run inside the V3 repository."""
from asr_audit import *
import torch
from transformers import WhisperProcessor,WhisperForConditionalGeneration
out=D/'pair';out.mkdir(exist_ok=True)
def selection():
    # Reuse reference eligibility only, never the Tiny hypotheses or their score.
    df=pd.read_csv(D/'asr/private_asr.csv',usecols=['clip','kind','reference','episode'])
    df['rank']=df['clip'].map(lambda k:hashlib.sha256(('pair-18dec26-'+k).encode()).hexdigest())
    return df.sort_values('rank').groupby('kind').head(100).reset_index(drop=True)
def cache(size):
    dest=Path(os.getenv('PAIR_CACHE',out))/size
    dest.mkdir(parents=True,exist_ok=True)
    lock=Path(__file__).with_name('pair_weights.json')
    if lock.exists():
        for k,h in json.loads(lock.read_text())[size].items():
            f=dest/k
            if f.exists() and sha(f)==h:continue
            tmp=f.with_suffix('.partial')
            with requests.get('https://huggingface.co/openai/whisper-'+size+'/resolve/main/'+k,stream=True,timeout=140) as r:
                r.raise_for_status()
                with tmp.open('wb') as w:
                    for b in r.iter_content(1048576):w.write(b)
            if sha(tmp)!=h:raise ValueError(k)
            tmp.replace(f)
    return dest
def transcribe(x,processor,model):
    with torch.inference_mode():
        f=processor(x,sampling_rate=16000,return_tensors='pt',return_attention_mask=True)
        y=model.generate(f.input_features,attention_mask=f.attention_mask,language='en',task='transcribe',do_sample=False,num_beams=1,max_new_tokens=48,return_timestamps=False)
        return [s.strip() for s in processor.batch_decode(y,skip_special_tokens=True)]
def run_model(size):
    torch.set_num_threads(int(os.getenv('ASR_THREADS','5')))
    df=selection()
    assert len(df)==200
    ids=sorted(set(df['clip']))
    print(size,len(ids),hashlib.sha256(str(ids).encode()).hexdigest(),flush=True)
    z,_=refs()
    paths={Path(f).stem:f for f in z.namelist() if f.endswith('.wav')}
    path=cache(size)
    model=WhisperForConditionalGeneration.from_pretrained(path,local_files_only=True,attn_implementation='sdpa').eval()
    processor=WhisperProcessor.from_pretrained(path,local_files_only=True)
    h={};start=time.time()
    for i in range(0,len(ids),8):
        batch=ids[i:i+8]
        f=out/(size+str(i)+'.json')
        if f.exists():
            y=json.loads(f.read_text());assert list(y)==batch
        else:
            x=[]
            for k in batch:
                with wave.open(io.BytesIO(z.read(paths[k]))) as a:
                    assert a.getparams()[:4]==(1,2,16000,48000)
                    x.append(np.frombuffer(a.readframes(48000),'<i2').astype('f')/32768)
            y=dict(zip(batch,transcribe(x,processor,model)));assert len(y)==len(batch)
            f.write_text(json.dumps(y))
        h.update(y)
        print(size,len(h),round(time.time()-start,2),flush=True)
    df['output']=df['clip'].map(h)
    df=pd.concat([df,pd.DataFrame([assess(r.reference,r.output,r.kind) for r in df.itertuples()])],axis=1)
    df.to_csv(out/(size+'_local.csv'),index=False)
    print(aggregate(df,out/(size+'.csv')))
if __name__=='__main__':
    for size in ('base','small'):run_model(size)
