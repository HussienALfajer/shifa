from app3 import *
import app3
pk=Pk()
def sec(t,*b): return f'<section><h2 class="h2">{t}</h2><div class="{{{{ appCls }}}}" dir="rtl" data-theme="{{{{ theme }}}}">'+''.join(b)+'</div></section>'
cp=lambda x:P(x,'cap')
GL=['lock','fingerprint','heart','map-pin','qr','scan','device','battery','shield','route','bell-ring','hourglass','smile','image','download','rotate','banknote']
sheet_html='<div class="shB" dir="rtl" data-theme="{{ theme }}">'+''.join([
 sec('شريط التبويب',tabs('home'),cp('خمسة أبواب. المختار بخلفية وخط أعرض، لا باللون وحده.')),
 sec('بطاقة الدور',turncard(),turncard(st=badge('كما كان '+L('09:12'),'warning','wifi-slash'))),
 sec('الدور كاملًا',crd(f'<div class="turnBig"><span class="mut">رقمك</span><span class="n">31</span>{badge("الدور يتحرك","info","clock")}</div>',track(10,9,7),tri('28','2','11:50')),cp('شريط التقدم: الأخضر ما مضى، والذهبي أنت.')),
 sec('بطاقة الموعد',NEXTA,apc('الأحد 27/12 · '+L('17:30'),'أحمد العلي','د. باسل الخطيب · عظمية','مجمع النجار الطبي · الشهباء',CONF)),
 sec('بطاقة الطبيب',D1,D4),
 sec('سطر ورقة',lst(RX,LV,OLDRX),cp('جديدة، ومقروءة، وملغاة.')),
 sec('شريط الأشخاص والترشيح',pk.people('s1',1),pk.chips('s2',['الكل','وصفات','تقارير','إجازات'],0)),
 sec('خيار',pk.opts('s3',[('3 مرضى','اختيار العيادة'),('5 مرضى','')],0)),
 sec('أيام وأوقات',days(),times()),
 sec('خانات الرمز',code('K7M4PX'),code('7305')),
 sec('تنبيه داخل الصفحة',note('info','info','ملفه الطبي مغلق','أوراقه تُفتح حين يوافق هو.'),note('warning','clock','تأخر د. باسل 15 دقيقة','عدّلنا الوقت المتوقع.'),note('danger','x-circle','الرمز غير صحيح','اطلب رمزًا جديدًا.'),note('success','check-circle','الإشعارات تعمل','آخر إشعار وصل أمس.')),
 sec('علامات الحالة','<div class="wrap">'+CONF+WAITC+PEND+badge('ألغيته أنت','neutral','x')+badge('ملغاة','danger','x')+VER+'</div>'),
 sec('حالة فارغة',crd(empty('calendar','لا مواعيد قادمة','تظهر هنا مواعيد عائلتك.',btn('احجز موعدًا')))),
 sec('تحميل','<div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n3 }}" avatar="{{ yes }}"')+'</div>'),
 sec('مفتاح ومربع اختيار','<div class="crd">'+sw('تنبيه «انطلق الآن»',True)+sw('مركز النور',False)+sw('اطلب بصمتي',False,'هاتفك بلا قفل',True)+chk('سلمى · رقم 14',True)+chk('ريم · رقم 31')+'</div>'),
 sec('شريط الانقطاع',OFF),
 sec('صورة الشخص','<div class="wrap">'+av('ريم أحمد العلي','sm')+av('سلمى خالد العمر')+av('كريم خالد العمر','lg')+av('أحمد العلي','xl')+'</div>'),
 sec('رموز جديدة','<div class="wrap">'+''.join(icb(x) for x in GL)+'</div>',cp('من Solar Broken، المجموعة نفسها.')),
])+'</div>'
ph='<div class="board" dir="ltr" lang="ar" data-theme="{{ theme }}">'+sheet_html+'<aside class="panel" dir="rtl"><h2>المكونات الجديدة في تطبيق المريض</h2><p>تُبنى في shifa_ui مرة واحدة، وتُستعمل في الشاشات كما هنا.</p><div class="row"><sc-for list="{{ themes }}" as="t" hint-placeholder-count="2"><button type="button" class="{{ t.cls }}" onClick="{{ t.pick }}">{{ t.label }}</button></sc-for></div></aside></div>'
ph=re.sub(r' onClick="\{\{ go\.\w+ \}\}"','',ph); ph=re.sub(r' on-click="\{\{ go\.\w+ \}\}"','',ph)
sj='const PICKS = '+json.dumps(pk.p)+''';
class Component extends DCLogic { constructor(p) { super(p); this.state = { theme: null }; } go() {} renderVals() { return window.B11.vals(this, [], PICKS, { n3: 3 }); } }'''
H=HEIGHTS.get('A11bSheetComponents',3200)
sp=json.dumps({'theme':{'editor':'enum','options':[{'value':'light','label':'فاتح'},{'value':'dark','label':'داكن'}],'default':'light'},'$preview':{'width':1660,'height':H}},ensure_ascii=False)
(APP/'A11bSheetComponents.dc.html').write_text(HEAD%'المكونات الجديدة'+ph+"\n</x-dc>\n<script type=\"text/x-dc\" data-dc-script data-props='"+sp+"'>\n"+sj+"\n</script>\n</body>\n</html>\n")
BOARDS.append(dict(name='A11bSheetComponents',title='المكونات الجديدة',w=1660,h=H,states=[],default=''))
