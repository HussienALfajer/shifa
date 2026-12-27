import json,re,pathlib,html
R=pathlib.Path('/root/b'); APP=R/'app'
G=json.load(open(R/'gen/glyphs.json'))
CORE='archive arrow-back arrow-forward bell buildings calendar calendar-plus caret-back caret-down caret-forward caret-up check check-circle clock cloud-check copy dots eye eye-slash file-text gear house info list magnifying-glass minus pencil phone plus printer share sign-out trash user users warning wifi-slash x x-circle blood-drop heart-organ medicines stethoscope syringe'.split()
L=lambda s:'\u2066'+(s.replace(' ','\u00a0') if s[:1].isdigit() else s)+'\u2069'
def S(n,a='',ch=None):
    return f'<x-import component-from-global-scope="Shifa.{n}" {a}'+(f' children="{ch}"' if ch else '')+'></x-import>'
def ic(n,size=''):
    if n in CORE: return S('Icon',f'name="{n}" size="{"sm" if size=="s" else "md"}"')
    return f'<svg class="gl {size}" viewBox="0 0 24 24" aria-hidden="true">{G[n]}</svg>'
def g(n): return f'<span class="tagN gap" title="فجوة {n}">ف{n}</span>'
def m(n): return f'<span class="tagN" title="تحسين {n}">{n}</span>'
def act(to):
    if not to: return ''
    return f' onClick="{{{{ {to} }}}}"' if '.' in to else f' onClick="{{{{ go.{to} }}}}"'
def lnk(l,to='',icon=''): return f'<div class="wrap">{sm(l,to,"ghost",icon)}</div>'
def btn(l,to='',v='primary',icon='',dis=False):
    href=to.startswith('A11b')
    x=S('Button',f'variant="{v}" size="lg"'+(f' start-icon="{icon}"' if icon in CORE else '')+(f' on-click="{{{{ go.{to} }}}}"' if to and not href else '')+(' disabled="{{ yes }}"' if dis else ''),l)
    return f'<a href="{to}.dc.html">{x}</a>' if href else x
def acts(*b): return '<div class="wideB">'+''.join(b)+'</div>'
def sm(l,to='',v='secondary',icon=''):
    href=to.startswith('A11b')
    x=S('Button',f'variant="{v}" size="md"'+(f' start-icon="{icon}"' if icon else '')+(f' on-click="{{{{ go.{to} }}}}"' if to and not href else ''),l)
    return f'<a href="{to}.dc.html">{x}</a>' if href else x
def badge(l,tone='neutral',icon=''): return S('Badge',f'tone="{tone}"'+(f' icon="{icon}"' if icon else ''),l)
def note(tone,icon,t,x):
    icon=icon if icon in CORE else 'info'
    return S('Callout',f'tone="{tone}" icon="{icon}" title="{t}" text="{x}"')
def av(n,s='md'): return S('Avatar',f'name="{n}" size="{s}"')
def inp(l,v='',hint='',err='',ltr=False,icon='',ph='',extra=''):
    return S('Input',f'label="{l}" default-value="{v}"'+(f' hint="{hint}"' if hint else '')+(f' error="{err}"' if err else '')+(' dir="ltr" inputmode="numeric"' if ltr else '')+(f' start-icon="{icon}"' if icon else '')+(f' placeholder="{ph}"' if ph else '')+' '+extra)
def sw(l,on=True,d='',dis=False): return S('Switch',f'default-checked="{{{{ {"yes" if on else "no"} }}}}"'+(f' description="{d}"' if d else '')+(' disabled="{{ yes }}"' if dis else ''),l)
def chk(l,on=False,d=''): return S('Checkbox',f'default-checked="{{{{ {"yes" if on else "no"} }}}}"'+(f' description="{d}"' if d else ''),l)
def li(t,sub='',small='',lead='',end='',to='',cls=''):
    b=(lead or '')+f'<span class="t"><b>{t}</b>'+(f'<span>{sub}</span>' if sub else '')+(f'<small>{small}</small>' if small else '')+'</span>'+(f'<span class="e">{end}</span>' if end else '')
    if not to: return f'<div class="li {cls}">{b}</div>'
    if to.startswith('A11b'): return f'<a class="li {cls}" href="{to}.dc.html">{b}</a>'
    return f'<button type="button" class="li {cls}"{act(to)}>{b}</button>'
