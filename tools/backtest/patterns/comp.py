# Bestandteile von Chartformationen gegen reines Momentum (31.12.2026), Ergebnis im Projektdokument „eval-chartformationen-input“. Neben scan.py mit bars.json im Elternordner starten.
import json,re,numpy as np,pandas as pd
src=open('scan.py').read().split("def lags")[0]; exec(src)
def blockt(x,d):
    x=pd.Series(x,index=d).dropna(); b=x.groupby(x.index//91).mean(); w=x.groupby(x.index//91).size(); m=x.mean(); return m,m/(np.sqrt((((b-m)*w)**2).sum())/w.sum())
rk=lambda X:X.rank(axis=1,pct=True)
for reg in('USA','EU'):
    C,H,L,V=panel(reg); d=np.array(C.index); mid=d[len(d)//2+190]; R=C.pct_change(fill_method=None).clip(-.5,.5)
    tr=np.maximum(H-L,np.maximum((H-C.shift()).abs(),(L-C.shift()).abs())); atr=tr.rolling(14).mean(); atrp=atr/C
    vol=R.rolling(252,min_periods=200).std(); mom=((C.shift(21)/C.shift(147)-1)+(C.shift(21)/C.shift(252)-1))/2/vol; r3=C/C.shift(63)-1; hi=C.rolling(63).max(); v63=V.rolling(63,min_periods=40).median().replace(0,np.nan)
    comp={'Impuls (stärkste 20 T in 63 T)':((C/C.shift(20)-1)/(atrp*20**.5)).rolling(63).max(),'flacher Rücksetzer':-(hi-C)/atr,'kurze Pause (Tage seit 3M-Hoch)':-C.rolling(63).apply(lambda a:len(a)-1-np.argmax(a),raw=True),'enge Schwankung (10/63 T)':-tr.rolling(10).mean()/tr.rolling(63).mean(),'Volumen trocknet aus (10/63 T)':-V.rolling(10,min_periods=6).mean()/v63,'Nähe 52W-Hoch':C/C.rolling(252,min_periods=200).max(),'Relative Stärke 3M':r3,'Ausbruch 20T-Hoch mit Volumen ≥1,5x (letzte 5 T)':((C>C.shift().rolling(20).max())&(V/v63>=1.5)).rolling(5).max().astype(float)}
    K={k:rk(v) for k,v in comp.items()}; M=rk(mom); A=rk(atrp)
    cons=(K['Impuls (stärkste 20 T in 63 T)']+K['flacher Rücksetzer']+K['enge Schwankung (10/63 T)']+K['Volumen trocknet aus (10/63 T)'])/4
    brk=K['Ausbruch 20T-Hoch mit Volumen ≥1,5x (letzte 5 T)']; 
    mix=(25*M+20*K['Relative Stärke 3M']+10*brk.fillna(.5)+10*cons)/65
    S={'NUR Momentum':M,'Konsolidierungsqualität gesamt':cons,'Mischung (25/20/10/10)':mix}|K
    print('\n#####',reg,C.shape)
    for h in(21,63):
        F=(C.shift(-1-h)/C.shift(-1)-1).clip(-1,2); fr=rk(F).values; X=F.sub(F.mean(axis=1),axis=0).values; print(f'-- {h} Tage: IC allein | IC zusätzlich zu Momentum+Schwankung | Hälften | bestes Fünftel gegen alle | nur starke Aktien: oberes gegen unteres Drittel des Merkmals')
        for k,s in S.items():
            a=s.values;ic=[];ri=[];tp=[];st=[];dd=[]
            for i in range(270,len(d)-h-1,5):
                g=np.isfinite(a[i])&np.isfinite(X[i])&np.isfinite(M.values[i])&np.isfinite(A.values[i])
                if g.sum()<150: continue
                x=a[i][g];y=fr[i][g];z=X[i][g];m=M.values[i][g];Z=np.column_stack([np.ones(g.sum()),m,A.values[i][g]]); dd.append(d[i]);ic.append(np.corrcoef(x,y)[0,1]); q=x-Z@np.linalg.lstsq(Z,x,rcond=None)[0]; ri.append(np.nan if k=='NUR Momentum' else np.corrcoef(q,y)[0,1]); tp.append(z[x>=np.quantile(x,.8)].mean())
                w=m>=np.quantile(m,.67); xs=x[w];zs=z[w]; hi_,lo_=np.quantile(xs,.67),np.quantile(xs,.33); st.append(zs[xs>=hi_].mean()-zs[xs<=lo_].mean())
            dd=np.array(dd); ri=np.array(ri); f=lambda v:'%+.1f (t%.1f)'%tuple(np.array(blockt(np.array(v),dd))*[100,1]); H=[100*np.nanmean(ri[dd<mid]),100*np.nanmean(ri[dd>=mid])] if k!='NUR Momentum' else [np.nan]*2
            print(k[:44].ljust(45),f(ic),'|','–' if k=='NUR Momentum' else f(ri),'| %+.1f/%+.1f |'%tuple(H),f(tp),'|',f(st))
