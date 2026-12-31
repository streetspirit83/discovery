# Mustersuche (31.12.2026), Ergebnis im Projektdokument „mustersuche-kurse-volumen“. Arbeitsordner mit bars.json (../bars.json) und ev.json aus tools/backtest/formations; erst scan.py, dann rob.py (Region oben in der Schleife).
import json,numpy as np,pandas as pd,warnings; warnings.filterwarnings('ignore')
B=json.load(open('../bars.json'))
def panel(reg):
    S=[x for x in B if (x['region']=='USA')==(reg=='USA')]; f=lambda k:pd.DataFrame({x['sym']:pd.Series({b[0]:b[k] for b in x['b']}) for x in S}).sort_index()
    C=f(3); ok=C.notna().sum(axis=1)>0.5*C.notna().sum(axis=1).max(); ok|= C.index<C.index[0]; C=C[ok]; H,L,V=[f(k).reindex(C.index) for k in(1,2,4)]
    live=C.notna(); C=C.ffill(limit=5); return C,H.fillna(C),L.fillna(C),V.where(live)
def lags(X,n): return X.shift(n)
def signals(C,H,L,V):
    R=C.pct_change(fill_method=None).clip(-.5,.5); M=R.mean(axis=1); r=lambda a,b:C.shift(a)/C.shift(b)-1
    tr=np.maximum(H-L,np.maximum((H-C.shift()).abs(),(L-C.shift()).abs())); atr=tr.rolling(14).mean(); atrp=atr/C
    vm=V.rolling(252,min_periods=150).median().replace(0,np.nan); v50=V.rolling(50,min_periods=35).median().shift().replace(0,np.nan); rv=V/v50
    m2=M.rolling(252).var(); cov=R.rolling(252,min_periods=200).cov(M) if False else ((R.mul(M,axis=0)).rolling(252,min_periods=200).mean()-R.rolling(252,min_periods=200).mean().mul(M.rolling(252).mean(),axis=0))
    beta=cov.div(m2,axis=0); E=R-beta.shift().mul(M,axis=0); sg=np.sign(R)
    s={}
    s['REF Momentum 6/12M']=((r(21,147)+r(21,252))/2)/R.rolling(252,min_periods=200).std()
    s['REF Woche']=r(0,5); s['REF ATRP']=atrp
    s['Saison gleicher Monat Vorjahre']=sum((r(-22+252*k,-1+252*k)).sub(r(-22+252*k,-1+252*k).mean(axis=1),axis=0) for k in(1,2,3))/3
    s['Größter Tagessprung 1M (Lotterie)']=R.rolling(21).max()
    s['Schiefe 6M']=R.rolling(126,min_periods=100).skew()
    s['Eigenstärke ohne Markt 12M']=E.rolling(231,min_periods=180).sum().shift(21)/E.rolling(231,min_periods=180).std().shift(21)
    s['Beta']=beta
    s['Langfristverlierer (3J bis 1J, hoch=Gewinner)']=r(252,756)
    s['Mittleres Momentum 12-7M']=r(126,252)
    s['Handelsaktivität 1M gegen Jahr']=V.rolling(21,min_periods=15).mean()/vm
    s['Aktivität 1W gegen Jahr']=V.rolling(5,min_periods=4).mean()/vm
    s['Akkumulation 3M']=(V*sg).rolling(63,min_periods=45).sum()/V.rolling(63,min_periods=45).sum()
    s['Akkumulation ohne Kurs 3M']=s['Akkumulation 3M'].rank(axis=1,pct=True)-r(0,63).rank(axis=1,pct=True)
    s['Illiquidität']=(R.abs()/(C*V).replace(0,np.nan)).rolling(63,min_periods=40).mean()
    s['Rendite an Volumentagen 3M']=(R.sub(M,axis=0)).where(rv>=2.5,0).rolling(63).sum()
    s['Rendite an ruhigen Tagen 3M']=(R.sub(M,axis=0)).where(rv<2.5,0).rolling(63).sum()
    s['Schluss in Tagesspanne 1M']=((C-L)/(H-L).replace(0,np.nan)).rolling(21,min_periods=15).mean()
    s['Schwankung zieht an (14T/126T)']=atr/tr.rolling(126).mean()
    s['Abwärtsanteil der Schwankung']=(R.clip(upper=0)**2).rolling(126).sum()/(R**2).rolling(126).sum()
    s['Tage seit 52W-Hoch']=C.rolling(252,min_periods=200).apply(lambda a:len(a)-1-np.argmax(a),raw=True)
    s['Gleichlauf mit Markt 6M']=((R.mul(M,axis=0)).rolling(126).mean()-R.rolling(126).mean().mul(M.rolling(126).mean(),axis=0))/(R.rolling(126).std().mul(M.rolling(126).std(),axis=0))
    s['Eigene Tagesumkehr (Autokorr. 6M)']=(R*R.shift()).rolling(126).mean()/(R**2).rolling(126).mean()
    s['Monatsumkehr ohne Volumentage']=(R.sub(M,axis=0)).where(rv<2.5,0).rolling(21).sum()
    s['Woche bei hohem Volumen']=(R.sub(M,axis=0)).where(rv>=2,0).rolling(5).sum()
    ev={}
    mv=(C-C.shift())/atr.shift()
    ev['Volumen ≥3x, Kurs steht (<0,5 ATR)']=(rv>=3)&(mv.abs()<.5)
    ev['Sprung ≥3 ATR, Volumen ≥3x']=(rv>=3)&(mv>=3); ev['Sturz ≤−3 ATR, Volumen ≥3x']=(rv>=3)&(mv<=-3)
    ev['Sprung ≥3 ATR ohne Volumen (<1,5x)']=(rv<1.5)&(mv>=2); ev['Sturz ohne Volumen (<1,5x)']=(rv<1.5)&(mv<=-2)
    hi=C.rolling(252,min_periods=250).max(); nh=(C>=hi); ev['Erstes Jahreshoch seit ≥6 Monaten']=nh&(nh.shift().rolling(126).sum()==0)
    lo=C.rolling(252,min_periods=250).min(); nl=(C<=lo); ev['Erstes Jahrestief seit ≥6 Monaten']=nl&(nl.shift().rolling(126).sum()==0)
    ev['6 Minustage in Folge']=(R<0).rolling(6).sum()==6; ev['6 Plustage in Folge']=(R>0).rolling(6).sum()==6
    n7=(H-L)<=(H-L).rolling(20).min(); ev['Engster Tag seit 20 T']=n7
    hr=(H-L)/atr.shift(); ev['Umkehrtag: neues 20T-Tief, Schluss im oberen Viertel']=(L<=L.rolling(20).min())&(((C-L)/(H-L))>.75)&(hr>1); ev['Umkehrtag oben: neues 20T-Hoch, Schluss im unteren Viertel']=(H>=H.rolling(20).max())&(((C-L)/(H-L))<.25)&(hr>1)
    return R,M,s,ev