def lst(*a): return '<div class="lst">'+''.join(a)+'</div>'
def icb(n,c=''): return f'<span class="icb {c}">{ic(n)}</span>'
NEXT=ic('caret-forward','s')
def crd(*a,cls=''): return f'<section class="crd {cls}">'+''.join(a)+'</section>'
def stk(*a,c=''): return f'<div class="stk {c}">'+''.join(a)+'</div>'
def P(t,c=''): return f'<p class="{c}">{t}</p>'
def h2(t,extra=''): return f'<div class="row2"><h2 class="h2">{t}</h2>{extra}</div>'
def fct(*rows): return '<ul class="fct">'+''.join(f'<li>{ic(i,"s")}<span class="t"><span>{t}</span>'+(f'<small>{s}</small>' if s else '')+'</span></li>' for i,t,s in rows)+'</ul>'
def empty(icon,t,x,*b):
    return f'<div class="stk l ctr" style="align-items: center;">{icb(icon,"mutd round")}<h2 class="h2">{t}</h2><p class="mut">{x}</p></div>'+(acts(*b) if b else '')
def bar(t,back='',end='',root=False):
    bk=''
    if back: bk=(f'<a class="ib" href="{back}.dc.html" aria-label="رجوع">{ic("arrow-back")}</a>' if back.startswith('A11b') else f'<button type="button" class="ib" aria-label="رجوع"{act(back)}>{ic("arrow-back")}</button>')
    return f'<header class="abar {"" if back else "root"}">{bk}<h1>{t}</h1>{end}</header>'
def ib(icon,label,to='',dot=''):
    d=f'<span class="dot">{dot}</span>' if dot else ''
    if to.startswith('A11b'): return f'<a class="ib" href="{to}.dc.html" aria-label="{label}">{ic(icon)}{d}</a>'
    return f'<button type="button" class="ib" aria-label="{label}"{act(to)}>{ic(icon)}{d}</button>'
BELL=lambda n='2':ib('bell','الإشعارات','A11bInbox',n)
TABS=[('home','house','الرئيسية','A11bHome'),('appt','calendar','مواعيدي','A11bAppointments'),('find','magnifying-glass','بحث','A11bSearch'),('file','file-text','ملفي','A11bFile'),('me','user','حسابي','A11bSettings')]
def tabs(cur): return '<nav class="tabs" aria-label="التنقل">'+''.join(f'<a href="{h}.dc.html"'+(' class="on" aria-current="page"' if k==cur else '')+f'><span>{ic(i)}</span><span>{l}</span></a>' for k,i,l,h in TABS)+'</nav>'
def band(icon,t): return f'<div class="band" role="status">{ic(icon,"s")}<span>{t}</span></div>'
OFF=band('wifi-slash','لا اتصال. ترى ما حُفظ على هاتفك اليوم '+L('09:12')+'.')
def scr(title,*body,back='',tab='',end='',top='',foot='',sheet='',snack='',mid=False,nobar=False):
    x=('' if nobar else bar(title,back,end))+top+f'<main class="sc{" mid" if mid else ""}">'+''.join(body)+'</main>'
    if foot: x+=f'<div class="foot">{foot}</div>'
    if tab: x+=tabs(tab)
    return dict(h=f'<div class="scr">{x}</div>'+snack+(f'<div class="scrim"><div class="sheet" role="dialog" aria-modal="true">{sheet}</div></div>' if sheet else ''),sheet=bool(sheet))
