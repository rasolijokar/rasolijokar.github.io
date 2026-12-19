"""Read SEP metadata, fetch unmodified public episodes and cache only valid 3s PCM."""
from pathlib import Path
import concurrent.futures as cf,hashlib,os,json,csv,sys,subprocess,threading
import numpy as np,requests
R=Path(__file__).resolve().parent
D=Path(os.environ.get("STUTTER_WORK","local_data")).resolve()
for sub in ['media','pcm','meta','hidden','asr']:(D/sub).mkdir(parents=True,exist_ok=True)
HASH=json.loads((R/'hashes.json').read_text())
def sha(p):
    with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def get(url,p,h=None):
    if p.is_file() and (not h or sha(p)==h):return
    tmp=p.with_suffix('.partial')
    try:
        with requests.get(url,stream=True,timeout=(10,55)) as res:
            res.raise_for_status()
            with tmp.open('wb') as f:
                for b in res.iter_content(262144):
                    f.write(b)
                    if f.tell()>600_000_000:raise ValueError('oversize')
        if h and sha(tmp)!=h:raise ValueError('source changed '+p.name)
        tmp.replace(p)
    finally:tmp.unlink(missing_ok=True)
def metadata():
    for name in ['ext_clips.csv','ext_episodes.csv']:
        get('https://raw.githubusercontent.com/th-nuernberg/ml-stuttering-events-dataset-extended/main/SEP-28k-Extended_'+name[4:],D/'meta'/name,HASH[name])
def key(r):return r['Show']+'_'+r['EpId']
def rows(name):
    with (D/'meta'/('ext_'+name+'.csv')).open() as f:return list(csv.DictReader(f,skipinitialspace=True))
def urls(url):
    u=url.replace('http://','https://')
    opt=[u.replace('stutterrockstar.files.wordpress.com/','stutterrockstar.com/wp-content/uploads/').replace('https://media.blubrry.com/stuttertalk/','https://'),u]
    if 'feedproxy.google.com/~r/StutteringIsCool/' in u:
        opt.insert(0,'https://stutteringiscool.com/sound/'+u.split('/')[-1])
    if 'libsyn' in u:opt.append(u.split('?')[0].replace('/secure/','/'))
    return list(dict.fromkeys(opt))
sema=threading.Semaphore(3)
def process(task):
    r,clips,locked=task
    k=key(r); dest=D/'pcm'/(k+'.npz')
    if dest.exists():
        with np.load(dest) as a:
            if not locked or str(a['source'])==locked:return 'cached',k,len(a['x'])
        raise ValueError(k+' changed cache')
    p=D/'media'/(k+'.mp3')
    dirs=os.environ.get('MEDIA_PATH','').split(os.pathsep)
    opt=[Path(d)/p.name for d in dirs if d and (Path(d)/p.name).exists()]+urls(r['url'].strip())
    error=''
    for u in opt:
        try:
            if isinstance(u,Path):file=u
            else:
                get(u,p,locked);file=p
            if file.stat().st_size<10240:raise ValueError('small')
            s=sha(file)
            if locked and s!=locked:raise ValueError('hash')
            with sema:
                raw=subprocess.check_output(['ffmpeg','-nostdin','-loglevel','error','-protocol_whitelist','file,pipe','-threads','1','-i',str(file),'-ac','1','-ar','16000','-f','s16le','pipe:1'],stderr=subprocess.DEVNULL,timeout=130)
                x=np.frombuffer(raw,'<i2')
                chosen=[];ids=[];hashes=[]
                for a in clips:
                    b,e=int(a['Start']),int(a['Stop'])
                    if b<0 or e>len(x) or e-b!=48000 or x[b:e].std()<1:continue
                    chosen.append(x[b:e]);ids.append(int(a['ClipId']));hashes.append(hashlib.sha256(x[b:e]).hexdigest())
                if not ids:raise ValueError('empty')
                tmp=dest.with_suffix('.tmp.npz')
                np.savez(tmp,x=np.stack(chosen),ids=ids,hashes=hashes,source=s,samples=len(x))
                tmp.replace(dest)
                del x,raw,chosen
            return 'ok',k,len(ids)
        except Exception as ex:error=type(ex).__name__+' '+str(ex).split(' for url')[0][:44]
        finally:p.unlink(missing_ok=True)
    return 'missing',k,error
def main(locked):
    metadata()
    ref=json.loads((R/'sources.json').read_text()) if locked else {}
    clips={}
    for a in rows('clips'):clips.setdefault(key(a),[]).append(a)
    tasks=[(r,clips[key(r)],ref.get(key(r))) for r in rows('episodes') if not locked or key(r) in ref]
    tasks.sort(key=lambda a:hashlib.sha256(key(a[0]).encode()).hexdigest())
    with cf.ThreadPoolExecutor(int(os.getenv('FETCH_THREADS','5'))) as pool:
        for f in cf.as_completed([pool.submit(process,t) for t in tasks]):print(*f.result(),flush=True)
    if locked and any(not (D/'pcm'/(k+'.npz')).exists() for k in ref):raise RuntimeError("Missing locked episode. Retry before fitting.")
if __name__=='__main__':main('--discover' not in sys.argv)
