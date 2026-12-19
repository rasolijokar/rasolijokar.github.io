"""Reproduce this ASR add-on, leaving the V3 detector unchanged."""
import os,sys,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
os.chdir(root)
os.environ.update(PYTHONPATH=str(root),OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',TOKENIZERS_PARALLELISM='false')
data=Path(os.getenv('STUTTER_WORK','local_data')).resolve()
if not __debug__ or (data/'verbatim/paired.lock').exists():
    raise SystemExit('Choose a fresh work directory and enable assertions.')
def call(script):
    subprocess.run([sys.executable,'-u',script],check=True)
if not Path(os.getenv('VERBATIM_SPLIT',root/'split.csv')).exists():
    call('acquire.py')
    call('rebuild_split.py')
else:
    subprocess.run([sys.executable,'-c','from acquire import metadata; metadata()'],check=True)
for script in ['prepare.py','fit_adapter.py','compare.py']:
    call('verbatim/'+script)
print('Aggregate results',data/'verbatim/comparison.json')
