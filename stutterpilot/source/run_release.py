"""From a fresh checkout: python run_release.py. See README for the pinned environment."""
from pathlib import Path
import os,sys,subprocess
def main():
    base=Path(__file__).resolve().parent
    os.chdir(base)
    data=Path(os.getenv('STUTTER_WORK','local_data')).resolve()
    os.environ.update(STUTTER_WORK=str(data),OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',TOKENIZERS_PARALLELISM='false')
    if not __debug__ or (data/'run/TEST_STARTED').exists():raise SystemExit('Use a clean work folder, with assertions enabled. Do not reopen a test run.')
    for script in ['reproduce.py','extra.py','whisper_pair.py','freeze.py','figures_release.py']:
        subprocess.run([sys.executable,'-u',script],check=True)
    print('Aggregate outputs:',data/'extension')
if __name__=='__main__':main()
