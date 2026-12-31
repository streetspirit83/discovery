# Insiderkäufe und Leerverkäufe (31.12.2026), Ergebnis im Projektdokument „insider-und-leerverkaeufer“. Reihenfolge: get.py (FINRA, OpenInsider), load-eu.mjs (nach ISIN-Liste) und US-Kurse wie tools/backtest/formations/load.mjs, dann ins, sho, rob, eu. Daten nicht einchecken.
import json,re,glob,numpy as np,pandas as pd,warnings; warnings.filterwarnings('ignore')
EP=pd.Timestamp('1970-01-01')
def panel(f,reg=None):
    S=[x for x in json.load(open(f)) if reg is None or x['region']==reg]; g=lambda k:pd.DataFrame({x['sym']:pd.Series([b[k] for b in x['b']],index=[b[0] for b in x['b']],dtype='float64') for x in S if len({b[0] for b in x['b']})==len(x['b'])}).sort_index()
    C=g(3); n=C.notna().sum(axis=1); C=C[n>.6*n.rolling(60,min_periods=1).max()]; H,L,V=[g(k).reindex(C.index) for k in(1,2,4)]; live=C.notna(); C=C.ffill(limit=5); return C,H.fillna(C),L.fillna(C),V.where(live),{x['sym']:x.get('isin') for x in S}
def base(C,H,L,V):
    tr=np.maximum(H-L,np.maximum((H-C.shift()).abs(),(L-C.shift()).abs())); atrp=tr.rolling(14).mean()/C; turn=(C*V).rolling(63,min_periods=40).median(); r3=C/C.shift(63)-1; mom=((C.shift(21)/C.shift(147)-1)+(C.shift(21)/C.shift(252)-1))/2
    return atrp,turn,r3,mom
q=lambda X,n:np.floor(X.rank(axis=1,pct=True).values*n*.9999)
def excess(C,cell,h,lo=150):
    F=(C.shift(-h)/C-1).clip(-1,1.5).values; X=np.full(F.shape,np.nan)
    for i in range(lo,len(F)-h):
        g=np.isfinite(F[i])&np.isfinite(cell[i]); c=cell[i][g].astype(int); y=F[i][g]; s=np.bincount(c,y); n=np.bincount(c); m=(s[c]-y)/np.maximum(n[c]-1,1); X[i,g]=np.where(n[c]>=4,y-m,np.nan)
    return X,F
def stat(X,I,J,d,mid):
    x=X[I,J]; ok=np.isfinite(x); x=x[ok]; dd=d[I][ok]; jj=J[ok]
    if len(x)<40: return f'n{len(x)} zu wenig'
    def t(v,k): 
        z=pd.Series(v).groupby(k//91).agg(['sum','size']); m=v.mean(); return m,m/np.sqrt(((z['sum']-m*z['size'])**2).sum())*len(v)
    m,tt=t(x,dd); a=x[dd<mid]; b=x[dd>=mid]; return f'n{len(x):5d} {100*m:+.2f} (t{tt:.1f}) H {100*a.mean():+.1f}/{100*b.mean():+.1f} med {100*np.median(x):+.1f} besser {100*(x>0).mean():.0f}%'
