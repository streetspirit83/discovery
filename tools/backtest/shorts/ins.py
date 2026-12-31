# Insiderkäufe und Leerverkäufe (31.12.2026), Ergebnis im Projektdokument „insider-und-leerverkaeufer“. Reihenfolge: get.py (FINRA, OpenInsider), load-eu.mjs (nach ISIN-Liste) und US-Kurse wie tools/backtest/formations/load.mjs, dann ins, sho, rob, eu. Daten nicht einchecken.
from lib import *
C,H,L,V,_=panel('bars_us.json'); d=np.array(C.index); atrp,turn,r3,mom=base(C,H,L,V); print('US',C.shape)
cell=q(atrp,5)*25+q(turn,5)*5+q(r3,5); T=q(turn,3); col={s:j for j,s in enumerate(C.columns)}
R=[]
num=lambda s:float(re.sub(r'[^0-9.\-]','',s) or 'nan')
for x in json.load(open('oi.json')):
    s=x[3].split('>')[-1].strip().replace('.','-'); 
    if s not in col or 'P - Purchase' not in x[7]: continue
    f=pd.Timestamp(x[1]); td=pd.Timestamp(x[2]); own=x[11]; R.append((s,(f.normalize()-EP).days,(td-EP).days,x[5],x[6],num(x[8]),num(x[12]),999 if 'New' in own else num(own)))
D=pd.DataFrame(R,columns=['s','f','td','who','title','px','val','own']).drop_duplicates(); D=D[(D.f-D.td).between(0,30)&(D.val>=25000)]; D['i']=np.searchsorted(d,D.f.values,side='right'); D=D[D.i<len(d)]; D['j']=D.s.map(col); mid=np.median(D.f)
print('Käufe im Universum',len(D),'Aktien',D.s.nunique(),'Mitte',(EP+pd.Timedelta(days=int(mid))).date())
t=D.title.fillna(''); D['chef']=t.str.contains('CEO|CFO|Pres|COB'); D['own10']=t.str.contains('10%')&~t.str.contains('Dir|CEO|CFO|Pres|Off|VP|COB'); 
D=D.sort_values(['j','i'])
def dedupe(E,gap=21):
    o=[];last={}
    for i,j in zip(E.i.values,E.j.values):
        if i-last.get(j,-999)>=gap: o.append((i,j)); last[j]=i
    return np.array(o).T if o else (np.array([],int),np.array([],int))
# Häufung: verschiedene Personen in 30 Kalendertagen
def cluster(E,k,days=30):
    keep=[]
    for j,g in E.groupby('j'):
        f=g.f.values;w=g.who.values
        for a in range(len(g)):
            if len(set(w[(f<=f[a])&(f>f[a]-days)]))>=k: keep.append(g.index[a])
    return E.loc[sorted(set(keep))].sort_values(['j','i'])
E=D[~D.own10]; r3v=r3.values; momv=mom.values; ddn=r3v[np.minimum(E.i.values-1,len(d)-1),E.j.values]; E=E.assign(r3=ddn,sz=T[E.i.values-1,E.j.values],at=q(atrp,3)[E.i.values-1,E.j.values])
g=E.groupby(['j','i']).val.transform('sum'); E['dayval']=g
cl3=cluster(E,3); cl2=cluster(E,2)
sets={'alle Führungs-/Aufsichtskäufe':E,'ab 100 Tsd. USD je Tag':E[E.dayval>=1e5],'ab 1 Mio. USD je Tag':E[E.dayval>=1e6],'CEO/CFO/Vorsitz':E[E.chef],'CEO/CFO ab 250 Tsd.':E[E.chef&(E.val>=2.5e5)],'Bestand +20 % oder neu':E[E.own>=20],'2+ Personen in 30 T':cl2,'3+ Personen in 30 T':cl3,'3+ Personen, Kurs 3M ≤ −20 %':cl3[cl3.r3<=-.2],'Kauf nach Kurssturz 3M ≤ −20 %':E[E.r3<=-.2],'Kauf nach Anstieg 3M ≥ +10 %':E[E.r3>=.1],'nur große (oberes Umsatzdrittel)':E[E.sz==2],'3+ Personen, große':cl3[cl3.sz==2],'nur kleine (unteres Drittel)':E[E.sz==0],'10%-Eigner':D[D.own10]}
import pickle; pickle.dump((E[['i','j','val']],cl3[['i','j']]),open('ins.pkl','wb'))
for h in(5,21,63,126):
    X,F=excess(C,cell,h); print(f'\n--- {h} Handelstage, gegen gleiche Schwankung/Umsatz/3M-Kurs am selben Tag')
    for k,e in sets.items(): I,J=dedupe(e.sort_values(['j','i'])); print(k.ljust(36),stat(X,I,J,d,mid),'| roh',f'{100*np.nanmean(F[I,J]):+.1f}')
