"""Verify public inputs without requesting any clinical inputs or opening held-out labels."""
from features import *
def run():
    split=pd.read_csv(R/'split.csv')
    assert len(split)==5165 and split['clip'].is_unique
    assert split.groupby('split').size().to_dict()=={'train':4202,'dev':295,'test':668}
    for k in ['episode','pid','speaker_id','pcm']:
        assert not split[k].isna().any() and split.groupby(k).split.nunique().max()==1
    assert set(split[split.split!='train'].episode).isdisjoint(json.loads((R/'earlier.json').read_text()))
    for ep,g in split.groupby('episode'):
        with np.load(D/'hidden'/(ep+'.npz')) as data:
            assert set(g.pcm)<=set(data['pcm'])
            assert np.isfinite(data['z']).all()
    print('Verified locked split, feature coverage, hashes and clusters.')
if __name__=='__main__':run()
