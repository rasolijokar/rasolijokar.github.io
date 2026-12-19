from pathlib import Path
import subprocess,json,io,wave,numpy as np
out=Path(__file__).resolve().parent
lines=['I, I was on my way to the station.','It was, um, a little early.','The sky was still dark outside.','We could, we could hear the train.','And, uh, the doors opened.']
xs=[]
for s in lines:
 x=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-f','lavfi','-i',"flite=text='"+s+"':voice=slt",'-ac','1','-ar','16000','-f','s16le','-']),'<i2')
 print(s,len(x))
 assert len(x)<48000
 xs.append(np.pad(x,(1200,48000-1200-len(x))))
with wave.open(str(out/'sample.wav'),'wb') as w:
 w.setparams((1,2,16000,0,'NONE',''));w.writeframes(np.concatenate(xs).astype('<i2').tobytes())
(out/'script.json').write_text(json.dumps(lines))
