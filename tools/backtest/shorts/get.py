# Insiderkäufe und Leerverkäufe (31.12.2026), Ergebnis im Projektdokument „insider-und-leerverkaeufer“. Reihenfolge: get.py (FINRA, OpenInsider), load-eu.mjs (nach ISIN-Liste) und US-Kurse wie tools/backtest/formations/load.mjs, dann ins, sho, rob, eu. Daten nicht einchecken.
import re,subprocess,time,json,os,datetime as D,concurrent.futures as F,urllib.parse as U
def curl(u,o=None): 
    return subprocess.run(['curl','-s','-m','60','-w','%{http_code}','-o',o or '/tmp/x',u],capture_output=True,text=True).stdout
os.makedirs('si',exist_ok=True); os.makedirs('oi',exist_ok=True)
# FINRA: Stichtage Mitte und Ende des Monats, jeweils letzter Handelstag davor
def si(job):
    y,m,h=job; end=D.date(y,m,15) if h==0 else (D.date(y+(m==12),m%12+1,1)-D.timedelta(1))
    for k in range(6):
        d=end-D.timedelta(k)
        if d.weekday()>4: continue
        o=f'si/{d:%Y%m%d}.csv'
        if os.path.exists(o) and os.path.getsize(o)>1e5: return o
        if curl(f'https://cdn.finra.org/equity/otcmarket/biweekly/shrt{d:%Y%m%d}.csv',o)=='200': return o
        os.path.exists(o) and os.remove(o)
    return f'fehlt {end}'
jobs=[(y,m,h) for y in range(2018,2027) for m in range(1,13) for h in (0,1)]
with F.ThreadPoolExecutor(4) as p: r=list(p.map(si,jobs))
print('FINRA',sum(x.endswith('.csv') for x in r),[x for x in r if x.startswith('fehlt')][:20])
# OpenInsider: Käufe am Markt (P) ab 25.000 USD, je Monat, mit Pause
base='http://openinsider.com/screener?s=&o=&pl=&ph=&ll=&lh=&fd=-1&fdr={}&td=0&tdr=&fdlyl=&fdlyh=&daysago=&xp=1&vl=25&vh=&ocl=&och=&sic1=-1&sicl=100&sich=9999&grp=0&nfl=&nfh=&nil=&nih=&nol=&noh=&v2l=&v2h=&oc2l=&oc2h=&sortcol=0&cnt=1000&page={}'
rows=[]
for y in range(2017,2027):
    for m in range(1,13):
        a=D.date(y,m,1); b=D.date(y+(m==12),m%12+1,1)-D.timedelta(1)
        for pg in range(1,8):
            o=f'oi/{y}{m:02d}_{pg}.html'
            if not os.path.exists(o) or os.path.getsize(o)<9000: c=curl(base.format(U.quote_plus(f'{a:%m/%d/%Y} - {b:%m/%d/%Y}'),pg),o); time.sleep(1.2)
            s=open(o,encoding='utf8',errors='replace').read(); t=re.search(r'<table[^>]*class="tinytable".*?</table>',s,re.S)
            q=[[re.sub(r'<[^>]+>','',x).replace('&nbsp;',' ').strip() for x in re.findall(r'<td[^>]*>(.*?)</td>',z,re.S)] for z in re.findall(r'<tr.*?</tr>',t[0],re.S)] if t else []
            q=[x for x in q if len(x)>=12]; rows+=q
            if len(q)<1000: break
json.dump(rows,open('oi.json','w')); print('OpenInsider',len(rows),rows[0],rows[-1])
