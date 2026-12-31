# Insiderkäufe und Leerverkäufe (31.12.2026), Ergebnis im Projektdokument „insider-und-leerverkaeufer“. Reihenfolge: get.py (FINRA, OpenInsider), load-eu.mjs (nach ISIN-Liste) und US-Kurse wie tools/backtest/formations/load.mjs, dann ins, sho, rob, eu. Daten nicht einchecken.
from lib import *
import openpyxl
w=openpyxl.load_workbook('fca.xlsx',read_only=True); P=[]
for s in w:
    for n,r in enumerate(s.iter_rows(values_only=True)):
        if n and r[2] and r[4] and hasattr(r[4],'year'): P.append(('UK',r[0],r[2],float(r[3] or 0),(pd.Timestamp(r[4])-EP).days))
a=pd.read_csv('amf.csv',sep=';'); a.columns=['h','lei','em','r','isin','d0','p0','p1']
for x in a.itertuples(): P.append(('FR',x.h,x.isin,float(str(x.r).replace(',','.')),(pd.Timestamp(x.d0)-EP).days))
P=pd.DataFrame(P,columns=['reg','h','isin','p','d']).drop_duplicates(['reg','h','isin','d']).sort_values(['isin','h','d']); print('Meldungen',P.groupby('reg').size().to_dict())
P['prev']=P.groupby(['isin','h']).p.shift().fillna(0); P['pd']=P.groupby(['isin','h']).d.shift()
for reg in('UK','FR'):
    C,H,L,V,I=panel('bars_eu.json',reg); d=np.array(C.index); atrp,turn,r3,mom=base(C,H,L,V); n=3 if reg=='FR' else 4; cell=q(atrp,n)*n*n+q(turn,n)*n+q(mom,n); inv={v:j for j,v in enumerate([I[s] for s in C.columns])}
    # Zeitpunkt: gemeldet am Folgetag, Einstieg zum Schluss zwei Handelstage nach Positionstag
    Z=P[(P.reg==reg)&P['isin'].isin(inv)].copy(); Z['i']=np.searchsorted(d,Z.d.values,side='right')+1; Z=Z[(Z.i<len(d))&(Z.d>=d[0])]; Z['j']=Z['isin'].map(inv); mid=np.median(Z.d)
    A=P[(P.reg==reg)&P['isin'].isin(inv)]; SUM=np.zeros(C.shape); CNT=np.zeros(C.shape)
    for (i_,h),g in A.groupby(['isin','h']):
        dd=g.d.values;pp=g.p.values;j=inv[i_]
        for k in range(len(g)):
            if pp[k]<.5: continue
            s=np.searchsorted(d,dd[k],side='right')+1; e=np.searchsorted(d,dd[k+1],side='right')+1 if k+1<len(g) else min(len(d),s+400)
            SUM[s:e,j]+=pp[k];CNT[s:e,j]+=1
    new=(Z.p>=.5)&(Z.prev<.5); up=(Z.p>=.5)&(Z.prev>=.5)&(Z.p>Z.prev); dn=(Z.p>=.5)&(Z.p<Z.prev); ex=(Z.p<.5)&(Z.prev>=.5); first=new&(CNT[np.maximum(Z.i.values-1,0),Z.j.values]==0)
    def dd(M,gap=21):
        o=[];last={}
        for i,j in Z[M].sort_values('i')[['i','j']].values:
            if i-last.get(j,-999)>=gap:o.append((i,j));last[j]=i
        return np.array(o).T
    step=np.zeros(C.shape,bool);step[::21]=True; chg=SUM-np.vstack([np.zeros((42,C.shape[1])),SUM[:-42]]); hh=mom.rank(axis=1,pct=True).values
    lev={'keine Meldung, starke Aktie':(SUM==0)&step&(hh>=.67),'Meldung ≥1 %, starke Aktie':(SUM>=1)&step&(hh>=.67),'keine Meldung, schwache Aktie':(SUM==0)&step&(hh<=.33),'Summe ≥ 1 %':(SUM>=1)&step,'Summe ≥ 3 %':(SUM>=3)&step,'Summe ≥ 5 %':(SUM>=5)&step,'4+ Leerverkäufer':(CNT>=4)&step,'Summe +1 Punkt in 2 Mon.':(chg>=1)&step,'Summe −1 Punkt in 2 Mon.':(chg<=-1)&step,'keine Meldung':(SUM==0)&step,'Summe ≥3 %, starke Aktie':(SUM>=3)&step&(hh>=.67),'Summe ≥3 %, schwache Aktie':(SUM>=3)&step&(hh<=.33)}
    print(reg,C.shape,'Meldungen im Universum',len(Z),'Aktien',Z.j.nunique(),'Mitte',(EP+pd.Timedelta(days=int(mid))).date())
    for h in(5,21,63,126):
        X,F=excess(C,cell,h); print(f'--- {reg} {h} Handelstage')
        for k,m in(('neuer Leerverkäufer ≥0,5 %',new),('erster überhaupt',first),('stockt auf',up),('verringert',dn),('steigt aus',ex)): i,j=dd(m); print(k.ljust(30),stat(X,i,j,d,mid),'| roh',f'{100*np.nanmean(F[i,j]):+.1f}')
        for k,m in lev.items(): i,j=np.where(m); print(k.ljust(30),stat(X,i,j,d,mid),'| roh',f'{100*np.nanmean(F[i,j]):+.1f}')
    mn=C[::-1].rolling(63,min_periods=63).min()[::-1].shift(-1); Y=((mn/C-1)<=-.2).astype(float).where(mn.notna()).values; X=np.full(Y.shape,np.nan)
    for i in range(150,len(d)):
        g=np.isfinite(Y[i])&np.isfinite(cell[i]); 
        if g.sum()<30: continue
        c=cell[i][g].astype(int); s=np.bincount(c,Y[i][g]);m=np.bincount(c);X[i,g]=np.where(m[c]>=4,Y[i][g]-(s[c]-Y[i][g])/np.maximum(m[c]-1,1),np.nan)
    print('--- Einbruch ≥20 % in 3M'); 
    for k,m in lev.items(): i,j=np.where(m); print(k.ljust(30),stat(X,i,j,d,mid),'| roh',f'{100*np.nanmean(Y[i,j]):.1f} %')
    i,j=dd(new); print('neuer Leerverkäufer'.ljust(30),stat(X,i,j,d,mid),'| roh',f'{100*np.nanmean(Y[i,j]):.1f} %')
