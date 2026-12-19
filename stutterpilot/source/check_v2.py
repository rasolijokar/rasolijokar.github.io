"""Independent consistency audit. Only reads CSV, JSON and raw weight bytes in the input ZIP."""
import sys,zipfile,json,io,hashlib
import pandas as pd,numpy as np
from sklearn.metrics import f1_score
def run(path):
    z=zipfile.ZipFile(path)
    assert z.testzip() is None
    get=lambda k:json.loads(z.read(k))
    read=lambda k:pd.read_csv(io.BytesIO(z.read(k)))
    sha=lambda k:hashlib.sha256(z.read(k)).hexdigest()
    r=get('runtime.json');m=read('manifest.csv');t=read('predictions.csv');res=get('results.json')
    assert sha('manifest.csv')==r['manifest']
    assert r['device']=='cuda' and r['hardware']=='Tesla T4'
    print('Device',r['device'],r['hardware'],r['torch'])
    for key in ['clip','pcm_hash','speaker_id','group_id','episode']:
        assert m.groupby(key).split.nunique().max()==1 and m[key].notna().all()
    assert m.groupby('split').size().to_dict()==dict(train=1068,dev=440,test=460)
    print(m.groupby('split').agg({'clip':'size','speaker_id':'nunique'}))
    assert t['clip'].tolist()==m.loc[m.split=='test','clip'].tolist()
    L=['Block','Prolongation','SoundRep','WordRep','Interjection']
    y=m.loc[m.split=='test',L].values
    assert np.array_equal(y,t[L])
    seeds=[];ph=[]
    for n in [17,42,97]:
        history=get(f'history_{n}.json')
        assert sha(f'top_{n}.safetensors')==history['weights_sha256']
        assert max(history['history'],key=lambda h:h['dev_macro_F1'])['epoch']==history['selected_epoch']
        p=t[[f'tuned_{n}_'+k for k in L]].values
        seeds.append(f1_score(y,p>=.5,average='macro'));ph.append(p)
        assert abs(seeds[-1]-res['tuned_'+str(n)]['macro_F1'])<1e-8
    print('Seeds',seeds,'mean',np.mean(seeds),'sample SD',np.std(seeds,ddof=1))
    np.testing.assert_allclose([np.mean(seeds),np.std(seeds,ddof=1)],[res['summary']['seed_mean'],res['summary']['seed_sd']])
    for method in ['rules','mfcc','frozen/base','frozen/hubert','frozen/wavlm']:
        b=read(method+'/test/predictions.csv')
        assert b['clip'].tolist()==t['clip'].tolist() and np.array_equal(b[L],y)
        q=b[['p_'+k for k in L]].values
        if method=='rules':np.testing.assert_allclose(q,np.mean(ph,0),atol=2e-7)
        for key,cuts in get(method+'/thresholds.json').items():
            score=f1_score(y,q>=cuts,average='macro')
            assert abs(score-get(method+'/test/metrics.json')[key]['macro_f1'])<1e-8
            if key=='fixed':print(method,round(score,6))
if __name__=='__main__':run(sys.argv[1])