def raw(h): return dict(h=f'<div class="scr">{h}</div>',sheet=False)
def snack(t,b='',to=''): return f'<div class="snack" role="status"><span>{t}</span>'+(f'<button type="button"{act(to)}>{b}</button>' if b else '')+'</div>'
PEOPLE=[('ريم أحمد العلي','ريم'),('سلمى خالد العمر','سلمى'),('كريم خالد العمر','كريم'),('أحمد العلي','أحمد')]
class Pk:
    def __init__(s): s.p={}
    def chips(s,key,opts,cur=0,avs=False):
        s.p[key]=[len(opts),cur]
        return '<div class="pbar" role="group">'+''.join(f'<button type="button" class="pchp {"av " if avs and o[0] else ""}{{{{ k.{key}{i} }}}}" onClick="{{{{ p.{key}{i} }}}}">'+(av(o[0],'sm') if avs and o[0] else '')+f'{o[1] if avs else o}</button>' for i,o in enumerate(opts))+'</div>'
    def people(s,key='who',cur=0,all_=True): return s.chips(key,([('','الكل')] if all_ else [])+PEOPLE,cur,True)
    def opts(s,key,opts,cur=-1):
        s.p[key]=[len(opts),cur]
        return '<div class="stk s" role="radiogroup">'+''.join(f'<button type="button" role="radio" class="opt {{{{ k.{key}{i} }}}}" onClick="{{{{ p.{key}{i} }}}}">{o[2] if len(o)>2 else ""}<span class="t"><b>{o[0]}</b>'+(f'<small>{o[1]}</small>' if o[1] else '')+'</span><span class="mk"></span></button>' for i,o in enumerate(opts))+'</div>'
