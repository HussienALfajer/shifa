import re,json,sys,html,pathlib,importlib.util
S=pathlib.Path('/root/b/cl'); sys.path.insert(0,'/root/b/cl')
WEB=pathlib.Path('/root/b/web'); ADM=S/'adm'
def dsl(t):
    # <S.Name a="b">label</S.Name> and <S.Name a="b"/>
    def one(m):
        n,a,inner=m.group(1),m.group(2).strip(),m.group(4)
        if n=='Button' and 'variant=' not in a: a='variant="primary" '+a
        if inner is not None and inner.strip(): a+=f' children="{inner.strip()}"'
        return f'<x-import component-from-global-scope="Shifa.{n}" {a}></x-import>'
    t=re.sub(r'<S\.(\w+)((?:[^>"]|"[^"]*")*?)(/>|>([^<]*)</S\.\1>)',one,t)
    assert '<S.' not in t, re.search(r'<S\..{80}',t).group(0)
    t=re.sub(r'\[\[if (!?)([\w.]+)\]\]',lambda m:'<sc-if value="{{ %s }}" hint-placeholder-val="{{ %s }}">'%(m.group(2),'true' if m.group(1) else 'false'),t)
    t=t.replace('[[/if]]','</sc-if>')
    t=re.sub(r'\[\[for ([\w.]+) as (\w+)\]\]',r'<sc-for list="{{ \1 }}" as="\2" hint-placeholder-count="3">',t).replace('[[/for]]','</sc-for>')
    t=re.sub(r'\[\[n (\d+)\]\]',r'<span class="tagN" title="تحسين \1">\1</span>',t)
    t=re.sub(r'\[\[g (\d+)\]\]',r'<span class="tagN gap" title="فجوة \1">ف\1</span>',t)
    assert '[[' not in t, t[t.index('[['):][:80]
    return t
HEAD='''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<title>%s</title>
<script src="./support.js"></script>
<link rel="stylesheet" href="ds/shifa/tokens.css">
<link rel="stylesheet" href="ds/shifa/components/bundle.css">
'''+''.join(f'<link rel="stylesheet" href="a0{i}/a0{i}.css">\n' for i in range(2,10))+'''<link rel="stylesheet" href="a11/a11.css">\n<link rel="stylesheet" href="b11/clinic.css">
<script src="ds/shifa/components/bundle.js"></script>
<script src="a08/a08.js"></script>
<script src="a09/a09.js"></script>
<script src="a11/a11.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700&display=swap">
<style>
body{margin:0}
a{color:var(--shifa-color-brand-primary)}a:hover{color:var(--shifa-color-brand-primary-hover)}
</style>
</helmet>
'''
AHEAD=HEAD.replace(''.join(f'<link rel="stylesheet" href="a0{i}/a0{i}.css">\n' for i in range(2,10)),'<link rel="stylesheet" href="a07/a07-admin.css">\n<link rel="stylesheet" href="a09/a09-admin.css">\n').replace('a11/a11.css','a11/a11-admin.css').replace('<script src="a08/a08.js"></script>\n<script src="a09/a09.js"></script>\n<script src="a11/a11.js"></script>','<script src="a09/a09-admin.js"></script>')
NAV={'owner':[('house','الرئيسية'),('calendar','المواعيد'),('file-text','المرضى'),('users','الفريق'),('buildings','الفروع'),('gear','الإعدادات'),('user','حسابي')],
 'desk':[('house','الرئيسية'),('users','الدور اليوم'),('calendar','المواعيد'),('calendar-plus','طلبات الحجز'),('file-text','المرضى'),('share','الرسائل'),('user','حسابي')],
 'doc':[('house','الرئيسية'),('users','الدور اليوم'),('calendar','المواعيد'),('file-text','المرضى'),('user','حسابي')]}
COUNT={'طلبات الحجز':('reqN','طلبات حجز تنتظر'),'الرسائل':('navN','رسائل بانتظار الإرسال')}
def nav(role,cur,navcount):
    out=''
    for ic,l in NAV[role]:
        if isinstance(cur,dict): cc=' {{ %s }}'%cur[l] if l in cur else ''
        else: cc=' current" aria-current="page' if l==cur else ''
        cnt=''
        if l in COUNT: k,t=COUNT[l]; cnt=f'[[if {k}]]<span class="navCount"><S.CountBadge label="{t}" count="{{{{ {k} }}}}" tone="danger"/></span>[[/if]]'
        item=f'<span class="navItem{cc}"><S.Icon name="{ic}" size="md"/><span class="label">{l}</span>{cnt}</span>'
        out+=item
    return f'<nav class="nav" aria-label="التنقل">{out}</nav>'
