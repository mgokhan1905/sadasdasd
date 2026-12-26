import ncnn,numpy as np,sys,time,os
from PIL import Image
D='sr/x/realesrgan_ncnn_py/models/'
class SR:
    def __init__(s,m='realesrgan-x4plus',th=2):
        s.n=ncnn.Net();s.n.opt.num_threads=th;s.n.opt.use_vulkan_compute=False;s.n.opt.use_fp16_packed=False;s.n.opt.use_fp16_storage=False;s.n.opt.use_fp16_arithmetic=False;s.n.opt.use_bf16_storage=False;s.n.load_param(D+m+'.param');s.n.load_model(D+m+'.bin')
    def tile(s,a):
        b=np.ascontiguousarray(a.transpose(2,0,1).astype(np.float32)/255);m=ncnn.Mat(b).clone();ex=s.n.create_extractor();ex.input('data',m);_,o=ex.extract('output');return np.clip(np.array(o).transpose(1,2,0)*255,0,255)
    def run(s,im,T=128,P=8):
        a=np.asarray(im.convert('RGB'));H,W=a.shape[:2];p=np.pad(a,((P,P),(P,P),(0,0)),'reflect');o=np.zeros((H*4,W*4,3),np.uint8)
        for y in range(0,H,T):
            for x in range(0,W,T):
                h,w=min(T,H-y),min(T,W-x);r=s.tile(p[y:y+h+2*P,x:x+w+2*P]);o[y*4:(y+h)*4,x*4:(x+w)*4]=r[P*4:(P+h)*4,P*4:(P+w)*4]
        return Image.fromarray(o)
