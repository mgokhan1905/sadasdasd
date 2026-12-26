# bk/* -> data/models.json, models.bin, data/img
import json,glob,os,shutil,sys
S,O=sys.argv[1],sys.argv[2];os.makedirs(O+'/img',exist_ok=True);M={};off=0;out=open(O+'/models.bin','wb')
for f in sorted(glob.glob(S+'/*.json')):
    n=os.path.basename(f)[:-5];j=json.load(open(f));b=open(S+'/'+n+'.part','rb').read();j['o']=off;off+=len(b);out.write(b);M[n]=j
    if j.get('img'): shutil.copy(S+'/'+j['img'],O+'/img/'+j['img'])
json.dump(M,open(O+'/models.json','w'),separators=(',',':'));print(len(M),off,os.path.getsize(O+'/models.json'))
