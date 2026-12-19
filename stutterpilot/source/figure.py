"""Recreate the paired plot locally from evaluated outputs. Run after reproduce.py."""
import os,json,sys
from pathlib import Path
import matplotlib.pyplot as plt
import pandas as pd
f=Path(os.environ.get('STUTTER_WORK','local_data'))/'run/results'
a=pd.read_csv(f/'guest_rates.csv').query("primary")
v=json.loads((f/'agreement.json').read_text())['8']
assert len(a)==v['n']
plt.rcParams.update({'font.size':11,'axes.spines.top':False,'axes.spines.right':False,'axes.edgecolor':'#bed0d2','axes.labelcolor':'#244151','xtick.color':'#425f70','ytick.color':'#425f70','axes.titlecolor':'#14384a','axes.titleweight':'bold'})
fig,(l,r)=plt.subplots(1,2,figsize=(10.5,4.1))
fig.subplots_adjust(left=.078,right=.98,bottom=.186,top=.846,wspace=.33)
for ax,x,y,title in [(l,a.consensus,a.model,'A   |   Event rates by guest'),(r,a.pair_mean,a['diff'],'B   |   Bland–Altman differences')]:
 ax.set_title(title,loc='left',pad=13)
 ax.grid(axis='y',linewidth=.6,color='#dce6e7')
 ax.set_axisbelow(True)
 ax.tick_params(length=0,pad=6)
 ax.scatter(x,y,s=48,color='#027a72',edgecolors='white',lw=.8,alpha=.90,zorder=3)
l.set(xlim=(-3,83),ylim=(-3,83),xticks=range(0,81,20),yticks=range(0,81,20),xlabel='SEP majority rate (%)',ylabel='Model rate (%)')
l.plot([0,80],[0,80],color='#637b8d',linestyle='--',linewidth=1.3)
l.text(3,71,'ICC(A,1) = %.3f'%v['ICC_A1'][0],color='#14384a',weight='bold')
r.set(xlim=(0,86),ylim=(-42,31),xticks=range(0,81,20),yticks=range(-40,31,10),xlabel='Mean of both rates (%)',ylabel='Model − SEP (percentage points)')
r.axhline(0,color='#748b97',lw=.9)
for k in ['lower','upper','bias']:
 y=v[k][0];col='#9f4219' if k=='bias' else '#4e6272'
 r.axhline(y,color=col,lw=1.6,linestyle='-' if k=='bias' else '--')
 r.text(85,y,('%+.1f'%y).replace('-','−'),color=col,weight='bold',ha='right',va='center',bbox=dict(fc='white',ec='none',pad=1.2))
fig.text(.5,.017,'One dot per inferred guest (n = 40)   •   At least eight clips each   •   Rates refer to three-second clips, not syllables.',ha='center',color='#425f70',size=10.5)
fig.savefig(sys.argv[1] if len(sys.argv)>1 else 'StutterPilot_v3_Agreement.png',dpi=210)
