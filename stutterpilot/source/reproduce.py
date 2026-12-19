"""One fresh run per working directory. Keep private results out of the source tree."""
import os,sys,subprocess
from pathlib import Path
R=Path(__file__).resolve().parent
D=Path(os.environ.get('STUTTER_WORK','local_data')).resolve()
def call(*args):
    subprocess.run([sys.executable,'-u',*map(str,args)],check=True,cwd=R)
if __name__=='__main__':
    os.environ.update(STUTTER_WORK=str(D),OPENBLAS_NUM_THREADS='1',TOKENIZERS_PARALLELISM='false')
    if (D/'run'/'TEST_STARTED').exists():raise SystemExit('This run already opened its test set. Inspect saved outputs.')
    call('-m','unittest','discover','-s','tests','-v')
    call('acquire.py')
    call('rebuild_split.py')
    call('partition.py')
    call('features.py')
    call('preflight.py')
    call('whisper_run.py')
    call('asr_audit.py')
    if not (D/'run'/'seal.json').exists():call('fit.py')
    call('evaluate.py')
    print('Study complete. Keep audio, transcripts, IDs and row predictions local.')
