import csv,json,re,us,zipfile,collections,datetime
from statistics import mean
def read(f):return list(csv.DictReader(open(f+'.csv',encoding='utf-8-sig')))
s=read('sites')
for r in s:r['state']=r['state'].strip()
o=[r for r in s if r['status']=='Operating']
p=[r for r in read('policies') if r['level_of_government']=='Local' and r['status'] in ('Passed','Signed/Enacted')]
t=json.load(open('counties.json'))
def norm(a):return re.sub('[^a-z]','',''.join(a.lower().split()).replace('saint','st'))
county={}
center={}
for g in t['objects']['counties']['geometries']:
 f=g['id']
 county[f[:2],norm(g['properties']['name'])]=f
 def pts(ar):
  for a in ar:
   if isinstance(a,list):yield from pts(a)
   else:
    x=y=0
    for dx,dy in t['arcs'][abs(a) if a>=0 else ~a]:
     x+=dx;y+=dy
     yield (x,y)
 xy=list(pts(g['arcs']))
 center[f]=[mean(v)*sc+tr for v,sc,tr in zip(zip(*xy),t['transform']['scale'],t['transform']['translate'])][::-1]
out=[]
for r in p:
 l=r['locality'];st=r['state'];m=r['key_mechanism'].lower()
 if st=='Lousiana':st='Louisiana'
 if st=='Alabama' and l=='Laurens County':st='South Carolina'
 typ='Ban' if 'ban' in m else 'Moratorium' if 'moratorium' in m else 'Zoning' if 'zoning' in m or 'land use' in m else None
 if not typ:continue
 a=us.states.lookup(st)
 parts=l.replace(' County','').replace(' Counties','').replace(' Parish','').split(', ')
 names=parts[1:] if len(parts)>1 else parts
 if l.startswith('Cullman'):names=['Cullman']
 if l=='New Orleans':names=['Orleans']
 fixes={'Athens-Clarke':'Clarke','Augusta-Richmond':'Richmond','Dubeque':'Dubuque','Nicolett':'Nicollet','Mongtomery':'Montgomery','Winsdor':'Windsor'}
 fs=['24510' if n=='Baltimore City' else county.get((a.fips,norm(fixes.get(n,n)))) for n in names]
 if None in fs:print(st,l,names,fs);fs=list(filter(bool,fs))
 url=re.search(r'https?://[^\s]+',r['source_info']+' '+r['url'])
 out.append(dict(state=st,locality=l,type=typ,date=r['last_action_date'],end=r['end_date_moratorium'],name=r['name'] or r['description'][:120] or r['key_mechanism'],url=url[0] if url else 'https://www.datacenterpolicy.com/database',fips=fs))
print(len(out),collections.Counter(x['type'] for x in out),len(set(f for x in out for f in x['fips'])))
def writechart(file,key,rows):
 with open(file+'.csv','w') as fh:
  w=csv.writer(fh);w.writerow([key,'Moratorium','Ban','Zoning and siting','Total'])
  for v in rows:
   c=collections.Counter(x['type'] for x in out if (x['date'][:4] if key=='Year' else x['state'])==v)
   w.writerow([v,c['Moratorium'],c['Ban'],c['Zoning'],sum(c.values())])
writechart('trend','Year',[str(i) for i in range(2019,2027)])
writechart('treemap','State',sorted(set(x['state'] for x in out)))
sites=[{k:r[k] for k in 'facility_name city state county lat long location_confidence operator_name mw sizerank community_pushback information_source info_source_1 date_updated'.split()} for r in o]
open('data.js','w').write('window.DATA='+json.dumps(dict(sites=sites,policies=out))+';')
with open("hierarchy.csv","w") as fh:
 w=csv.writer(fh)
 w.writerow(["State","Policy","Actions"])
 for (st,k),v in collections.Counter((r["state"],r["type"]) for r in out).most_common():w.writerow([st,k,v])

