from prepare import *
import numpy as np,statsmodels.api as sm
from scipy.stats import spearmanr
from scipy.spatial.distance import cdist
from scipy.sparse.csgraph import connected_components
towns={}
for b in zipfile.ZipFile('towns.zip').open('cities1000.txt'):
 a=b.decode().split('\t')
 if a[8]=='US' and us.states.lookup(a[10]) in us.states.STATES and int(a[14])>=1000:
  towns[a[10],norm(a[1])]=[float(a[4]),float(a[5])]
def xyz(ll):
 a,b=np.radians(ll).T
 return np.array([np.cos(a)*np.cos(b),np.cos(a)*np.sin(b),np.sin(a)]).T
def dist(x,y):return 7918*np.arcsin(cdist(xyz(x),xyz(y))/2)
def loc(rows):return [[float(x['lat']),float(x['long'])] for x in rows]
pr=[x for x in s if x['status']=='Proposed']
prop=[x for x in pr if x['date_created'] and x['lat'] and x['long']]
for x in out:
 key=us.states.lookup(x['state']).abbr,norm(x['locality'].split(',')[0])
 x['town']=key in towns
 x['pt']=towns.get(key,np.mean([center[f] for f in x['fips']],axis=0).tolist())
d=dist([x['pt'] for x in out],loc(o)).min(1)
for x,y in zip(out,d):x['band']=int(np.searchsorted([25,50,100],y,side='right'))
h=connected_components(dist(loc(o),loc(o))<=25,directed=False)[1]
hubs=[]
for i,n in collections.Counter(h).most_common():
 if n>=12:
  hubs.append([collections.Counter(x['city']+', '+x['state'] for x,j in zip(o,h) if i==j).most_common(1)[0][0],n])
start=[x for x in out if x['date']>='2024-07-01']
dates=np.array([datetime.date.fromisoformat(x['date']).toordinal() for x in start])
pd=np.array([datetime.datetime.strptime(x['date_created'],'%m/%d/%Y').toordinal() for x in prop])
def gaps(ll):
 g=dates[:,None]-pd
 m=np.where((dist(ll,loc(prop))<=25)&(g>0),g,np.inf).min(1)
 return m[np.isfinite(m)]
real=gaps([x['pt'] for x in start])
rng=np.random.default_rng(851)
town=np.array(list(towns.values()))
base=np.mean([len(gaps(town[rng.integers(len(town),size=len(start))])) for _ in range(100)])
states=[[a.abbr,sum(x['state']==a.abbr for x in o),sum(x['state']==a.abbr for x in pr),sum(x['state']==a.name for x in out)] for a in us.states.STATES]
ar=np.array([x[1:] for x in states])
def fit(a):
 model=sm.NegativeBinomial(a[:,2],sm.add_constant(np.log2(a[:,:2]+1))).fit(disp=False,maxiter=500)
 print(model.mle_retvals['converged'])
 return np.exp(np.column_stack([model.params,model.conf_int()])[1:3]).round(3).tolist()
results=dict(hubs=hubs,states=states,rho=[round(float(spearmanr(ar[:,j],ar[:,2]).statistic),2) for j in [0,1]],model=fit(ar)+fit(ar[[x[0] not in ('VA','TX') for x in states]]),actual=len(real),n=len(start),base=round(100*base/len(start),1),gap=round(float(np.median(real)/30.44),1),towns=len(towns),matches=sum(x['town'] for x in out),proposals=len(prop))
print({k:v for k,v in results.items() if k!='states'})
open('data.js','w').write('window.DATA='+json.dumps(dict(sites=sites,policies=out,**results))+';')

