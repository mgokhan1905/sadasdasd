import json,sys
from PIL import Image,ImageDraw
G=json.load(open('gl/ok.json'));Y=json.load(open('yf/ok.json'))
def p(k):return f"gl/im/{G[int(k[1:])][1]}.jpg" if k[0]=='g' else f"yf/im/{Y[int(k[1:])]['id']}.jpg"
if __name__=='__main__':
    out,W,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);L=sys.argv[4:];r=[]
    for i in range(0,len(L),n):
        ims=[];
        for k in L[i:i+n]:
            im=Image.open(p(k)).convert('RGB');s=im.size;im.thumbnail((W//n,W//n));ImageDraw.Draw(im).text((4,4),f'{k} {s}',fill=(255,0,0));ims.append(im)
        o=Image.new('RGB',(W,max(a.height for a in ims)));[o.paste(a,(j*(W//n),0)) for j,a in enumerate(ims)];r.append(o)
    o=Image.new('RGB',(W,sum(a.height for a in r)));y=0
    for a in r:o.paste(a,(0,y));y+=a.height
    o.save(out)