BELL='<a class="bell" href="A09Bell.dc.html" aria-label="الإشعارات"><S.IconButton icon="bell" label="الإشعارات" variant="ghost"/>[[if bellN]]<span class="bellN"><S.CountBadge label="إشعارات غير مقروءة" count="{{ bellN }}" tone="danger"/></span>[[/if]]</a>'
def top(bell=BELL):
    return ('<header class="top">[[if isPhone]]<S.IconButton icon="list" label="القائمة" variant="ghost"/>[[/if]]'
    '[[if dark]]<img src="/_blob/7a09d700ffe87093fde95a8e51ecdc26" alt="شفاء">[[/if]][[if light]]<img src="/_blob/c2a52a664bbe6455eb7e81c723d899ed" alt="شفاء">[[/if]]'
    '[[if notPhone]]<S.Menu trigger-label="مجمع النجار الطبي · فرع الشهباء" trigger-variant="ghost" trigger-size="sm" aria-label="العيادة والفرع" items="{{ switcherItems }}"/>[[/if]]'
    '<span class="grow"></span>'+bell+'<S.Avatar name="{{ person }}" size="sm"/></header>')
BANNERS=('[[if support]]<S.PageBanner tone="support" icon="eye" title="دخول الدعم · للقراءة فقط:" text="دعم شفاء يقرأ مجمع النجار الطبي حتى 12:10. لا يُرسل شيء ولا يُغيَّر، وكل فتح يُسجَّل."/>[[/if]]'
 '[[if offline]]<S.PageBanner tone="warning" icon="wifi-slash" title="دون اتصال منذ 12 د:" text="{{ offlineText }}"/>[[/if]]')
STATES='''[[if loading]]<div class="card"><S.Skeleton label="جارٍ التحميل" lines="{{ n.six }}"/></div>[[/if]]
[[if error]]<S.EmptyState icon="warning" title="{{ errT }}" description="لم يصل الرد من الخادم. لم يتغير شيء؛ أعد المحاولة بعد قليل." actions="{{ retryActions }}"/>[[/if]]
[[if noPerm]]<S.EmptyState icon="eye-slash" title="{{ npT }}" description="{{ npD }}"/>[[/if]]'''
def panel(title,note,links):
    l=''.join(f'<a href="{h}.dc.html">{t}</a>' for h,t in links)
    return dsl(f'''<aside class="panel" dir="rtl" aria-label="الحالات">
  <h2>{title} · {{{{ deviceName }}}}</h2>
  <p class="caption" style="margin: 0;">{note}</p>
  <div class="line">
    <button type="button" class="pick {{{{ lightCls }}}}" style="width: auto;" onClick="{{{{ toLight }}}}">فاتح</button>
    <button type="button" class="pick {{{{ darkCls }}}}" style="width: auto;" onClick="{{{{ toDark }}}}">داكن</button>
  </div>
  [[for groups as g]]<div class="group"><span class="groupTitle">{{{{ g.title }}}}</span>[[for g.items as s]]<button type="button" class="pick {{{{ s.cls }}}}" onClick="{{{{ s.pick }}}}">{{{{ s.label }}}}</button>[[/for]]</div>[[/for]]
  <div class="group"><span class="groupTitle">لوحات أخرى</span>{l}</div>
</aside>''')
def props(groups,default,extra,w,h):
    o={'start':{'editor':'enum','options':[{'value':i,'label':l} for g,its in groups for i,l in its],'default':default},
       'theme':{'editor':'enum','options':[{'value':'light','label':'فاتح'},{'value':'dark','label':'داكن'}],'default':'light'}}
    if extra: o['device']={'editor':'enum','options':[{'value':'desktop','label':'سطح المكتب'},{'value':'tablet','label':'لوحي'},{'value':'phone','label':'هاتف'}],'default':'desktop'}
    o['$preview']={'width':w,'height':h}
    return json.dumps(o,ensure_ascii=False).replace('&','&amp;').replace("'",'&#39;')
