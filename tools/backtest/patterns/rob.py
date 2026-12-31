# Mustersuche (31.12.2026), Ergebnis im Projektdokument „mustersuche-kurse-volumen“. Arbeitsordner mit bars.json (../bars.json) und ev.json aus tools/backtest/formations; erst scan.py, dann rob.py (Region oben in der Schleife).
import re,numpy as np,pandas as pd
src=open('scan.py').read().split("out=[];evo=[]")[0]; exec(src)
_f=None
EV=pd.DataFrame([{k:e.get(k) for k in('sym','g','d','day','vol','bk')} for e in json.load(open('ev.json'))]); EV=EV[EV.vol.notna()]
def ct(x,dd):
    q=pd.Series(x).groupby(dd//91).agg(['sum','size']); m=x.mean(); return m,m/(np.sqrt(((q['sum']-m*q['size'])**2).sum())/len(x))
for reg in('EU',):
    C,H,L,V=panel(reg); R,M,s,ev=signals(C,H,L,V); d=np.array(C.index); mid=d[len(d)//2+190]
    tr=np.maximum(H-L,np.maximum((H-C.shift()).abs(),(L-C.shift()).abs())); atr=tr.rolling(14).mean(); mv=((C-C.shift())/atr.shift()).values; rv=(V/V.rolling(50,min_periods=35).median().shift().replace(0,np.nan)).values
    turn=(C*V).rolling(63,min_periods=40).median(); q=lambda X,n:np.floor(X.rank(axis=1,pct=True).values*n*.9999)
    A,T,W=q(s['REF ATRP'],5),q(turn,5),q(s['REF Momentum 6/12M'],3); cell=A*100+T*10+W
    liq=(T>=1)
    days_v=np.nanmean(rv>=3,axis=1)
    sets={'V>=3, Kurs steht':(rv>=3)&(abs(mv)<.5),'V>=3, steht, ohne illiquidestes Fünftel':(rv>=3)&(abs(mv)<.5)&liq,'V>=3, steht, ohne Massentage (>8% der Titel)':(rv>=3)&(abs(mv)<.5)&liq&(days_v<.08)[:,None],'V>=3, steht, liquideste 40%':(rv>=3)&(abs(mv)<.5)&(T>=3),
     'V 1.5-3, steht':(rv>=1.5)&(rv<3)&(abs(mv)<.5)&liq,'V<0.7, steht':(rv<.7)&(abs(mv)<.5)&liq,'V>=3, Kurs +0.5..2':(rv>=3)&(mv>=.5)&(mv<2)&liq,'V>=3, Kurs -2..-0.5':(rv>=3)&(mv<=-.5)&(mv>-2)&liq,'Sprung>=2 ATR, V<1.5':(rv<1.5)&(mv>=2)&liq,'Sprung>=2 ATR, V>=3':(rv>=3)&(mv>=2)&liq,'Sturz<=-2 ATR, V<1.5':(rv<1.5)&(mv<=-2)&liq}
    for h in(5,21,63):
        F=(C.shift(-1-h)/C.shift(-1)-1).clip(-1,1).values; BX=np.full(F.shape,np.nan); U=np.full(F.shape,np.nan)
        for i in range(260,len(d)-h-1):
            g=np.isfinite(F[i])&np.isfinite(cell[i]); fs=pd.Series(F[i][g]); c=cell[i][g]; gb=fs.groupby(c); n=gb.transform('size'); m=(gb.transform('sum')-fs)/(n-1); BX[i,g]=np.where(n>=4,F[i][g]-m,np.nan); me=pd.Series(F[i][g]).groupby(c).transform('median'); U[i,g]=np.where(n>=4,(F[i][g]>me).astype(float)-(F[i][g]<me).astype(float),np.nan)
        # je Aktie zentriert: zieht dauerhafte Unterschiede (Überlebende) ab
        sm=np.nanmean(BX,axis=0); D=BX-sm
        print(f'--- {reg} {h} Tage: gegen Titel mit gleicher Schwankung, Umsatz, Stärke am selben Tag')
        col={c:n for n,c in enumerate(C.columns)}; row={x:n for n,x in enumerate(d)}; Z=EV[(EV.g==('USA' if reg=='USA' else 'Europa'))&EV.sym.isin(col)&EV.day.isin(row)]
        for dr in(1,-1):
            for nm,lo,hi in(('>=2,5',2.5,1e9),('1-2,5',1,2.5),('<1',0,1)):
                z=Z[(Z.d==dr)&(Z.vol>=lo)&(Z.vol<hi)]; e=np.zeros(BX.shape,bool); e[[row[x] for x in z.day],[col[x] for x in z.sym]]=True; sets[f'FORMATION {"hoch" if dr>0 else "runter"} Vol {nm}']=e
        for k,e in sets.items():
            i,j=np.where(e&np.isfinite(BX)); x=BX[i,j]; y=D[i,j]; m,t=ct(x,d[i]); m2,t2=ct(y,d[i]); a=x[d[i]<mid].mean(); b=x[d[i]>=mid].mean(); w=np.clip(x,*np.quantile(x,[.02,.98])); 
            per=pd.Series(x).groupby(j).mean(); print(k.ljust(46),f'n{len(x):6d} {100*m:+.2f} (t{t:.1f}) H {100*a:+.2f}/{100*b:+.2f} | Aktie zentriert {100*m2:+.2f} (t{t2:.1f}) | gestutzt {100*w.mean():+.2f} | über Vergleichsmedian {50+50*np.nanmean(U[i,j]):.1f}% | Aktien im Plus {100*(per>0).mean():.0f}%')
    # Kalender
    dt=pd.to_datetime(d,unit='D'); m=M.values[1:]; dt=dt[1:]; g=pd.Series(dt.year*100+dt.month); pos=g.groupby(g).cumcount().values; rem=g.groupby(g).transform('size').values-1-pos
    def cal(n,mask): 
        a,b=m[mask],m[~mask]; t=(a.mean()-b.mean())/np.sqrt(a.var()/len(a)+b.var()/len(b)); hh=[1e4*(m[mask&z].mean()-m[~mask&z].mean()) for z in(d[1:]<mid,d[1:]>=mid)]; print(f'{reg} {n:28s} {1e4*a.mean():+.1f} gegen {1e4*b.mean():+.1f} Basispunkte/Tag t{t:.1f} Hälften {hh[0]:+.0f}/{hh[1]:+.0f}')
    cal('Monatswechsel (-1..+3)',(rem==0)|(pos<=2)); cal('Monatsmitte (10.-15. T)',(pos>=9)&(pos<=14))
    for i,w in enumerate(['Mo','Di','Mi','Do','Fr']): cal(w,dt.weekday.values==i)
    for i in range(1,13): cal(f'Monat {i}',dt.month.values==i)
    cal('vor Feiertag',np.r_[np.diff(d[1:])>=4,False]); cal('Mai-Okt',(dt.month.values>=5)&(dt.month.values<=10))
