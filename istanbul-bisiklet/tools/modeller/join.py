# bk/* -> data/models.json, models-pack.json, data/img
import base64,json,glob,os,shutil,sys
S,O=sys.argv[1],sys.argv[2];os.makedirs(O+'/img',exist_ok=True);M={};off=0;out=bytearray()
for f in sorted(glob.glob(S+'/*.json')):
    n=os.path.basename(f)[:-5];j=json.load(open(f));b=open(S+'/'+n+'.part','rb').read();j['o']=off;off+=len(b);out+=b;M[n]=j
    if j.get('img'): shutil.copy(S+'/'+j['img'],O+'/img/'+j['img'])
json.dump(M,open(O+'/models.json','w'),separators=(',',':'));print(len(M),off,os.path.getsize(O+'/models.json'))
json.dump({'data':base64.b64encode(out).decode()},open(O+'/models-pack.json','w'))
