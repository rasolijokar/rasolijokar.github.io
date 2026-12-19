"""Independent greedy Whisper tiny.en run on the curated AImpower recordings, no use of existing hypotheses."""
from features import *
import io,wave,zipfile
REV='8731fe109b097acfc1fd4551a1ecbc636fefc599'
URL='https://codeload.github.com/aimpowered/stuttered-speech-benchmark/zip/'+REV
def refs():
    f=Path(os.getenv('BENCHMARK_ZIP',D/'asr'/'benchmark.zip'))
    if not f.exists():get(URL,f)
    z=zipfile.ZipFile(f)
    assert z.comment.decode()==REV
    name=next(a for a in z.namelist() if a.endswith('/benchmark_dataset.csv'))
    x=z.read(name)
    assert hashlib.sha256(x).hexdigest()=='38aa69a59dee2d0985efb3deb0dc0846f1a3b2e88003ac93ef0e27e5e062809a'
    a=pd.read_csv(io.BytesIO(x),usecols=['manual_transcription_literal','manual_transcription_semantic','audio_clip_name','manual_wordRep','manual_interject'])
    m=meta()[['clip','WordRep','Interjection','episode']]
    t=a.merge(m,left_on='audio_clip_name',right_on='clip',validate='one_to_one')
    assert len(t)==len(a)==2621
    return z,t[(t.WordRep>=2)|(t.Interjection>=2)].copy()
def whisper(device):
    from transformers import WhisperForConditionalGeneration,WhisperProcessor
    p=modelpath('whisper')
    return WhisperProcessor.from_pretrained(p,local_files_only=True),WhisperForConditionalGeneration.from_pretrained(p,local_files_only=True).eval().requires_grad_(False).to(device)
def decode(proc,net,x,device):
    import torch
    with torch.inference_mode():
        feats=proc(x,sampling_rate=16000,return_tensors='pt',return_attention_mask=True)
        out=net.generate(feats.input_features.to(device),attention_mask=feats.attention_mask.to(device),do_sample=False,num_beams=1,max_new_tokens=64)
        return proc.batch_decode(out,skip_special_tokens=True)
def main():
    import torch
    torch.set_num_threads(int(os.getenv('ASR_THREADS','2')))
    dev='cuda' if torch.cuda.is_available() else 'cpu'
    metadata()
    z,t=refs()
    files={Path(k).stem:k for k in z.namelist() if k.endswith('.wav')}
    proc,net=whisper(dev);print('Whisper tiny.en',dev,len(t),flush=True)
    samples=[];names=[];start=time.time()
    for k in sorted(t['clip']):
        if k not in files:continue
        with wave.open(io.BytesIO(z.read(files[k]))) as w:
            assert w.getparams()[:3]==(1,2,16000)
            if w.getnframes()!=48000:continue
            x=np.frombuffer(w.readframes(48000),'<i2')
            if x.std()<1:continue
            samples.append(x.astype('f')/32768);names.append(k)
    b=12
    for j in range(0,len(names),b):
        f=D/'asr'/f'part{j}.json'
        keys=names[j:j+b]
        if f.exists() and list(json.loads(f.read_text()))==keys:continue
        outputs=decode(proc,net,samples[j:j+b],dev)
        assert len(keys)==len(outputs)
        f.write_text(json.dumps(dict(zip(keys,outputs))))
        if j%48==0:print(j,len(names),round(time.time()-start,1),flush=True)
    (D/'asr'/'complete.json').write_text(json.dumps({'ids':names,'device':dev,'torch':str(torch.__version__)}))
if __name__=='__main__':main()
