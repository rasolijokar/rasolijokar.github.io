"""Synthetic unit tests only. From the project root run PYTHONPATH=. python verbatim/test_asr.py"""
from compare import *
import unittest
class Tests(unittest.TestCase):
    def test_identity(self):
        a=Adapter()
        x=torch.randn(4,512)
        assert torch.equal(x,a(x))
        assert sum(p.numel() for p in a.parameters())==16912
    def test_edits(self):
        assert distance(tokens('we we uh can'),tokens('we can'))==2
        assert distance([],['hello'])==1
        assert distance(['one'],['two'])==1
    def test_summary(self):
        frame=pd.DataFrame([dict(episode='a',ref='I I um',base='I',adapted='I I um'),dict(episode='b',ref='she',base='uh she she',adapted='she')])
        s=summarize(frame)
        assert s['wer']['n']==4 and s['wer']['delta'][0]==-1
        for k in ['filler','repeat']:
            assert s[k+'_kept']['delta'][0]==1 and s[k+'_extra']['delta'][0]==-1
            assert s[k+'_deletion']['base_count']==1
if __name__=='__main__':unittest.main()
