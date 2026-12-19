"""Export the English greedy browser decoder for 3s input windows. Static 30s mel padding."""
import sys,torch,onnx,struct,hashlib,json,math
from pathlib import Path
from torch import nn
from transformers import WhisperForConditionalGeneration,WhisperFeatureExtractor
torch.set_num_threads(2)
root=Path(sys.argv[1]);dest=Path(sys.argv[2])
net=WhisperForConditionalGeneration.from_pretrained(root,local_files_only=True,attn_implementation='eager').eval()
class Encoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.enc=net.model.encoder
        self.cross=nn.ModuleList([l.encoder_attn for l in net.model.decoder.layers])
        a=torch.arange(201,dtype=torch.double)[:,None]*torch.arange(400,dtype=torch.double)[None,:]*2*math.pi/400
        self.register_buffer('fourier',(torch.cat([torch.cos(a),torch.sin(a)])*torch.hann_window(400)).float().T.contiguous())
        self.register_buffer('bank',torch.tensor(WhisperFeatureExtractor.from_pretrained(root).mel_filters).float())
    def forward(self,audio):
        x=torch.cat([audio[:,1:201].flip(1),audio,torch.zeros(1,400)],1)
        f=x.unfold(1,400,160)@self.fourier
        mel=(f[:,:,:201]**2+f[:,:,201:]**2)@self.bank
        log=torch.log(mel.clamp(min=1e-10))/math.log(10)
        u=torch.cat([log,torch.full((1,3000-302,80),-10.)],1)
        x=(torch.maximum(u,log.max()-8)+4)/4
        y=self.enc(x.transpose(1,2),return_dict=False)[0]
        return torch.stack([torch.stack([a.k_proj(y),a.v_proj(y)]) for a in self.cross])[:,:,0]
class Decoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.dec=net.model.decoder
        from safetensors.torch import load_file
        path=Path(__file__).with_name('verbatim')/'adapter.safetensors'
        state=load_file(path)
        for k,v in state.items():self.register_buffer(k.replace('.','_'),v)
    def attend(self,a,x,key=None,mask=None):
        def heads(v):return v.reshape(-1,8,64).transpose(0,1)
        q=heads(a.q_proj(x))*.125
        k,v=(a.k_proj(x),a.v_proj(x)) if key is None else (key[0],key[1])
        w=q@heads(k).transpose(1,2)
        if mask is not None:w=w+mask
        return a.out_proj((torch.softmax(w,-1)@heads(v)).transpose(0,1).reshape(-1,512))
    def forward(self,tokens,kv,adapt):
        n=tokens.shape[0]
        x=self.dec.embed_tokens(tokens)+self.dec.embed_positions.weight[:n]
        mask=torch.triu(torch.full((n,n),-1e4),1)
        for i,l in enumerate(self.dec.layers):
            x=x+self.attend(l.self_attn,l.self_attn_layer_norm(x),mask=mask)
            x=x+self.attend(l.encoder_attn,l.encoder_attn_layer_norm(x),kv[i])
            x=x+l.fc2(torch.nn.functional.gelu(l.fc1(l.final_layer_norm(x))))
        h=self.dec.layer_norm(x[-1])
        a=torch.nn.functional.linear((h/4).tanh(),self.down_weight,self.down_bias).tanh()
        delta=4*torch.nn.functional.linear(a,self.up_weight,self.up_bias)
        return (h+adapt*delta)@self.dec.embed_tokens.weight.T
src=root/'model.safetensors'
idx={}
with src.open('rb') as f:
    n=struct.unpack('<Q',f.read(8))[0];meta=json.loads(f.read(n))
    for r in meta.values():
        if 'data_offsets' not in r:continue
        a,b=r['data_offsets'];f.seek(8+n+a)
        idx[hashlib.sha256(f.read(b-a)).digest()]=8+n+a
for name,m,x,ins,outs,dyn in [('listen',Encoder(),(torch.randn(1,48000),),['audio'],['kv'],{}),('decode',Decoder(),(torch.LongTensor([50258,50259,50359,50363]),torch.randn(6,2,1500,512),torch.ones(1)),['tokens','kv','adapt'],['scores'],{'tokens':{0:'length'}})]:
    p=dest/(name+'.onnx')
    torch.onnx.export(m.eval(),x,p,opset_version=17,input_names=ins,output_names=outs,dynamic_axes=dyn,do_constant_folding=False)
    graph=onnx.load(p)
    for w in graph.graph.initializer:
        if len(w.raw_data)<20000:continue
        k=hashlib.sha256(w.raw_data).digest()
        if k in idx:
            onnx.external_data_helper.set_external_data(w,'whisper.bin',offset=idx[k],length=len(w.raw_data));w.ClearField('raw_data')
        else:print('kept',w.name,len(w.raw_data))
    p.write_bytes(graph.SerializeToString())
    print(name,p.stat().st_size,flush=True)
vocab=json.loads((root/'vocab.json').read_text())
from transformers.models.gpt2.tokenization_gpt2 import bytes_to_unicode
decode={v:k for k,v in bytes_to_unicode().items()}
lex=['']*50257
for s,i in vocab.items():
    if i<50257:lex[i]=bytes(decode[c] for c in s).decode('utf-8',errors='replace')
g=json.loads((root/'generation_config.json').read_text())
(dest/'vocab.json').write_text(json.dumps(dict(lex=lex,skip=g['suppress_tokens'])))
