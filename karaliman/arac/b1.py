from mh import *
def T(*L):
    p=BASE.copy()
    for n,w in L:
        i,d=tgt(n);p[i]+=d*w
    return p
