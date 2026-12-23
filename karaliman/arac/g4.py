import numpy as np
def comps(V,n):
    p=np.arange(n)
    def f(x):
        while p[x]!=x: p[x]=p[p[x]];x=p[x]
        return x
    for a,b,c in V.tolist():
        a,b,c=f(a),f(b),f(c);p[b]=a;p[f(c)]=f(a)
    return np.array([f(i) for i in range(n)])