def blockt(x,d,n=63):
    x=pd.Series(x,index=d).dropna(); 
    if len(x)<20: return np.nan,np.nan
    b=x.groupby((x.index//91)).mean(); w=x.groupby((x.index//91)).size(); m=x.mean(); se=np.sqrt((((b-m)*w)**2).sum())/w.sum(); return m,m/se
out=[];evo=[];cal={}
for reg in('USA','EU'):
    C,H,L,V=panel(reg); print(reg,C.shape); R,M,s,ev=signals(C,H,L,V); d=np.array(C.index); mid=d[len(d)//2+190]; cal[reg]=M
    rk={k:s[k].rank(axis=1,pct=True) for k in s}; ctl=[rk['REF Momentum 6/12M'],rk['REF Woche'],rk['REF ATRP']]
    for h in(5,21,63):
        F=(C.shift(-1-h)/C.shift(-1)-1).clip(-1,2); fr=F.rank(axis=1,pct=True); rows=range(760 if h else 0,len(d)-h-1,5); X=F.sub(F.mean(axis=1),axis=0).values
        for k in s:
            ic=[];ric=[];sp=[];md=[];dd=[]
            A=rk[k].values
            for i in rows:
                a=A[i];g=np.isfinite(a)&np.isfinite(X[i]); 
                if g.sum()<150: continue
                y=fr.values[i][g];x=a[g];ic.append(np.corrcoef(x,y)[0,1]);dd.append(d[i]); 
                if k.startswith('REF'): ric.append(np.nan)
                else:
                    Z=np.column_stack([np.ones(g.sum())]+[np.nan_to_num(c.values[i][g],nan=.5) for c in ctl]); q=x-Z@np.linalg.lstsq(Z,x,rcond=None)[0]; ric.append(np.corrcoef(q,y)[0,1])
                hi,lo=x>=np.quantile(x,.8),x<=np.quantile(x,.2);z=X[i][g];sp.append(z[hi].mean()-z[lo].mean());md.append(np.median(z[hi])-np.median(z[lo]))
            dd=np.array(dd);r=dict(reg=reg,h=h,sig=k)
            for nm,v in(('ic',ic),('ric',ric),('sp',sp),('md',md)):
                v=np.array(v);r[nm],r[nm+'_t']=blockt(v,dd);r[nm+'1'],r[nm+'1_t']=blockt(v[dd<mid],dd[dd<mid]);r[nm+'2'],r[nm+'2_t']=blockt(v[dd>=mid],dd[dd>=mid])
            out.append(r)
        for k in ev:
            e=ev[k].values.copy(); e[:260]=False; e[len(d)-h-1:]=False; i,j=np.where(e&np.isfinite(X)); x=X[i,j]; r=dict(reg=reg,h=h,sig=k,n=len(x))
            for nm,g in(('',np.ones(len(i),bool)),('1',d[i]<mid),('2',d[i]>=mid)):
                q=pd.Series(x[g]).groupby(d[i][g]//91).agg(['sum','size']);m=x[g].mean();r['m'+nm]=m;r['t'+nm]=m/(np.sqrt(((q['sum']-m*q['size'])**2).sum())/g.sum())
            r['med']=np.median(x);evo.append(r)
pd.to_pickle((out,evo,cal),'scan.pkl')
D=pd.DataFrame(out); p=lambda v:f'{100*v:+.1f}'
for h in(5,21,63):
    print(f'\n=== {h} Tage: IC (t) | bereinigt um Momentum, Woche, ATRP: H1/H2 | Fünftel Spanne Mittel, Median')
    for k in D.sig.unique():
        a=[D[(D.h==h)&(D.sig==k)&(D.reg==g)].iloc[0] for g in('USA','EU')]; key='ic' if k.startswith('REF') else 'ric'; sg=[np.sign(x[key+q]) for x in a for q in'12']; same=abs(sum(sg))==4
        print(('**' if same and min(abs(x[key+'_t']) for x in a)>=2 else '* ' if same else '  '),k[:46].ljust(46),' || '.join(f"{g} IC {p(x.ic)} (t{x.ic_t:.1f}) rein {p(x[key])} (t{x[key+'_t']:.1f}) {p(x[key+'1'])}/{p(x[key+'2'])} Sp {p(x.sp)} (t{x.sp_t:.1f}) med {p(x.md)}" for g,x in zip(('US','EU'),a)))
Q=pd.DataFrame(evo)
for h in(5,21,63):
    print(f'\n=== Ereignisse {h} Tage, gegen Region')
    for k in Q.sig.unique():
        a=[Q[(Q.h==h)&(Q.sig==k)&(Q.reg==g)].iloc[0] for g in('USA','EU')]; same=abs(sum(np.sign(x['m'+q]) for x in a for q in'12'))==4
        print(('**' if same and min(abs(x.t) for x in a)>=2 else '* ' if same else '  '),k[:52].ljust(52),' || '.join(f"{g} n{x.n} {100*x.m:+.2f} (t{x.t:.1f}) {100*x.m1:+.2f}/{100*x.m2:+.2f} med {100*x.med:+.1f}" for g,x in zip(('US','EU'),a)))
