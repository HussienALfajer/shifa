# shared pieces
MAP='''<svg class="map" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect class="land" width="600" height="300"/><g class="blk"><rect x="20" y="16" width="120" height="70" rx="4"/><rect x="164" y="16" width="86" height="70" rx="4"/><rect x="20" y="110" width="70" height="80" rx="4"/><rect x="112" y="110" width="138" height="80" rx="4"/><rect x="290" y="16" width="150" height="52" rx="4"/><rect x="464" y="16" width="116" height="110" rx="4"/><rect x="290" y="150" width="90" height="70" rx="4"/><rect x="404" y="150" width="176" height="40" rx="4"/><rect x="20" y="214" width="230" height="70" rx="4"/><rect x="404" y="214" width="176" height="70" rx="4"/></g><rect class="park" x="290" y="90" width="150" height="40" rx="8"/><g class="road"><path d="M0 98H600" stroke-width="10"/><path d="M270 0V300" stroke-width="14"/><path d="M0 202H600" stroke-width="8"/><path d="M452 0V300" stroke-width="8"/></g>%s</svg>'''
PIN='<path class="pinS" d="M300 92c-17 0-30 13-30 29 0 22 30 47 30 47s30-25 30-47c0-16-13-29-30-29z"/><circle class="pinD" cx="300" cy="121" r="10"/>'
def mapbox(pin=True,tall=False,extra=''): return f'<div class="mapBox{" tall" if tall else ""}">{MAP%(PIN if pin else "")}{extra}<span class="cr">© OpenStreetMap</span></div>'
DAYS='''<div class="days" role="group" aria-label="الأيام">[[for days as d]]<button type="button" class="{{ d.cls }}" disabled="{{ d.off }}" onClick="{{ d.pick }}"><span>{{ d.n }}</span><b>{{ d.d }}</b><span>{{ d.s }}</span></button>[[/for]]</div>'''
def times(lst='times',title=''): return f'<div class="part">{f"<span>{title}</span>" if title else ""}<div class="times">[[for {lst} as t]]<button type="button" class="{{{{ t.cls }}}}" disabled="{{{{ t.off }}}}" onClick="{{{{ t.pick }}}}">{{{{ t.t }}}}</button>[[/for]]</div></div>'
FOOT='<footer class="pubFoot"><a href="A11Privacy.dc.html">الخصوصية</a><span>تعمل هذه الصفحة على شفاء</span></footer>'
def pub(main,slim=False,mine=True,name='مجمع النجار الطبي'):
    m='<a href="A11My.dc.html">مواعيدي</a>' if mine else ''
    return f'<div class="pub"><header class="pubTop"><S.Avatar name="{name}" size="sm"/><strong>{name}</strong><span class="grow"></span>{m}</header><main class="pubMain{" slim" if slim else ""}">{main}</main>{FOOT}</div>'
def btn(label,go='',v='primary',icon='',size='',extra=''):
    return f'<S.Button variant="{v}"'+(f' start-icon="{icon}"' if icon else '')+(f' size="{size}"' if size else '')+(f' on-click="{{{{ {go} }}}}"' if go else '')+(' '+extra if extra else '')+f'>{label}</S.Button>'
def lk(href,label,v='primary',icon='',size=''): return f'<a class="noUl" href="{href}.dc.html">{btn(label,"",v,icon,size)}</a>'
def call(tone,icon,title,text): return f'<S.Callout tone="{tone}" icon="{icon}" title="{title}" text="{text}"/>'
def modal(label,sub,body,close='',cls='wideDlg'):
    x=f'<S.IconButton icon="x" label="إغلاق" variant="ghost" on-click="{{{{ go.{close} }}}}"/>' if close else ''
    s=f'<span class="caption">{sub}</span>' if sub else ''
    return f'<div class="overlay"><div class="modal {cls}" role="dialog" aria-modal="true" aria-label="{label}"><div class="cardHead"><div class="titles"><h2 class="title-sm">{label}</h2>{s}</div>{x}</div>{body}</div></div>'
def head(t,sub,tools='',crumb=''):
    c=f'<div class="crumbs"><span>{crumb}</span><span>›</span><span>{t}</span></div>' if crumb else ''
    return f'{c}<div class="pageHead"><div class="titles"><h1 class="a9Title">{t}</h1><span class="caption">{sub}</span></div>{tools}</div>'
OTHER=('حالات أخرى',[('noPerm','بلا صلاحية'),('support','دخول الدعم'),('offline','دون اتصال'),('loading','تحميل'),('error','خطأ')])
