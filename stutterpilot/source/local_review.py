"""Use the frozen research model on permitted local speech. No audio upload. Needs cached base models."""
import argparse
from features import *
from fit import predict
from whisper_run import whisper,decode
def openfile(path):
    x=subprocess.check_output(['ffmpeg','-nostdin','-loglevel','error','-protocol_whitelist','file,pipe','-i',str(Path(path).resolve()),'-ar','16000','-ac','1','-f','s16le','pipe:1'])
    return np.frombuffer(x,dtype='<i2')
def detect(x,net,device,head):
    if len(x)<48000:raise ValueError('Recording shorter than 3 s')
    n=len(x)//48000;chunks=x[:48000*n].reshape(n,48000)
    z=np.vstack([encode(net,chunks[i:i+8],device) for i in range(0,n,8)])
    p,risk=predict(z,head)
    t=pd.DataFrame(p,columns=L)
    t['start_s']=3*np.arange(n);t['end_s']=t.start_s+3
    t['near_silent']=chunks.std(1)<1
    t['flags']=[' | '.join(k for k,v in zip(L,r) if v) for r in (p>=head['threshold'])]
    t['clip_risk']=risk
    return t
def run(file,out,weights,transcribe):
    import torch
    torch.set_num_threads(3)
    device='cuda' if torch.cuda.is_available() else 'cpu'
    x=openfile(file)
    with np.load(weights) as w:t=detect(x,network(device),device,w)
    if transcribe:
        proc,net=whisper(device)
        h=[a.astype('f')/32768 for a in x[:len(t)*48000].reshape(-1,48000)]
        t['draft']=[s.strip() for i in range(0,len(h),12) for s in decode(proc,net,h[i:i+12],device)]
    print('Full windows',len(t),'trailing seconds omitted',len(x)%48000/16000)
    print('Research only. Review all speech and silent intervals. Clip risk is not %SS.')
    out.parent.mkdir(parents=True,exist_ok=True)
    t.to_csv(out,index=False)
    return t
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('file',type=Path);parser.add_argument('out',type=Path)
    parser.add_argument('--weights',type=Path,default=R/'model/mixed.npz')
    parser.add_argument('--transcribe',action='store_true')
    opt=parser.parse_args();run(**vars(opt))
