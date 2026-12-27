import json,sys,time
S='/root/b/'
F='/tmp/claude-0/-home-user/93c57582-79d6-5861-b818-b96aca517d44/scratchpad/artifact-files/2d02ec96-321f-4ed1-ae04-1901ebd499e1/project/canvas.json'
def rows(c,B,y,titles,heads):
    def note(i,text,y):
        c['notes'][i]={'kind':'title1','maxW':4046,'x':0,'y':y,'w':240,'page':'proposals','text':text}
        if i not in c.setdefault('noteOrder',[]): c['noteOrder'].append(i)
    note('b11-head',heads,y); y+=700
    for m in [b for b in B if 'parent' not in b]:
        row=[m]+[b for b in B if b.get('parent')==m['name']]
        note('b11-title-'+m['name'],m['title'],y); y+=260; x=0
        for b in row:
            k=b['name']+'.dc.html'
            c['boards'][k]={'x':x,'y':y,'w':b['w'],'h':b['h'],'title':b['title'],'is_interactive':True,'page':'proposals'}
            if k not in c['order']: c['order'].append(k)
            x+=b['w']+80
        y+=max(b['h'] for b in row)+260
    return y
# clinic
c=json.load(open(F)); snap=lambda:json.dumps([{k:v for k,v in c['boards'].items() if not k.startswith('A11b')},{k:v for k,v in c['notes'].items() if not k.startswith('b11-')}],sort_keys=True)
b0=snap()
mine=lambda k:k.startswith('A11b') or k.startswith('b11-')
P=[v['y']+v['h'] for k,v in c['boards'].items() if v.get('page')=='proposals' and not mine(k)]+[v['y']+300 for k,v in c['notes'].items() if v.get('page')=='proposals' and not mine(k)]
y=c['notes']['b11-head']['y'] if 'b11-head' in c['notes'] else max(P)+1400
B=json.load(open(S+'cl/gen/boards.json'))
i=[n for n,b in enumerate(B) if b['name']=='A11bIssuePhone'][0]
B.insert(i+1,dict(name='A11bIssueDialog',title='نافذة الإصدار وحدها',w=1100,h=1000,parent='A11bIssue'))
B.append(dict(name='A11bTv',title='رمز الوصول على شاشة الانتظار',w=2264,h=1080))
bot=rows(c,B,y,None,'A-11b · ما يضيفه تطبيق المريض إلى العيادة · للاعتماد')
assert b0==snap(); json.dump(c,open(S+'web-canvas.json','w'),ensure_ascii=False)
print('web y',y,'bottom',bot,len(c['boards']))
# app
now=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
a={'v':3,'createdOnFiles':{'v':1,'at':now},'title':'Shifa Screens · Patient app','launch':{'view':'canvas','page':'proposals'},'pages':[{'id':'proposals','name':'Proposals'}],'boards':{},'order':[],'notes':{},'noteOrder':[],'designSystems':[dict(next(d for d in c['designSystems'] if d['namespace']=='shifa'),copiedAt=now)]}
B=json.load(open(S+'gen/boards.json'))
print('app bottom',rows(a,B,0,None,'A-11b · تطبيق المريض · للاعتماد'),a['designSystems'],c['pages'],c['launch'])
json.dump(a,open(S+'app-canvas.json','w'),ensure_ascii=False)
import glob,os
print(set(os.path.basename(f) for f in glob.glob(S+'app/*.dc.html'))^set(a['boards'])); print([k for k in c['boards'] if k.startswith('A11b') and not os.path.exists(S+'web/'+k)], [os.path.basename(f) for f in glob.glob(S+'web/A11b*') if os.path.basename(f) not in c['boards']])
