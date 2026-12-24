import csv,math,json,re
from collections import Counter
A,D,N=map(math.radians,(192.85948,27.12825,122.93192))
def gal(ra,de):
    a,e=math.radians(ra),math.radians(de)
    b=math.asin(math.sin(D)*math.sin(e)+math.cos(D)*math.cos(e)*math.cos(a-A))
    l=N-math.atan2(math.cos(e)*math.sin(a-A),math.cos(D)*math.sin(e)-math.sin(D)*math.cos(e)*math.cos(a-A))
    return l,b
def u(l,b): return (math.cos(b)*math.cos(l),math.cos(b)*math.sin(l),math.sin(b))
r=math.radians
Z=u(r(47.37),r(6.32));X=u(r(137.37),0);Y=(Z[1]*X[2]-Z[2]*X[1],Z[2]*X[0]-Z[0]*X[2],Z[0]*X[1]-Z[1]*X[0])
def sg(g): return tuple(sum(p*q for p,q in zip(k,g)) for k in(X,Y,Z))
dot=lambda p,q:sum(i*j for i,j in zip(p,q))
hms=lambda s:sum(float(x)/60**i for i,x in enumerate(s.split(':')))
def dms(s): v=sum(abs(float(x))/60**i for i,x in enumerate(s.split(':'))); return -v if s[0]=='-' else v
CL=[('Virgo',187.70,12.39,6,2700,54,3.5),('Fornax',54.62,-35.45,4,2300,63,1.6),('Coma',194.95,27.98,1.8,None,320,4),('Perseus',49.95,41.51,1.6,None,240,4)]
import random; random.seed(3)
seen=set();out=[];c=Counter()
for row in csv.DictReader(open('/tmp/ngc/repo/database_files/NGC.csv'),delimiter=';'):
    if row['Type']!='G' or not row['RA'] or not row['Redshift']: continue
    ra,de=hms(row['RA'])*15,dms(row['Dec']); l,b=gal(ra,de); g=u(l,b)
    v=float(row['Redshift'])*299792.458; vl=v+300*math.sin(l)*math.cos(b)
    mly=vl/75*3.26156
    m=next((float(row[k]) + o for k,o in(('B-Mag',0),('V-Mag',.8),('J-Mag',2.9)) if row[k]),14.5)
    for nm,cr,cd,rad,vmax,dist,sig in CL:
        sep=math.degrees(math.acos(min(1,dot(g,u(*gal(cr,cd))))))
        if sep<rad and ((vmax and v<vmax) or (not vmax and abs(mly-dist)<70)): mly=dist+random.gauss(0,sig);c[nm]+=1;break
    else:
        if vl<500: continue
    if mly>560: continue
    key=(round(ra,2),round(de,2))
    if key in seen: continue
    seen.add(key)
    p=sg(g); M=m-5*math.log10(mly*1e6/32.6); h=row['Hubble']
    t=0 if h[:1]=='E' or h[:2]=='S0' else 2 if re.match(r'(SAB|SB|S)?[cdm]|I',h) else 1
    out.append([*(round(q*mly,1) for q in p),round(max(0,min(9,-M-14)),1),t])
print(len(out),c,Counter(o[4] for o in out))
open('gal.json','w').write('[\n'+',\n'.join(json.dumps(o,separators=(',',':')) for o in out)+'\n]')
def P(l,b,d): return [round(q*d,2) for q in sg(u(r(l),r(b)))]
LG=[('Large Magellanic Cloud',280.5,-32.9,163,2),('Small Magellanic Cloud',302.8,-44.3,204,1.5),('NGC 6822',25.34,-18.4,1630,1.2),('IC 10',118.96,-3.33,2200,1.2),('IC 1613',129.74,-60.58,2380,1.2),('WLM',75.86,-73.62,3040,1.1),('Leo A',196.9,52.4,2600,.7),('Leo I',225.99,49.11,820,.6),('Leo II',220.2,67.2,690,.5),('Fornax Dwarf',237.1,-65.7,460,.7),('Sculptor Dwarf',287.5,-83.2,290,.5),('Draco Dwarf',86.4,34.7,260,.4),('Sextans Dwarf',243.5,42.3,290,.4),('Phoenix Dwarf',272.2,-68.9,1440,.5),('Pegasus Dwarf',94.8,-43.5,3000,.8),('Cetus Dwarf',101.5,-72.9,2460,.6),('Tucana Dwarf',322.9,-47.4,2870,.5),('NGC 185',120.79,-14.48,2010,.9),('NGC 147',119.82,-14.25,2320,.9)]
AT=[('Great Attractor (Norma)',325.3,-7.3,220,11,1),('Centaurus Cluster',302.4,21.6,170,2.5,1),('Hydra Cluster',269.6,26.5,180,1.8,1),('Virgo Cluster',283.8,74.5,54,1.1,1),('Pavo-Indus',332.4,-23.6,200,1,1),('Perseus Cluster',150.6,-13.3,240,7,0),('',136.6,-25.1,220,3.5,0),('Coma Cluster',58.1,88,320,8,0),('Shapley Supercluster',312,30.7,650,30,0),('',31.6,44.5,500,12,0)]
json.dump({'lg':[[n,*P(l,b,d/1000),s] for n,l,b,d,s in LG],'at':[[n,*P(l,b,d),m,i] for n,l,b,d,m,i in AT],
 'm31':P(121.17,-21.57,2.54),'m33':P(133.61,-31.33,2.73),'gn':[round(q,4) for q in sg((0,0,1))],
 'near':[[n,*P(l,b,d)] for n,l,b,d in(('Virgo Cluster (M87)',283.78,74.49,54),('Fornax Cluster',236.7,-53.6,63),('Whirlpool Galaxy',104.85,68.56,28),('Sombrero Galaxy',298.46,51.15,31),('Pinwheel Galaxy',102.04,59.77,21),('Centaurus A',309.52,19.42,12.4),("Bode's Galaxy",142.09,40.9,11.8),('Sculptor Galaxy',97.36,-87.96,11.4))]},open('pts.json','w'))
print([round(math.dist(P(121.17,-21.57,2.54),P(133.61,-31.33,2.73)),2)])
