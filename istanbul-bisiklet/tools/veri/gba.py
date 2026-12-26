import pyarrow.parquet as pq,pyarrow.fs as fs,os,time,pyarrow as pa,shapely
p=os.environ.get('HTTPS_PROXY')
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=p,**({'tls_ca_file_path':os.environ['SSL_CERT_FILE']} if os.environ.get('SSL_CERT_FILE') else {}))
t=time.time();f=pq.ParquetFile(s3.open_input_file('us-west-2.opendata.source.coop/tge-labs/globalbuildingatlas-lod1/e025_n45_e030_n40.parquet'),pre_buffer=True)
print(f.schema_arrow.names,f.metadata.num_rows,f.metadata.num_row_groups)
m=f.metadata;nm=[m.row_group(0).column(i).path_in_schema for i in range(m.num_columns)];print(nm)
ix={k:[i for i,n in enumerate(nm) if n.endswith(k)] for k in('xmin','xmax','ymin','ymax')};print(ix)
if ix['xmin']:
    W,Q,E,N=28.962,41.012,28.992,41.034;g=[]
    for r in range(m.num_row_groups):
        rg=m.row_group(r);st=lambda k:rg.column(ix[k][0]).statistics
        if st('xmin') and st('xmin').min<=E and st('xmax').max>=W and st('ymin').min<=N and st('ymax').max>=Q:g.append(r)
    print('grup',len(g));T=f.read_row_groups(g);G=shapely.from_wkb(T['geometry'].to_pylist());b=shapely.box(W,Q,E,N);k=[i for i,q in enumerate(G) if q.intersects(b)];T=T.take(k);pq.write_table(T,'karakoy/gba.parquet');print(T.num_rows,T.slice(0,3).drop(['geometry']).to_pylist())
print(time.time()-t)
