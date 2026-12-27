# canvas.py <fresh canvas.json> <web|adm> : adds A-11a boards below everything on page proposals; keeps all else.
import json,sys
S='/root/a11/'
src,which=sys.argv[1:3]; c=json.load(open(src)); before=json.dumps({k:v for k,v in c['boards'].items() if not k.startswith('A11')},sort_keys=True)
B=[b for b in json.load(open(S+'gen/boards.json')) if b['web']==(which=='web')]
mine=lambda k:k.startswith('A11') or k.startswith('a11-')
old=[v['y'] for k,v in c['boards'].items() if k.startswith('A11')]
others=[v['y']+v['h'] for k,v in c['boards'].items() if v.get('page')=='proposals' and not mine(k)]+[v['y']+300 for k,v in c['notes'].items() if v.get('page')=='proposals' and not mine(k)]
# keep the place if already published, else go below all
y=(c['notes']['a11-head']['y'] if 'a11-head' in c['notes'] else max(others)+1400)
def note(i,text,y,x=0):
    c['notes'][i]={'kind':'title1','maxW':4046,'x':x,'y':y,'w':240,'page':'proposals','text':text}
    if i not in c['noteOrder']: c['noteOrder'].append(i)
note('a11-head','A-11a · توثيق الأطباء والصفحة العامة والحجز · للاعتماد',y); y+=700
for m in [b for b in B if 'parent' not in b]:
    row=[m]+[b for b in B if b.get('parent')==m['name']]
    note('a11-title-'+m['name'],m['title'],y); y+=260; x=0
    for b in row:
        k=b['name']+'.dc.html'
        c['boards'][k]={'x':x,'y':y,'w':b['w'],'h':b['h'],'title':b['name']+' · '+b['title'],'is_interactive':True,'page':'proposals'}
        if k not in c['order']: c['order'].append(k)
        x+=b['w']+80
    y+=max(b['h'] for b in row)+260
assert before==json.dumps({k:v for k,v in c['boards'].items() if not k.startswith('A11')},sort_keys=True)
out=S+f'gen/canvas-{which}.json'; json.dump(c,open(out,'w'),ensure_ascii=False,indent=2 if open(src).read(3)[1:2]=='\n' else None); print(out,len(c['boards']),'bottom',y)
