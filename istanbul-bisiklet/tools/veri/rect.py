import sys
from fac import F
import cv2,numpy as np,os
N=1024
def rect(ad,q,n=N):
    x0,y0,z=map(int,open(f'fac/{ad}.txt').read().split());im=cv2.imread(f'fac/{ad}.png')
    a=np.float32([((x-x0)*z,(y-y0)*z) for x,y in q]);b=np.float32([(0,0),(n,0),(n,n),(0,n)])
    return cv2.warpPerspective(im,cv2.getPerspectiveTransform(a,b),(n,n),flags=cv2.INTER_AREA if 0 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
if __name__=='__main__':
    L=[f for f in F if os.path.exists(f'fac/{f[0]}.txt') and (len(sys.argv)<3 or f[0] in sys.argv[2:])];T=300;C=6;R=-(-len(L)//C);o=np.zeros((R*T,C*T,3),np.uint8)
    for i,f in enumerate(L):
        r=cv2.resize(rect(f[0],f[2]),(T-4,T-4),interpolation=cv2.INTER_AREA);cv2.putText(r,f[0]+f' {f[3]}',(5,18),0,.55,(0,0,255),2);y,x=i//C*T,i%C*T;o[y:y+T-4,x:x+T-4]=r
    cv2.imwrite(sys.argv[1],o)
