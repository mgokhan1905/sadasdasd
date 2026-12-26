import os,sys,time,pyarrow as pa, pyarrow.fs as fs, pyarrow.parquet as pq, pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse
p=os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
fs.initialize_s3(**({'tls_ca_file_path':os.environ['SSL_CERT_FILE']} if os.environ.get('SSL_CERT_FILE') else {})) if 'tls_ca_file_path' in (fs.initialize_s3.__doc__ or '') else None
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=p,**({'tls_ca_file_path':os.environ['SSL_CERT_FILE']} if os.environ.get('SSL_CERT_FILE') else {}))
R='overturemaps-us-west-2/release/2026-12-16.0/'
W,S,E,N=28.962,41.012,28.992,41.034
def one(path):
    for a in range(4):
        try:
            f=pq.ParquetFile(s3.open_input_file(path)); m=f.metadata
            names=[m.row_group(0).column(i).path_in_schema for i in range(m.num_columns)]
            ix={k:names.index('bbox.'+k) for k in('xmin','xmax','ymin','ymax')}
            g=[]
            for r in range(m.num_row_groups):
                rg=m.row_group(r); st=lambda k:rg.column(ix[k]).statistics
                if st('xmin').min<=E and st('xmax').max>=W and st('ymin').min<=N and st('ymax').max>=S: g.append(r)
            if not g: return None
            t=f.read_row_groups(g); b=t['bbox'].combine_chunks()
            q=lambda k:pc.struct_field(b,k)
            return t.filter(pc.and_(pc.and_(pc.less_equal(q('xmin'),E),pc.greater_equal(q('xmax'),W)),pc.and_(pc.less_equal(q('ymin'),N),pc.greater_equal(q('ymax'),S))))
        except Exception as e: err=e; time.sleep(1+a)
    print('FAIL',path,err); return None
for th,ty in [('transportation','segment'),('base','water'),('base','land'),('base','land_use'),('base','infrastructure'),('places','place'),('buildings','building'),('buildings','building_part')]:
    t0=time.time()
    fl=[i.path for i in s3.get_file_info(fs.FileSelector(R+f'theme={th}/type={ty}/'))]
    with ThreadPoolExecutor(24) as ex: rs=[r for r in ex.map(one,fl) if r is not None and r.num_rows]
    t=pa.concat_tables(rs,promote_options='default'); pq.write_table(t,f'{sys.argv[1]}/{ty}.parquet')
    print(ty,len(fl),t.num_rows,round(time.time()-t0),flush=True)
