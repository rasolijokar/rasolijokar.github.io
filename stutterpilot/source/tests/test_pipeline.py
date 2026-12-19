"""Synthetic data only. No test media or held-out results involved."""
import sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from evaluate import *
from asr_audit import assess

class Checks(unittest.TestCase):
    def test_votes(self):
        a,b=vote_pairs(np.arange(4))
        np.testing.assert_allclose(a,[1,1/3,1/3,1])
        np.testing.assert_allclose(b,[0,0,1/3,1])
        h=human([0,1,2,3],np.arange(4),[0,0,1,1])
        self.assertAlmostEqual(h['human_pair'][0],2/3)
        self.assertAlmostEqual(h['model_human'][0],5/6)
        self.assertAlmostEqual(h['human_positive'][0],2/3)
        self.assertAlmostEqual(h['model_positive'][0],5/6)
    def test_f1(self):
        a=np.array([[1,0],[0,1],[1,1]])
        b=np.array([[1,0],[1,0],[1,1]])
        f=f1draw(a,b,['abc','abc','x'])
        self.assertEqual(f.shape,(10001,3))
        np.testing.assert_allclose(f[0],[.8,2/3,(.8+2/3)/2])
        self.assertTrue(np.all(np.isin(f[:,0],[.8,2/3,1.])))
    def test_icc(self):
        a=np.array([1.,4.,2.,17.,9.]);b=np.array([2.,6.,1.,8.,7.])
        self.assertAlmostEqual(agreement(a,a)['ICC_A1'][0],1)
        ref=agreement(a,b);self.assertAlmostEqual(ref['bias'][0],(b-a).mean())
        # Compute ANOVA mean squares directly with no covariance shortcuts.
        m=np.column_stack((a,b));n=len(m)
        mr=2*m.mean(1).var(ddof=1);mc=n*m.mean(0).var(ddof=1)
        residual=m-m.mean(1,keepdims=True)-m.mean(0)+m.mean()
        me=(residual**2).sum()/(n-1)
        self.assertAlmostEqual(ref['ICC_A1'][0],(mr-me)/(mr+me+2*(mc-me)/n))
        self.assertAlmostEqual(ref['upper'][0],(b-a).mean()+1.96*(b-a).std(ddof=1))
        self.assertIsNone(agreement(np.ones(5),np.ones(5))['ICC_A1'][0])
    def test_asr(self):
        def check(a,b,t,v):
            r=assess(a,b,t)
            self.assertEqual([r['lost'],r['certain_deletion']],v)
        check('go go now','Go, go NOW!','repeat',[0,0])
        check('go go now','go now','repeat',[1,1])
        check('I am I am ready','I am ready','repeat',[1,0])
        check('I go go now','I know go now','repeat',[1,0])
        check('go go go','go go','repeat',[0,0])
        check('hello um','hello uh','filler',[0,0])
        check('um hello','hello','filler',[1,1])
        check('um hello','some hello','filler',[1,0])
        self.assertIsNone(assess('you know what','what','filler'))
    def test_model(self):
        torch.set_num_threads(1)
        rng=np.random.default_rng(31)
        x=rng.normal(size=(96,13,768)).astype('f')
        y=rng.integers(0,2,(96,6)).astype('f')
        for mix in [True,False]:
            (a,w,b),h=fit_one(torch.tensor(x[:64]),torch.tensor(y[:64]),torch.tensor(x[64:]),y[64:],17,mix)
            self.assertEqual(np.argmax(h['path'])+1,h['epoch'])
            self.assertAlmostEqual(float(a.sum()),1,places=5)
            self.assertTrue((a>=0).all())
            self.assertEqual(w.shape,(6,768))
    def test_end_to_end_metrics(self):
        rng=np.random.default_rng(81);n=80
        m=pd.DataFrame(rng.integers(0,4,(n,5)),columns=L)
        m['episode']=np.repeat(list('abcdefgh'),10);m['pid']=m.episode
        m['gender']=np.repeat(list('fm'),40);m['clip']=np.arange(n)
        p=rng.random((n,5));r=rng.random(n);c=np.full(5,.5)
        with tempfile.TemporaryDirectory() as tmp:
            out=Path(tmp)/'results';out.mkdir()
            report(m,{'mixed':(p,r,c),'last':(p,r,c),'all_positive':(np.ones_like(p),r,c)},out)
            self.assertEqual(len(pd.read_csv(out/'detection.csv')),54)
            self.assertEqual(json.loads((out/'agreement.json').read_text())['8']['n'],8)
if __name__=='__main__':unittest.main()