HEAD='''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<title>%s · A-11b</title>
<script src="./support.js"></script>
<link rel="stylesheet" href="ds/shifa/tokens.css">
<link rel="stylesheet" href="ds/shifa/components/bundle.css">
<link rel="stylesheet" href="b11/app.css">
<script src="ds/shifa/components/bundle.js"></script>
<script src="b11/app.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
body{margin:0}
a{color:var(--shifa-color-brand-primary)}a:hover{color:var(--shifa-color-brand-primary-hover)}
</style>
</helmet>
'''
BOARDS=[]
HEIGHTS=json.load(open(R/'gen/heights.json')) if (R/'gen/heights.json').exists() else {}
def app_board(name,title,groups,default,note,links=(),pk=None,data=None,companion=None):
    """groups: [(title,[(id,label,screen dict)])]"""
    st=''.join(f'<sc-if value="{{{{ is.{i} }}}}" hint-placeholder-val="{{{{ {"true" if i==default else "false"} }}}}"><div class="{{{{ appCls }}}}{" hasSheet" if s["sheet"] else ""}" dir="rtl" data-theme="{{{{ theme }}}}" data-state="{i}">{s["h"]}</div></sc-if>\n' for _,its in groups for i,l,s in its)
    lk=''.join(f'<a href="{h}.dc.html">{t}</a>' for h,t in links)
    panel=f'''<sc-if value="{{{{ panelOn }}}}" hint-placeholder-val="{{{{ true }}}}"><aside class="panel" dir="rtl" aria-label="الحالات"><h2>{title} · {{{{ deviceName }}}}</h2><p>{note}</p>
<div class="row"><sc-for list="{{{{ themes }}}}" as="t" hint-placeholder-count="2"><button type="button" class="{{{{ t.cls }}}}" onClick="{{{{ t.pick }}}}">{{{{ t.label }}}}</button></sc-for></div>
<div class="row"><sc-for list="{{{{ devices }}}}" as="t" hint-placeholder-count="3"><button type="button" class="{{{{ t.cls }}}}" onClick="{{{{ t.pick }}}}">{{{{ t.label }}}}</button></sc-for></div>
<sc-for list="{{{{ groups }}}}" as="g" hint-placeholder-count="4"><div class="group"><span class="groupTitle">{{{{ g.title }}}}</span><sc-for list="{{{{ g.items }}}}" as="s" hint-placeholder-count="4"><button type="button" class="{{{{ s.cls }}}}" onClick="{{{{ s.pick }}}}">{{{{ s.label }}}}</button></sc-for></div></sc-for>
<div class="group"><span class="groupTitle">لوحات أخرى</span>{lk}</div></aside></sc-if>'''
    G_=json.dumps([{'title':t,'items':[[i,l] for i,l,_ in its]} for t,its in groups],ensure_ascii=False)
    h=max(900,HEIGHTS.get(name,1400)); w=740
    opts=[{'value':i,'label':l} for t,its in groups for i,l,_ in its]
    def props(w,h,dv='normal',th='light',d=default): return json.dumps({'start':{'editor':'enum','options':opts,'default':d},'theme':{'editor':'enum','options':[{'value':'light','label':'فاتح'},{'value':'dark','label':'داكن'}],'default':th},'device':{'editor':'enum','options':[{'value':'normal','label':'هاتف عادي'},{'value':'small','label':'هاتف صغير'},{'value':'big','label':'نص مضاعف'}],'default':dv},'$preview':{'width':w,'height':h}},ensure_ascii=False).replace('&','&amp;').replace("'",'&#39;')
    js=f'''const GROUPS = {G_};
const PICKS = {json.dumps(pk.p if pk else {})};
const DATA = {json.dumps(data or {},ensure_ascii=False)};
const DEF = '{default}';
class Component extends DCLogic {{
  constructor(props) {{ super(props); this.state = {{ view: props.start ?? DEF, theme: null, device: null }}; }}
  componentDidUpdate(prev) {{ if (prev.start !== this.props.start) this.go(this.props.start ?? DEF); if (prev.theme !== this.props.theme) this.setState({{ theme: null }}); if (prev.device !== this.props.device) this.setState({{ device: null }}); }}
  go(view) {{ this.setState({{ view }}); }}
  renderVals() {{ return {{ ...window.B11.vals(this, GROUPS, PICKS, DATA), panelOn: this.props.panel !== 'off' }}; }}
}}'''
    out=HEAD%title+f'<div class="board" dir="ltr" lang="ar" data-theme="{{{{ theme }}}}">\n{st}{panel}\n</div>\n</x-dc>\n<script type="text/x-dc" data-dc-script data-props=\'{props(w,h)}\'>\n{js}\n</script>\n</body>\n</html>\n'
    holes=re.findall(r'\{\{ go\.(\w+) \}\}',out); ids={o['value'] for o in opts}
    miss=set(holes)-ids
    assert not miss,(name,miss)
    (APP/f'{name}.dc.html').write_text(out)
    BOARDS.append(dict(name=name,title=title,w=w,h=h,states=[o['value'] for o in opts],labels={o['value']:o['label'] for o in opts},groups=[[t,[i for i,_,_ in its]] for t,its in groups],default=default))
    # companions: the same board in dark, small and large text, side by side
    for k,(suf,lab,dv,th,start) in enumerate(companion or []):
        nm=name+suf; ch=HEIGHTS.get(nm,1400); cw={'normal':390,'small':320,'big':390}[dv]
        t=HEAD%(title+' · '+lab)+f'<div style="width: {cw}px;"><dc-import name="{name}" device="{dv}" start="{start}" theme="{th}" panel="off" hint-size="{cw}px,{ch}px"></dc-import></div>\n</x-dc>\n<script type="text/x-dc" data-dc-script data-props=\'{{"$preview":{{"width":{cw},"height":{ch}}}}}\'>\nclass Component extends DCLogic {{ renderVals() {{ return {{}}; }} }}\n</script>\n</body>\n</html>\n'
        (APP/f'{nm}.dc.html').write_text(t)
        BOARDS.append(dict(name=nm,title=title+' · '+lab,w=cw,h=ch,states=[],default=start,parent=name))
