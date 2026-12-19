"""Fixed WavLM Base+ features for one target guest per interview."""
from acquire import *
import pandas as pd,unicodedata,re,time
L=['Block','Prolongation','SoundRep','WordRep','Interjection']
def tag(s):return hashlib.sha256(s.encode()).hexdigest()[:16]
def alias(s):
    x=unicodedata.normalize('NFKD',str(s).strip().casefold())
    x=re.sub(r'^(?:male-)?(?:episode|eoisode)-\d+-(with|w)-|^dr\.? |^-|(-second-time)$','',x)
    x=re.sub('[^a-z]','',x)
    return {'rickarenas':'richardarenas','roisin':'roisinmcmanus','lott':'lotthughes','hanan':'hananhurwitz','grant':'grantmeredith','samdunsinger':'samueldunsinger'}.get(x,x)
def meta():
    t=pd.read_csv(D/'meta/ext_clips.csv');e=pd.read_csv(D/'meta/ext_episodes.csv',skipinitialspace=True)
    m=t.merge(e,on=['Show','EpId'],validate='many_to_one')
    m['episode']=m.Show+'_'+m.EpId.astype(str)
    m['pid']=m.guest.map(lambda a:tag(alias(a)))
    m['speaker_id']=m.speaker.map(lambda a:tag(str(a).strip().casefold()))
    m['clip']=m.episode+'_'+m.ClipId.astype(str)
    m['gender']=m.guest_gender.where(m.guest_gender.isin(['m','f']),'unknown')
    hosts=set(e.host.map(alias))
    good=(m.num_spk==2)&m.true_num_spk_known&(m.is_probably_host==False)&m.guest.notna()&m.speaker.notna()&(m.clip_silhouette_score>0)
    good&=~m.guest.str.contains(',| and |-and-|3-ladies|pam-solo|pam-on-alone|Nora O|multiple|unknown',case=False,na=True)&~m.guest.map(alias).isin(hosts|{'','none','nan'})
    m['valid']=m[['NoSpeech','PoorAudioQuality','Music','Unsure']].max(axis=1)<2
    m['target']=good&m.valid
    return m
def eligible(m,a):
    p=m[m.target & m.ClipId.isin(a['ids'])].copy()
    if not len(p) or p.speaker_id.nunique()!=1:return p.iloc[:0]
    idx=dict(zip(a['ids'],range(len(a['ids']))))
    p['i']=p.ClipId.map(idx);p['pcm']=a['hashes'][p.i]
    return p.sort_values('Start').drop_duplicates('pcm').reset_index(drop=True)
def modelpath(name):
    p=Path(os.getenv('MODEL_PATH',str(D)))/name;p.mkdir(parents=True,exist_ok=True)
    if name=='wavlm':
        specs={'config.json':'fea6df1c2700a3954fc07e70588aecc9055eeb28db2ff57151a2db0d19180ed4','pytorch_model.bin':'3bb273a6ace99408b50cfc81afdbb7ef2de02da2eab0234e18db608ce692fe51'};repo='microsoft/wavlm-base-plus'
    elif name=='whisper':
        specs={k.split('/')[1]:v for k,v in HASH.items() if k.startswith('whisper/')};repo='openai/whisper-tiny.en'
    else:raise ValueError(name)
    for f,h in specs.items():get('https://huggingface.co/'+repo+'/resolve/main/'+f,p/f,h)
    return p
def network(device):
    from transformers import AutoModel
    model,info=AutoModel.from_pretrained(modelpath('wavlm'),local_files_only=True,attn_implementation='eager',output_loading_info=True)
    if info['missing_keys'] or info['mismatched_keys']:raise ValueError(info)
    return model.eval().requires_grad_(False).to(device)
def encode(net,x,device):
    import torch
    x=x.astype('f')/32768
    x=(x-x.mean(1,keepdims=True))/np.sqrt(x.var(1,keepdims=True)+1e-7)
    with torch.inference_mode():
        h=net(torch.from_numpy(x).to(device),output_hidden_states=True).hidden_states
        return torch.stack([t.mean(1) for t in h],1).cpu().numpy()
def main(watch=False):
    import torch
    torch.set_num_threads(int(os.getenv('THREADS','6')))
    dev='cuda' if torch.cuda.is_available() else 'cpu'
    print(torch.__version__,dev,torch.get_num_threads(),flush=True)
    net=network(dev)
    meta_by=dict(list(meta().groupby('episode')))
    src=None if watch else set(json.loads((R/'sources.json').read_text()))
    seen=set();n=0;start=time.time()
    while True:
        later=False
        for path in sorted((D/'pcm').glob('*.npz')):
            k=path.stem
            if k not in meta_by or k in seen or (src is not None and k not in src):continue
            seen.add(k)
            out=D/'hidden'/(k+'.npz')
            with np.load(path) as a:
                p=eligible(meta_by[k],a)
                if not len(p):continue
                if out.exists():
                    with np.load(out) as z:
                        if list(z['pcm'])==list(p.pcm):continue
                x=a['x'][p.i]
            z=np.concatenate([encode(net,x[j:j+8],dev) for j in range(0,len(x),8)])
            assert np.isfinite(z).all() and z.shape==(len(x),13,768)
            tmp=out.with_suffix('.tmp.npz')
            np.savez(tmp,pcm=np.array(p.pcm.tolist()),z=z)
            tmp.replace(out);n+=len(x)
            print(k,n,round(time.time()-start,1),flush=True)
        if not watch:break
        if (D/'finished').exists():
            if all(p.stem in seen for p in (D/'pcm').glob('*.npz')):break
        time.sleep(2)
if __name__=='__main__':main('--watch' in sys.argv)
