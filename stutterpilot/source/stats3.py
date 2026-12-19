"""Agreement, matched human comparisons, and cluster percentile intervals."""
import numpy as np,pandas as pd
B=10000
def resamples(n,seed=318):
    return np.random.default_rng(seed).multinomial(n,np.full(n,1./n),size=B)
def interval(x):
    valid=np.asarray(x)[np.isfinite(x)]
    if len(valid)<2:return [None,None,len(valid)]
    return [*np.percentile(valid,[2.5,97.5]).tolist(),len(valid)]
def divide(n,d):
    n,d=np.broadcast_arrays(n,d)
    return np.divide(n,d,where=d>1e-12,out=np.full_like(n,np.nan,dtype=float))
def measures(left,right,w):
    # Closed form of two-way absolute-agreement single-measure ICC for two columns.
    n=w.sum(1)
    def mean(z):return w@z/n
    d=right-left; mid=(left+right)/2
    def var(z):return np.maximum(0,(mean(z*z)-mean(z)**2)*n/(n-1))
    rows=2*var(mid);err=var(d)/2;cols=n*mean(d)**2/2
    icc=divide(rows-err,rows+err+2*(cols-err)/n)
    sd=np.sqrt(var(d))
    return dict(ICC_A1=icc,bias=mean(d),lower=mean(d)-1.96*sd,upper=mean(d)+1.96*sd,
                MAE=mean(np.abs(d)),reference_mean=mean(left),model_mean=mean(right))
def agreement(left,right):
    left,right=np.asarray(left,dtype=float),np.asarray(right,dtype=float)
    assert left.ndim==1 and left.shape==right.shape and np.isfinite([left,right]).all()
    n=len(left)
    if n<3:return {'n':n}
    a=measures(left,right,np.vstack([np.ones(n),resamples(n)]))
    return {'n':n,**{k:[float(s[0]) if np.isfinite(s[0]) else None,*interval(s[1:])] for k,s in a.items()}}
def cluster(vals,cluster):
    groups,ix=np.unique(np.asarray(cluster),return_inverse=True)
    a=np.zeros((len(groups),*vals.shape[1:]),dtype=float)
    np.add.at(a,ix,vals)
    return np.vstack([np.ones(len(groups)),resamples(len(groups))])@a
def f1draw(y,p,ep):
    y=np.asarray(y).astype(int);p=np.asarray(p).astype(int)
    a=cluster(np.column_stack([2*y*p,y+p,y]),ep)
    tp,den,support=np.split(a,3,axis=1)
    f=divide(tp,den)
    f[support==0]=np.nan
    return np.column_stack([f,f.mean(axis=1)])
def vote_pairs(k,pred=None):
    # Per-clip expected matches and joint positives for one uniform random rater pair.
    k=np.asarray(k,dtype=float);assert np.isin(k,[0,1,2,3]).all()
    return (k*(k-1)+(3-k)*(2-k))/6,k*(k-1)/6
def human(k,ep,pred=None):
    k=np.asarray(k,dtype=float);q=k/3;hh,pp=vote_pairs(k)
    a=[np.ones(len(q)),q,hh,pp]
    if pred is not None:
        p=np.asarray(pred,dtype=float)
        a.extend([p,p*q+(1-p)*(1-q),p*q])
    v=cluster(np.stack(a,axis=1),ep)
    v/=v[:,:1];h=v[:,1];chance=h*h+(1-h)**2
    results=dict(human_pair=v[:,2],human_positive=divide(v[:,3],h),fleiss_kappa=divide(v[:,2]-chance,1-chance))
    if pred is not None:
        m=v[:,4];exp=h*m+(1-h)*(1-m)
        results.update(model_human=v[:,5],model_positive=divide(2*v[:,6],h+m),
            model_kappa=divide(v[:,5]-exp,1-exp),paired_difference=v[:,5]-v[:,2])
    return {k:[float(x[0]) if np.isfinite(x[0]) else None,*interval(x[1:])] for k,x in results.items()}
