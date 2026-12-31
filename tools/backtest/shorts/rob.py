# Insiderkäufe und Leerverkäufe (31.12.2026), Ergebnis im Projektdokument „insider-und-leerverkaeufer“. Reihenfolge: get.py (FINRA, OpenInsider), load-eu.mjs (nach ISIN-Liste) und US-Kurse wie tools/backtest/formations/load.mjs, dann ins, sho, rob, eu. Daten nicht einchecken.
from lib import *
import pickle,sys
C,H,L,V,_=panel('bars_us.json'); d=np.array(C.index); atrp,turn,r3,mom=base(C,H,L,V); col={s:j for j,s in enumerate(C.columns)}
cell=q(atrp,5)*25+q(turn,5)*5+q(r3,5); T=q(turn,3)
E,cl3=pickle.load(open('ins.pkl','rb'))
# Reaktion zwischen Meldetag und Einstieg
x=(C.values[E.i.values]/C.values[E.i.values-1]-1)[np.arange(len(E)),E.j.values] if False else (C.values[E.i.values,E.j.values]/C.values[E.i.values-1,E.j.values]-1); print('Insider: Kurs am Tag nach der Meldung',f'{100*np.nanmean(x):+.2f} %, Markt gleiche Tage {100*np.nanmean((C.values[E.i.values]/C.values[E.i.values-1]-1).mean(axis=1) if False else np.nanmean(C.values[E.i.values]/C.values[E.i.values-1]-1,axis=1)):+.2f}')
SI=[]
for f in sorted(glob.glob('si/*.csv')):
    z=pd.read_csv(f,sep='|',usecols=['symbolCode','currentShortPositionQuantity','previousShortPositionQuantity','averageDailyVolumeQuantity','daysToCoverQuantity','stockSplitFlag','settlementDate','marketClassCode'],dtype=str,encoding='latin1',on_bad_lines='skip',quoting=0 if open(f,encoding="latin1").readline().startswith(chr(34)) else 3); z['s']=z.symbolCode.str.replace(r'[ ./]','-',regex=True); z=z[z.s.isin(col)].drop_duplicates('s'); 
    for c in ['currentShortPositionQuantity','previousShortPositionQuantity','averageDailyVolumeQuantity','daysToCoverQuantity']: z[c]=pd.to_numeric(z[c],errors='coerce')
    day=(pd.Timestamp(re.search(r'(\d{8})',f)[1])-EP).days; k=np.searchsorted(d,day,side='right')-1+10  # veröffentlicht rund 8 Handelstage nach Stichtag, Einstieg nach 10
    if k>=len(d): continue
    SI.append((k,z))
print('Stichtage',len(SI),'Aktien je Stichtag',int(np.median([len(z) for _,z in SI])))
DTC=np.full(C.shape,np.nan);CH=DTC.copy();LV=DTC.copy();prev=None;S4=[]
for k,z in SI:
    j=z.s.map(col).values; cur=z.currentShortPositionQuantity.values; DTC[k,j]=np.where(z.averageDailyVolumeQuantity>1e4,cur/z.averageDailyVolumeQuantity,np.nan); ok=(z.previousShortPositionQuantity>1e4)&z.stockSplitFlag.isna(); CH[k,j]=np.where(ok,np.log(cur.clip(1)/z.previousShortPositionQuantity.clip(1)),np.nan)
rows=[k for k,_ in SI]; mid=d[rows[len(rows)//2]]
# Änderung über 4 Stichtage (rund 2 Monate)
CH4=np.full(C.shape,np.nan)
for a in range(3,len(rows)): CH4[rows[a]]=np.sum([CH[rows[a-b]] for b in range(4)],axis=0)
W=pd.DataFrame(DTC).rank(axis=1,pct=True).values; WC=pd.DataFrame(CH4).rank(axis=1,pct=True).values; c4=np.nan_to_num(CH4)
up=(mom.rank(axis=1,pct=True)).values; r1=(C/C.shift(21)-1).rank(axis=1,pct=True).values
ins=np.zeros(C.shape,bool); 
for i,j in zip(E.i.values,E.j.values): ins[i:i+30,j]=True

q3=lambda X,n:q(X,n)
beta_r=C.pct_change(fill_method=None).clip(-.5,.5); 
cells={'Schwankung4 x Umsatz4 x Stärke 6-12M 6':q(atrp,4)*24+q(turn,4)*6+q(mom,6),'Schwankung5 x Stärke 6-12M 10 x 3M 3':q(atrp,5)*30+q(mom,10)*3+q(r3,3),'Umsatz5 x Stärke10 x Schwankung3':q(turn,5)*30+q(mom,10)*3+q(atrp,3)}
S={'starke, wenig leerverkauft':(W<=.2)&(up>=.67),'starke, mittlere 60 %':(W>.2)&(W<.8)&(up>=.67),'starke, viel leerverkauft':(W>=.8)&(up>=.67),'mittlere, wenig':(W<=.2)&(up>.33)&(up<.67),'schwache, wenig':(W<=.2)&(up<=.33),'schwache, viel':(W>=.8)&(up<=.33),'starke, wenig, große':(W<=.2)&(up>=.67)&(T==2),'starke, wenig, mittlere Größe':(W<=.2)&(up>=.67)&(T==1),'starke, wenig, kleine':(W<=.2)&(up>=.67)&(T==0)}
for cn,cell in cells.items():
    for h in(21,63,126):
        X,F=excess(C,cell,h); print(f'\n--- {cn} | {h} T')
        for k,m in S.items(): I,J=np.where(m); print(k.ljust(32),stat(X,I,J,d,mid),'| roh',f'{100*np.nanmean(F[I,J]):+.1f}')
X,F=excess(C,cells['Umsatz5 x Stärke10 x Schwankung3'],63)
for nm,m in list(S.items())[:3]:
    I,J=np.where(m); x=X[I,J]; y=pd.DatetimeIndex([EP+pd.Timedelta(days=int(v)) for v in d[I]]).year; print(nm,'je Jahr',{int(k):round(100*float(v),1) for k,v in pd.Series(x).groupby(np.array(y)).mean().items()})
