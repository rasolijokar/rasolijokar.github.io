"""Export the frozen V3 model. Use the pinned public PyTorch checkpoint as raw external tensor bytes."""
from features import *
import torch,onnx,struct,zipfile
from torch import nn
torch.set_num_threads(2)
net=network('cpu')
dest=Path(sys.argv[1]);dest.mkdir(exist_ok=True,parents=True)
class Detector(nn.Module):
    def __init__(self):
        super().__init__()
        self.net=net
        with np.load(R/'model/mixed.npz') as q:
            for k in ['layer','weight','bias','mean','scale']:
                self.register_buffer(k,torch.tensor(q[k]).float())
    def forward(self,x):
        x=x-x.mean(1,keepdim=True)
        x=x/torch.sqrt((x*x).mean(1,keepdim=True)+1e-7)
        h=self.net(x,output_hidden_states=True).hidden_states
        z=(torch.stack([v.mean(1) for v in h],1)-self.mean)/self.scale
        scores=torch.stack([torch.nn.functional.linear((z*self.layer[i][None,:,None]).sum(1),self.weight[i],self.bias[i]) for i in range(3)]).mean(0)
        return torch.sigmoid(scores[:,:5])
tmp=D/'web.onnx'
torch.onnx.export(Detector().eval(),(torch.randn(1,48000),),tmp,input_names=['audio'],output_names=['events'],opset_version=17,do_constant_folding=False)
print(tmp.stat().st_size,flush=True)
src=modelpath('wavlm')/'pytorch_model.bin';idx={}
with zipfile.ZipFile(src) as z,src.open('rb') as f:
    for ent in z.infolist():
        if ent.compress_type or ent.file_size<30000:continue
        f.seek(ent.header_offset+26)
        a,b=struct.unpack('<HH',f.read(4));offset=f.tell()+a+b
        idx[hashlib.sha256(z.read(ent)).digest()]=offset
model=onnx.load(tmp);mapped=0
for w in model.graph.initializer:
    if len(w.raw_data)<30000:continue
    k=hashlib.sha256(w.raw_data).digest()
    if k in idx:
        onnx.external_data_helper.set_external_data(w,'weights.bin',offset=idx[k],length=len(w.raw_data))
        w.ClearField('raw_data');mapped+=1
    else:print(w.name,len(w.raw_data))
print('External initializers',mapped)
(dest/'speech.onnx').write_bytes(model.SerializeToString())
print((dest/'speech.onnx').stat().st_size)