BOARDS=[]
def board(name,title,body,groups,default,person='سمر قدور',role='desk',cur=None,crumbs=None,phoneFirst=False,note='',links=(),js='',init='{}',devices=(),shell=True,overlay='',height=1500,navcount=True,pre='',raw=False,W=WEB,bell=BELL,winCls='tall',admin=False):
    """body: html inside .vPage; overlay: html inside .win (dialogs); js: function body returning extra values."""
    src=pathlib.Path(W)
    if shell:
        win=BANNERS+top(bell)+'<div class="body">'+nav(role,cur,navcount)+'<main class="main"><div class="vPage">'+STATES+body+'</div></main></div>'+overlay
    else: win=body+overlay
    if raw: main=dsl(f'<div class="board" dir="ltr" lang="ar" data-theme="{{{{ theme }}}}">{win}')
    else: main=dsl(f'<div class="board" dir="ltr" lang="ar" data-theme="{{{{ theme }}}}">\n<div class="win {winCls} {{{{ device }}}}" dir="rtl" data-theme="{{{{ theme }}}}" style="position: relative;">\n{win}\n</div>')
    g=json.dumps([{'title':t,'items':[list(i) for i in its]} for t,its in groups],ensure_ascii=False)
    script=f'''const GROUPS = {g};
const DEF = '{default}';
{pre}
const init = (view) => ({init});
class Component extends DCLogic {{
  constructor(props) {{ super(props); const view = props.start ?? DEF; this.state = {{ view, theme: null, ...init(view) }}; }}
  componentDidUpdate(prev) {{ if (prev.start !== this.props.start) this.go(this.props.start ?? DEF); if (prev.theme !== this.props.theme) this.setState({{ theme: null }}); }}
  go(view) {{ this.setState({{ view, ...init(view) }}); }}
  renderVals() {{
    const A9 = window.A09, A11 = window.A11, view = this.state.view, on = (...ids) => ids.includes(view), iso = A9.iso;
    const c = A9.base(this, GROUPS, on('support') ? 'دعم شفاء' : on('noPerm') ? 'ديما الأحمد' : '{person}');
    const common = {{ loading: on('loading'), error: on('error'), noPerm: on('noPerm'), support: on('support'), offline: on('offline'), ok: !on('loading', 'error', 'noPerm'), lock: on('support', 'offline'), offlineText: 'تقرأ ما وصل قبل الانقطاع. الإرسال والتغيير يحتاجان اتصالًا.', errT: 'تعذّر التحميل', npT: 'هذه الصفحة لمالك العيادة', npD: 'اطلب من مالك العيادة ما تحتاجه منها.', navN: on('noPerm') ? null : 7, reqN: on('noPerm') ? null : 3, hasMsgNav: !on('noPerm'), bellN: on('noPerm') ? null : 3 }};
    const extra = (() => {{ {js} }})() || {{}};
    return {{ ...c, ...common, ...extra }};
  }}
}}'''
    w=1784
    H=AHEAD if admin else HEAD
    out=H%(title+' · A-11b')+main+'\n'+panel(title,note,links)+f"\n</div>\n</x-dc>\n<script type=\"text/x-dc\" data-dc-script data-props='{props(groups,default,True,w,height)}'>\n{script}\n</script>\n</body>\n</html>\n"
    (src/f'{name}.dc.html').write_text(out)
    BOARDS.append(dict(name=name,title=title,w=w,h=height,states=[i for g_,its in groups for i,_ in its],default=default,web=W==WEB))
    for d in devices:
        dw={'tablet':1368,'phone':760}[d]; nm=name+d.capitalize()
        t=H%(title+' · '+d+' · A-11b')+f'<div style="width: {dw}px;">\n<dc-import name="{name}" device="{d}" start="{{{{ start }}}}" theme="{{{{ theme }}}}" hint-size="{dw}px,{height+ (400 if d=="phone" else 0)}px"></dc-import>\n</div>\n</x-dc>\n'
        t+=f"<script type=\"text/x-dc\" data-dc-script data-props='{props(groups,default,False,dw,height+(400 if d=='phone' else 0))}'>\nclass Component extends DCLogic {{\n  renderVals() {{ return {{ start: this.props.start ?? '{default}', theme: this.props.theme ?? 'light' }}; }}\n}}\n</script>\n</body>\n</html>\n"
        (src/f'{nm}.dc.html').write_text(t)
        BOARDS.append(dict(name=nm,title=title+(' · لوحي' if d=='tablet' else ' · هاتف'),w=dw,h=height+(400 if d=='phone' else 0),states=[i for g_,its in groups for i,_ in its],default=default,parent=name,device=d,web=W==WEB))
if __name__=='__main__':
    sys.modules['build']=sys.modules['__main__']
    for f in sorted((S/'gen').glob('c_[1-9]*.py')):
        spec=importlib.util.spec_from_file_location(f.stem,f); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    (S/'gen/boards.json').write_text(json.dumps(BOARDS,ensure_ascii=False,indent=1))
    print(len(BOARDS),'boards')
