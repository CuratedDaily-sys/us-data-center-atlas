const $=q=>document.querySelector(q),main=$('main'),D=window.DATA,S=D.sites,P=D.policies,esc=x=>String(x||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),link=u=>/^https?:\/\//.test(u)?'<a target="_blank" rel="noopener" href="'+esc(u)+'">Source ↗</a>':'',cnt=(a,k)=>new Set(a.map(x=>x[k])).size,stats=a=>'<div class="stats">'+a.map(([v,k])=>'<span><b>'+v+'</b> '+(v===1?({sites:'site',states:'state',actions:'action',counties:'county'}[k]||k):k)+'</span>').join('')+'</div>',legend=(labels,colors)=>'<div class=row>'+labels.map((v,i)=>'<span><i style="background:'+colors[i]+'"></i>'+v+'</span>').join('')+'</div>'
let timer,geo,proj,path,counties
const mapHTML='<div class="layout"><div class=map><svg id=us viewBox="0 0 960 610" aria-label="Interactive U.S. map"></svg><div class=zoom><button aria-label="Zoom in">+</button> <button aria-label="Zoom out">−</button> <button>Reset</button></div></div><aside></aside></div>'
function tooltip(sel,txt){sel.on('pointermove',(e,d)=>{let t=$('#tip');t.textContent=txt(d);t.style.left=Math.min(innerWidth-265,e.clientX+10)+'px';t.style.top=Math.min(innerHeight-90,e.clientY+12)+'px'}).on('pointerleave click.tip',()=>$('#tip').textContent='')}
function map(){
let svg=d3.select('#us');svg.selectAll('*').remove()
let g=svg.append('g'),z=d3.zoom().scaleExtent([1,100]).on('zoom',e=>{g.attr('transform',e.transform);g.selectAll('circle').attr('r',function(){return +this.dataset.r/e.transform.k**.82})})
svg.call(z).call(z.transform,d3.zoomIdentity)
document.querySelectorAll('.zoom button').forEach((b,i)=>b.onclick=()=>i===2?svg.call(z.transform,d3.zoomIdentity):svg.call(z.scaleBy,i?0.5:2))
g.append('path').attr('d',path(topojson.feature(geo,geo.objects.states))).attr('fill','#d3dedc').attr('stroke','#fff')
g.append('path').attr('d',path(topojson.mesh(geo,geo.objects.states))).attr('fill','none').attr('stroke','white').style('pointer-events','none').raise().attr('class','border')
return g}
function dots(g,rows,xy,size,color){return g.selectAll('circle').data(rows.filter(d=>proj(xy(d)))).join('circle').attr('transform',d=>'translate('+proj(xy(d))+')').attr('data-r',size).attr('r',size).attr('fill',color).attr('stroke','white').attr('vector-effect','non-scaling-stroke')}
const policyColors=['#438cd3','#d53250','#efbd2c'], sizeColors=['#247466','#86beba','#bdc6cc']
function mix(counts,max,labels,colors){
 const title=counts.map((n,i)=>n+' '+labels[i]).join(', ')
 return '<span class="mix" role="img" aria-label="'+title+'" title="'+title+'">'+counts.map((n,i)=>'<span style="background:'+colors[i]+';width:'+100*n/max+'%"></span>').join('')+'</span>'
}
function breakdown(rows,pol){
 const labels=pol?['Moratoria','Bans','Zoning']:['Hyperscale or mega','Other known sizes','Unknown size']
 const colors=pol?policyColors:sizeColors
 const max=d3.max(rows,r=>r[pol?2:1])||1
 $('#key').innerHTML=legend(labels,colors)+'<p class=note>Bar length shows '+(pol?'actions':'sites')+' relative to the largest visible state. Sort Mix by '+(pol?'moratorium':'hyperscale or mega')+' share. Hover for counts.</p>'
 for(const r of rows){
   const counts=r.pop(),total=d3.sum(counts)
   r.push({value:counts[0]/total,html:mix(counts,max,labels,colors)})
 }
 table(pol?['State','Counties','Actions','Moratoria','Bans','Zoning','Mix']:['State','Sites','Hyperscale or mega','Sites with MW','Reported MW','Top listed operator','Mix'],rows)
}
function table(headers,rows,k=1,dir=-1){
const key=r=>r[k]?.value??r[k]
$('#table').innerHTML='<table class="'+(headers[1]==='Sites'?'facilities':'laws')+'"><thead><tr>'+headers.map((h,i)=>'<th scope="col" aria-sort="'+(k===i?(dir===1?'ascending':'descending'):'none')+'" tabindex=0>'+h+(k===i?(dir===1?' ↑':' ↓'):'')+'</th>').join('')+'</tr></thead><tbody>'+rows.sort((a,b)=>dir*d3.ascending(key(a),key(b))||d3.ascending(a[0],b[0])).map(r=>'<tr>'+r.map((v,j)=>'<td data-label="'+headers[j]+'">'+(v?.html??(typeof v==='number'?v.toLocaleString():esc(v)))+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
document.querySelectorAll('th').forEach((h,i)=>{h.onclick=()=>table(headers,rows,i,i===k?-dir:i?-1:1);h.onkeydown=e=>{if(e.key==='Enter')h.click()}})}
function operating(){
main.innerHTML='<h1>Where America’s Data Centers Run</h1><p>FracTracker lists 536 operating sites. Zoom in on Northern Virginia to see how tightly they cluster, or select a state to explore individual facilities.</p><div class=row><input type=search id=find placeholder="Facility, city or operator" aria-label="Find a facility"><select id=state aria-label="State"><option value="">All states</option>'+[...new Set(S.map(x=>x.state))].sort().map(x=>'<option>'+x+'</option>').join('')+'</select><label><input type=checkbox id=push> Documented pushback only</label></div><div id=counts></div>'+legend(['Operating','Documented pushback','Hollow = size unknown · dashed = location uncertain'],['#126269','#e55813','transparent'])+mapHTML+'<p class=note>Larger circles indicate higher power classes. Of 536 records, 523 mark pushback unknown and two leave it blank. FracTracker’s operating inventory is incomplete.</p><h2>Reported capacity by state</h2><div id=key></div><div id=table class=scroll></div><p class=note>Totals include only single numeric MW values. Ranges and missing values are excluded. Operator counts omit blanks. The first alphabetical operator is shown for ties.</p>'
function draw(){
let a=S.filter(x=>(!$('#state').value||x.state===$('#state').value)&&(!$('#push').checked||x.community_pushback==='Yes')).filter(x=>[x.facility_name,x.city,x.operator_name,x.county].join(' ').toLowerCase().includes($('#find').value.trim().toLowerCase()))
$('#counts').innerHTML=stats([[a.length,'sites'],[cnt(a,'state'),'states'],[a.filter(x=>x.sizerank==='Unknown').length,'unknown size']])
let g=map(),size=x=>({Small:4,Medium:6,Large:8,Hyperscale:10,Mega:13}[x.sizerank.split(' ')[0]]||4),col=x=>x.community_pushback==='Yes'?'#e55813':'#126269'
let c=dots(g,a.sort((x,y)=>size(y)-size(x)),x=>[+x.long,+x.lat],size,x=>x.sizerank==='Unknown'?'#ffffff77':col(x)).attr('stroke',col).attr('stroke-dasharray',x=>x.location_confidence==='High'?null:'2 2').attr('opacity',.83)
tooltip(c,x=>x.facility_name+' · '+x.sizerank)
function show(rows){$('aside').innerHTML='<h3>'+rows.length+(rows.length===1?' facility':' facilities')+'</h3>'+rows.map(x=>'<article><strong>'+esc(x.facility_name)+'</strong><br>'+esc(x.city)+', '+esc(x.state)+'<br>'+esc(x.operator_name)+' · '+esc(x.sizerank)+'<br>MW: '+esc(x.mw||'Unknown')+'<br>Location confidence: '+esc(x.location_confidence)+'<br>Pushback: '+esc(x.community_pushback||'Unknown')+'<br>'+(link(x.info_source_1)||'<a href="https://docs.google.com/spreadsheets/d/1JJ6kcVo-NjlAYtznwHOki2DVl4WWV6lhy-eXhFCdKKU/edit?gid=386766486">Source dataset</a>')+'</article>').join('');$('aside').scrollTop=0}
show(a);c.on('click',(_,x)=>show(a.filter(y=>y.lat===x.lat&&y.long===x.long)))
breakdown(Array.from(d3.group(a,x=>x.state),([st,v])=>{
 const m=v.filter(x=>/^\d+(\.\d+)?$/.test(x.mw.replaceAll(',','')))
 const big=v.filter(x=>/^(Mega|Hyperscale)/.test(x.sizerank)).length,unknown=v.filter(x=>x.sizerank==='Unknown').length
 const names=d3.rollups(v.filter(x=>x.operator_name.trim()),g=>g.length,x=>x.operator_name.trim()).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
 const top=names.length?names[0][0]+' ('+names[0][1]+')'+(names[1]?.[1]===names[0][1]?' · tie':''):'Unlisted'
 return [st,v.length,big,m.length,d3.sum(m,x=>+x.mw.replaceAll(',','')),top,[big,v.length-big-unknown,unknown]]
}),false)}
$('#find').oninput=draw;$('#state').onchange=$('#push').onchange=draw;draw()}
const types=['Ban','Moratorium','Zoning'],palette=['#792741','#c26021','#ebbd89','#287983']
const policyMap=[policyColors[1],policyColors[0],'#a5cbed',policyColors[2]]
function restrictions(){
main.innerHTML='<h1>Where Local Governments Drew Limits</h1><p>A shaded county contains at least one jurisdiction that acted. A town’s rule can cover just a small part of the county. Select a county to read the records.</p><div class=row>'+types.map((t,i)=>'<label><input type=checkbox checked id=t'+i+'> '+t+'</label>').join('')+'<label><input type=checkbox id=expired> Hide expired moratoria</label></div><div class=row style="margin-top:12px"><button id=run>Play</button><input id=month type=range aria-label="Actions through month" min=0><output id=through></output></div><div id=counts></div>'+legend(['Ban','Moratorium · unexpired or end date unknown','Expired','Zoning or siting only'],policyMap)+mapHTML+'<p class=note>Counties show their strongest recorded action. Blank end dates leave the current status uncertain. Multi-county measures count once in the totals.</p><h2>Actions by state</h2><div id=key></div><div id=table class=scroll></div><h2>When and where governments acted</h2><p>Of 469 passed or enacted local actions, 460 carry a ban, moratorium, zoning or land-use tag. These charts use that selection regardless of filters. The annual chart excludes one undated measure.</p>'+[['https://datawrapper.dwcdn.net/cTd3F/1/','Datawrapper line chart',520],['https://public.flourish.studio/visualisation/31252984/','Flourish treemap',630]].map(([u,n,h],i)=>'<p><a href="'+u+'">'+n+' ↗</a></p><iframe loading=lazy title="'+n+'" height='+h+' src="'+u+(i?'embed':'')+'"></iframe>').join('')
const months=[...new Set(P.filter(x=>x.date).map(x=>x.date.slice(0,7)))].sort()
const range=$('#month'),run=$('#run')
range.max=months.length-1;range.value=range.max
function pause(){clearInterval(timer);timer=null;run.textContent='Play'}
run.onclick=()=>{
 if(timer)return pause()
 if(range.value===range.max)range.value=0
 draw();run.textContent='Pause'
 timer=setInterval(()=>{range.value=+range.value+1;draw();if(range.value===range.max)pause()},650)
}
let cutoff
let rank=x=>x.type==='Ban'?0:x.type==='Zoning'?3:x.end&&x.end<cutoff?2:1
function draw(){
const all=range.value===range.max,month=months[range.value]
cutoff=all?'2026-12-15':d3.utcFormat('%Y-%m-%d')(d3.utcMonth.offset(new Date(month+'-01'),1))
$('#through').textContent=all?'All actions including one undated':'Through '+d3.utcFormat('%b %Y')(new Date(month+'-01'))
let a=P.filter(x=>(all||(x.date&&x.date<cutoff))&&$('#t'+types.indexOf(x.type)).checked&&(!$('#expired').checked||rank(x)!==2)).sort((x,y)=>y.date.localeCompare(x.date)),m=new Map()
a.forEach(x=>x.fips.forEach(f=>m.set(f,[...m.get(f)||[],x])))
$('#counts').innerHTML=stats([[m.size,'counties'],[a.length,'actions'],[cnt(a,'state'),'states'],[a.filter(x=>rank(x)===1).length,'unexpired or undated moratoria']])
let g=map(),c=g.selectAll('.hit').data(counties.filter(x=>m.has(x.id))).join('path').attr('class','hit').attr('d',path).attr('fill',x=>policyMap[d3.min(m.get(x.id),rank)]).attr('stroke','white').attr('stroke-width',.45)
function show(v,title){$('aside').innerHTML='<h3>'+esc(title)+'</h3>'+v.map(x=>'<article><strong>'+esc(x.locality)+', '+esc(x.state)+'</strong><br>'+x.type+' · '+(x.date||'Undated')+(x.end?' · Ends '+x.end:'')+'<br>'+esc(x.name)+'<br>'+link(x.url)+'</article>').join('');$('aside').scrollTop=0}
show(a,'Latest actions');tooltip(c,x=>x.properties.name+' · '+m.get(x.id).length+' actions');c.on('click',(_,x)=>show(m.get(x.id),x.properties.name+' · '+m.get(x.id)[0].state))
breakdown(Array.from(d3.group(a,x=>x.state),([st,v])=>{
 const counts=['Moratorium','Ban','Zoning'].map(t=>v.filter(x=>x.type===t).length)
 return [st,new Set(v.flatMap(x=>x.fips)).size,v.length,...counts,counts]
}),true)}
main.querySelectorAll('input[type=checkbox]').forEach(b=>b.onchange=draw);range.oninput=()=>{pause();draw()};draw()}
function chart(id,w=520,h=310){return d3.select('#'+id).append('svg').attr('viewBox',[0,0,w,h]).style('font','14px system-ui')}
function backlash(){
main.innerHTML='<h1>Backlash Next Door</h1><p>States with more proposals recorded more local restrictions. At the town level, fewer than half of actions followed a nearby proposal in the database.</p>'+stats([[D.actual+' / '+D.n,'within 25 miles'],['46.4%','local actions'],[D.base+'%','random towns']])+'<p>Since July 2024, 205 actions followed a nearby proposal by a median of 3.4 months among matches. We compared each action with a randomly selected U.S. town on the same date, repeating the draw 100 times. The towns differ in population and development pressure. The gap alone cannot tell us what prompted a vote.</p><h2>How far were operating sites from local actions?</h2><div class=row><button id=play>Play</button><input aria-label="Quarter" type=range min=0 id=time><strong id=period></strong></div><br>'+legend(['Under 25 mi','25–50','50–100','100+'],palette)+mapHTML+'<div id=bars></div><small>Each column shows the mix of actions within a quarter from 2024 onward. The map accumulates all dated actions through the selected quarter. Q4 2026 is incomplete.</small><details><summary>Eight operating hubs with at least 12 sites</summary><p>We linked operating sites within 25 miles, including chains. Labels use the most frequent city within each cluster. The endpoints can be much farther apart.</p>'+D.hubs.map(([k,v])=>esc(k)+' · '+v+' sites').join('<br>')+'</details><h2>Proposals track local action more closely</h2><p>Each dot represents a state. The vertical axis counts actions. Both axes use log scales with one added to include zeros. The lines show simple fits on those scales.</p><div class=pair><div id=op></div><div id=pr></div></div><h2>Does the pattern hold without Virginia and Texas?</h2><p>Yes. Holding operating counts fixed, doubling the proposal count plus one corresponds to 66% more expected actions across the 50 states. The estimate rises to 84% when we omit Virginia and Texas. The operating-site estimates have wide intervals that include no change.</p><div id=forest style="max-width:800px"></div><small>Expected count ratios with 95% confidence intervals. A ratio of 1 means no change. See the methods for assumptions and gaps in coverage.</small>'
let q=x=>x.date.slice(0,4)+' Q'+Math.ceil(+x.date.slice(5,7)/3),qs=d3.range(12).map(i=>(2024+Math.floor(i/4))+' Q'+(i%4+1)),slider=$('#time'),g=map()
slider.max=slider.value=11;slider.value=11
function frame(){
let k=qs[+slider.value],a=P.filter(x=>x.date&&q(x)<=k)
$('#period').textContent=k;g.selectAll('circle').remove()
tooltip(dots(g,a,x=>[x.pt[1],x.pt[0]],5,x=>palette[x.band]),x=>x.locality+' · '+x.date)
$('aside').innerHTML='<h3>'+a.length+' actions to date</h3><p>'+a.filter(x=>q(x)===k).length+' in '+k+'</p>'+a.filter(x=>q(x)===k).map(x=>'<article>'+esc(x.locality)+', '+esc(x.state)+'<br>'+x.date+' · '+x.type+'</article>').join('')
}
slider.oninput=frame;frame();$('#play').onclick=()=>{if(timer){clearInterval(timer);timer=null;$('#play').textContent='Play';return}slider.value=0;frame();$('#play').textContent='Pause';timer=setInterval(()=>{slider.value=+slider.value+1;frame();if(+slider.value===11)$('#play').click()},950)}
let bar=chart('bars',720,235)
qs.forEach((k,i)=>{let v=P.filter(x=>q(x)===k),y=195;palette.forEach((c,j)=>{let n=v.filter(x=>x.band===j).length,h=160*n/(v.length||1);y-=h;bar.append('rect').attr('x',i*60+6).attr('y',y).attr('width',48).attr('height',h).attr('fill',c).append('title').text(n+' of '+v.length)});[k.slice(2),v.length].forEach((s,j)=>bar.append('text').attr('x',i*60+30).attr('y',j?25:216).attr('text-anchor','middle').text(s))})

;['op','pr'].forEach((id,i)=>{
$('#'+id).innerHTML='<h3>'+['Operating sites','Proposed sites'][i]+' · Spearman ρ = '+D.rho[i]+'</h3>'
let svg=chart(id),a=D.states,X=d=>Math.log2(1+d[i+1]),Y=d=>Math.log2(1+d[3]),x=d3.scaleLinear([0,d3.max(a,X)+.3],[42,495]),y=d3.scaleLinear([0,d3.max(a,Y)+.3],[266,20]),mx=d3.mean(a,X),my=d3.mean(a,Y),b=d3.sum(a,d=>(X(d)-mx)*(Y(d)-my))/d3.sum(a,d=>(X(d)-mx)**2)
;[x,y].forEach((s,j)=>svg.append('g').attr('transform',j?'translate(42,0)':'translate(0,266)').call((j?d3.axisLeft:d3.axisBottom)(s).tickValues([0,1,3,7,15,31,63,127,255].map(v=>Math.log2(1+v)).filter(v=>v<=s.domain()[1])).tickFormat(v=>2**v-1)).style('font-size','13px'))
svg.append('path').attr('d',d3.line()(x.domain().map(v=>[x(v),y(my+b*(v-mx))]))).attr('stroke','#a43e16').attr('stroke-width',2)
tooltip(svg.selectAll('circle').data(a).join('circle').attr('cx',d=>x(X(d))).attr('cy',d=>y(Y(d))).attr('r',5).attr('fill','#156266aa'),d=>d[0]+': '+d[i+1]+' sites, '+d[3]+' actions')
})
let f=chart('forest',640,225),x=d3.scaleLinear([.6,2.5],[205,605])
f.append('g').attr('transform','translate(0,190)').call(d3.axisBottom(x)).style('font-size','13px')
f.append('path').attr('d','M'+x(1)+' 5v185').attr('stroke','#777').attr('stroke-dasharray','4 4')
D.model.forEach(([v,l,h],i)=>{let y=25+i*43,c=i%2?'#a43e16':'#196267'
f.append('text').attr('x',0).attr('y',y+5).text(['Operating · all','Proposed · all','Operating · omit VA, TX','Proposed · omit VA, TX'][i])
f.append('path').attr('d','M'+x(l)+' '+y+'H'+x(h)).attr('stroke',c).attr('stroke-width',3)
f.append('circle').attr('cx',x(v)).attr('cy',y).attr('r',6).attr('fill',c)
f.append('text').attr('x',x(v)).attr('y',y-10).attr('text-anchor','middle').text(v.toFixed(2))})}
function howto(){
main.innerHTML=`<h1>How This Was Built</h1><p>Two public datasets answer different questions. FracTracker tracks facilities and proposals. The Data Center Policy Database records actions by governments. One facility can sit near several votes.</p>
<h2>From the source files to the maps</h2>
<p>The <a href="https://docs.google.com/spreadsheets/d/1JJ6kcVo-NjlAYtznwHOki2DVl4WWV6lhy-eXhFCdKKU/edit?gid=386766486">FracTracker sheet</a> lists 1,733 records. We kept all 536 labeled Operating, including seven with medium or low location confidence. Unknown size has its own symbol. Only a recorded Yes counts as documented pushback. No record of opposition tells us little about local opinion.</p>
<p>From the <a href="https://www.datacenterpolicy.com/database">policy export</a>, 469 local records were Passed or Signed/Enacted. We included 460 tagged with a ban, moratorium, zoning or land use, in that priority order. Nine records carried only other tags such as tax exemptions, transmission or noise. This narrower rule may miss restrictions. The last action date is a proxy for passage. The undated Prince William County measure is included in the full map and state totals. It is excluded from time comparisons. Expiration reflects recorded end dates, without independent confirmation of extensions.</p>
<p>County names were matched to Census identifiers. We normalized spelling, including Dubuque, Nicollet, Montgomery and Windsor. We assigned the Laurens County entry labeled Alabama to South Carolina based on its linked local reporting. State totals count each policy once, even for jurisdictions spanning several counties. Records can include amendments or renewals. A shaded county does not imply countywide coverage.</p>
<p>Download the <a href="trend.csv">Datawrapper annual series</a> or <a href="hierarchy.csv">Flourish state breakdown</a>. Each chart uses the same rule for mixed policies.</p>
<h2>Testing proximity</h2>
<p>We used <a href="https://www.geonames.org/">GeoNames</a> cities1000 (CC BY 4.0). We matched 199 actions by normalized place name and state. For the rest we used the mean of county boundary vertices, averaging across counties when needed. These rough positions can change which side of 25 miles a vote falls on. Distances use great-circle miles to sites operating in the snapshot, regardless of when they opened.</p>
<p>For each dated action from July 1, 2024 onward, we looked for the latest earlier creation date within 25 miles among 778 usable records currently labeled Proposed. One of the 779 lacked usable date or location data. Creation dates reflect database entry. Proposals that changed status fall outside this test. For comparison, we kept each date and sampled with replacement from 16,657 U.S. places of at least 1,000 residents, 100 times (seed 851). Every place had equal weight. Population and state were unmatched.</p>
<p>We compared state ranks and fit a negative binomial model with an intercept and two predictors, log₂(1 + operating) and log₂(1 + proposed). The outcome counts local actions across all dates. Intervals use model-based standard errors. State size, reporting gaps and repeated local votes can affect the results. Outliers may reflect incomplete FracTracker coverage. These associations cannot establish causation.</p>
<h2>Build process</h2><p>Codex prepared the data with Python, built the maps and charts with D3 and TopoJSON, and used Datawrapper and Flourish for the two linked graphics. A Claude Code attempt ended before producing a site file. The public version runs on GitHub Pages. OpenAI generated the cover illustration. A follow-up request to check the missing color mix led to stacked state bars, facility search and a monthly policy timeline.</p>
<details><summary>Design instructions and reproducible steps</summary><p>“Newspaper graphics with a light background, strong headlines and restrained color” and “Add the optional Backlash Next Door analysis” guided the design. The <a href="brief.txt">initial map prompt</a> records the early plan. The final site embeds live charts. To reproduce the calculations, save the two original exports as sites.csv and policies.csv, download GeoNames cities1000.zip as towns.zip and US Atlas counties-10m.json as counties.json, install us, numpy, scipy and statsmodels, then run <a href="analysis.py">analysis.py</a> alongside <a href="prepare.py">prepare.py</a>. Newer data may change results.</p></details>`}
function render(){
 clearInterval(timer);timer=null;$('#tip').textContent=''
 const hash=location.hash.slice(1)
 const h=['restrictions','backlash','howto'].includes(hash)?hash:'operating'

 document.querySelectorAll('nav a').forEach(a=>{
   const current=a.hash==='#'+h
   a.classList.toggle('active',current)
   if(current)a.setAttribute('aria-current','page')
   else a.removeAttribute('aria-current')
 })
 ;({operating,restrictions,backlash,howto}[h])()
 if(h==='operating'){
   const lead=document.createElement('div'), copy=document.createElement('div'), art=new Image()
   lead.className='lead'
   art.src='cover.png'
   art.alt='Illustration of a server cabinet and power lines above a small town.'
   copy.append(main.querySelector('h1'),main.querySelector('p'))
   lead.append(art,copy);main.prepend(lead)
 }
 scrollTo(0,0)
}
d3.json('counties.json').then(t=>{geo=t;counties=topojson.feature(t,t.objects.counties).features;proj=d3.geoAlbersUsa().fitExtent([[20,30],[940,590]],topojson.feature(t,t.objects.states));path=d3.geoPath(proj);window.onhashchange=render;render()})

