"""Build both aggregate figures locally. Do not release the participant table."""
import matplotlib
matplotlib.use('Agg')
from matplotlib import pyplot as plt
import pandas as pd,numpy as np,json,os
from pathlib import Path
D=Path(os.getenv('STUTTER_WORK','local_data'));o=D/'extension'
q=json.loads((o/'StutterPilot_results.json').read_text())
ink='#172441';sub='#445675';blue='#5544d4';green='#007969';amber='#b14a20'
plt.rcParams.update({'font.size':10.5,'font.family':'DejaVu Sans','axes.spines.top':False,'axes.spines.right':False,'axes.edgecolor':'#ccd5e6','text.color':ink,'axes.labelcolor':ink,'xtick.color':sub,'ytick.color':sub,'axes.titlecolor':ink,'axes.titleweight':'bold'})
def fig(t,note,size=(11.8,5.35)):
 f,axes=plt.subplots(1,2,figsize=size)
 f.subplots_adjust(top=.76,bottom=.205,left=.079,right=.97,wspace=.30)
 f.text(.043,.906,t,weight='bold',fontsize=18)
 f.text(.043,.843,note,fontsize=11,color=sub)
 for a in axes:
    a.tick_params(length=0,pad=7);a.set_axisbelow(True);a.grid(axis='y',color='#e0e5ef',lw=.8)
 return f,*axes
def save(f,n,legend):
 f.text(.043,.034,legend,color=sub,fontsize=10)
 f.savefig(o/(n+'.png'),dpi=190)
 plt.close(f)
def agreement(primary=False):
 df=pd.read_csv(D/'run/local_predictions.csv')
 cut=np.array(q['thresholds'][:4])
 df['flag']=(df[['p_'+k for k in q['event_order'][:4]]].values>=cut).any(axis=1)
 a=df.groupby('pid').agg(n=('flag','size'),x=('reference','mean'),y=('flag','mean')).query('n>=8')
 if primary:a['y']=df.groupby('pid').risk.mean().reindex(a.index)
 x=a.x*100;y=a.y*100
 stats=q['guest_calibrated' if primary else 'guest_thresholded']['8']
 assert len(a)==40 and np.isclose((y-x).mean(),stats['bias'][0],atol=0.0001)
 f,l,r=fig('Primary analysis · Guest-level agreement' if primary else 'Secondary analysis · Guest-level agreement','Each dot represents one inferred guest with at least eight clips. The four-event measure excludes filler-only clips.')
 for ax,xx,yy in [(l,x,y),(r,(x+y)/2,y-x)]:ax.scatter(xx,yy,color=blue,edgecolors='white',linewidth=.9,s=51,zorder=4,alpha=.88)
 l.set(xlim=(-4,104),ylim=(-5,105),xlabel='Human majority (%)',ylabel='Mean calibrated score × 100' if primary else 'Model (%)')
 l.plot([0,100],[0,100],'--',color=sub,lw=1.2)
 l.text(.025,.89,'ICC(A,1) = %.3f'%stats['ICC_A1'][0],transform=l.transAxes,weight='bold',fontsize=11)
 l.set_title('Calibrated score vs. listener rate' if primary else 'Flagged clip rate',loc='left',pad=9)
 r.set(xlim=(-3,101),ylim=(min(-40,(y-x).min()-5),max(38,(y-x).max()+5)),xlabel='Pair mean (%)',ylabel='Model minus human (points)')
 r.set_title('Bland–Altman differences',loc='left',pad=9)
 for k in ['lower','bias','upper']:
    z=stats[k][0];c=amber if k=='bias' else sub
    r.axhline(z,color=c,lw=1.5,ls='-' if k=='bias' else '--');r.text(100,z,'%+.1f'%z,ha='right',va='center',color=c,weight='bold',bbox=dict(fc='white',ec='none',pad=1.8),zorder=5)
 save(f,'Figure_1_Primary' if primary else 'Figure_1_Agreement','n = 40    •    Left dashed line: equality. Right dashed lines: 95% limits of agreement. Orange: mean difference. Rates refer to clips.')
def deletion():
 f,l,r=fig('Which disfluencies disappeared from the transcript?','Whisper Base and Small on the same 196 clips. Each target has 100 examples, with four clips contributing to both.')
 for ax,metric,name in [(l,'certain_deletion','Deletion required by alignment'),(r,'lost','Exact pattern missing')]:
    ax.set_title(name,loc='left',pad=9)
    for i,model in enumerate(['base','small']):
        g={row['kind']:row for row in q['asr'][model] if row['endpoint']==metric}
        for j,k in enumerate(['repeat','filler']):
            row=g[k];x=j+(i-.5)*.36;y=100*row['fraction'];lo=100*row['lo'];hi=100*row['hi']
            ax.bar(x,y,width=.31,color=[blue,green][i],label=model.title() if j==0 else None,zorder=2)
            ax.errorbar([x],[y],yerr=[[y-lo],[hi-y]],capsize=5,color=ink,lw=1.5,zorder=3)
            ax.text(x,9,'%d%%'%round(y),color='white',fontsize=12,fontweight='bold',ha='center')
    ax.set(xticks=[0,1],xticklabels=['Word repetition','Um or uh'],ylim=(0,102),ylabel='Targets (%)')
 f.legend(*l.get_legend_handles_labels(),loc='lower center',ncol=2,frameon=False,bbox_to_anchor=(.5,.075))
 save(f,'Figure_2_Whisper','Whiskers show 95% episode bootstrap intervals. A missing pattern may reflect substitution or rewording as well as deletion.')
if __name__=='__main__':agreement(True);agreement();deletion()
