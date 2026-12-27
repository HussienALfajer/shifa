from lib import *
C3=[('Small',' هاتف صغير','small','light',None),('Big','نص مضاعف','big','light',None),('Dark','داكن','normal','dark',None)]
def comp(st,*which):
    r=[]
    for s,l,d,t,_ in C3:
        if s in (which or ('Small','Big','Dark')): r.append((s,l.strip(),d,t,st))
    return r
ALL=lambda cur:[(h,t) for h,t in [('A11bStart','البداية'),('A11bHome','الرئيسية'),('A11bFamily','العائلة'),('A11bSearch','البحث'),('A11bDoctor','صفحة الطبيب'),('A11bBook','الحجز'),('A11bAppointments','مواعيدي'),('A11bLive','الدور المباشر'),('A11bNotify','الإشعارات على شاشة القفل'),('A11bFile','ملفي الطبي'),('A11bHealth','معلوماتي الصحية ومن فتح ملفي'),('A11bInbox','صندوق الإشعارات'),('A11bSettings','حسابي'),('A11bSystem','التحديث والأعطال')] if h!=cur]
TICK=ic('check-circle','s')
def board(n,*a,**k): app_board(n,*a,links=ALL(n),**k)

# ---------------- 1 Start ----------------
pk=Pk()
def code(d): return '<div class="code" aria-label="رمز من ست خانات">'+''.join(f'<span>{c}</span>' for c in d.ljust(6,'·'))+'</div>'
QR=lambda v,l: f'<div class="qr">{S("QrCode",f"value=&quot;{v}&quot; label=&quot;{l}&quot;".replace("&quot;",chr(34)))}</div>'
sheet_old=h2('هل كان هذا الرقم لك من قبل؟')
start=[
 ('أول فتح',[
  ('welcome','الترحيب',scr('',stk('<div class="logo">شفاء</div>',P('دورك وأوراقك الطبية على هاتفك','h1'),fct(('clock','انتظر في بيتك','يصلك تنبيه حين يقترب دورك'),('calendar-plus','احجز لك ولعائلتك','من هاتف واحد'),('file-text','وصفاتك وتقاريرك معك','تصل حين تصدرها العيادة')),c='l'),mid=True,nobar=True,foot=acts(btn('ابدأ برقم هاتفك','privacy'),btn('تصفّح الأطباء دون حساب '.strip(),'A11bSearch','ghost'))+f'<p class="cap ctr">{m(3)}</p>')),
  ('privacy','نص الخصوصية',scr('خصوصيتك',P('قبل أن تبدأ، هذا ما يحدث لبياناتك.'),fct(('user','نحفظ رقمك واسمك وأفراد عائلتك','لنربطك بمواعيدك'),('buildings','ملفك الطبي يبقى عند عيادتك','ترى منه ما أظهرته لك فقط'),('shield','لا إعلانات ولا بيع بيانات',''),('trash','تستطيع حذف حسابك في أي وقت','من حسابي أو من موقعنا')),lnk('اقرأ النص الكامل','full'),P('نسخة 1 · 1/12/2026','cap'),back='welcome',foot=acts(btn('أوافق وأتابع','phone')))),
  ('full','النص الكامل',scr('نص الخصوصية',stk(h2('ماذا نحفظ'),P('رقم هاتفك واسمك وتاريخ ميلادك وجنسك، وأفراد عائلتك الذين تضيفهم، ومواعيدك، وما تكتبه عن صحتك.')),stk(h2('من يراه'),P('العيادة التي تحجز عندها ترى الاسم والهاتف والموعد. ما تكتبه عن صحتك لا يصلها إلا بموافقتك.')),stk(h2('كم نحفظه'),P('ما دام حسابك قائمًا. بعد حذفه بـ 14 يومًا يُمحى. ملفات العيادات تبقى عندها كما يطلب القانون.')),P('مسودة تنتظر مراجعة محامٍ قبل الإطلاق.','cap'),back='privacy')),
  ('reconsent','نص خصوصية جديد',scr('تغيّر نص الخصوصية',P('وافقت على نسخة 1/12/2026. هذا ما تغيّر في نسخة 15/3/2027:'),crd(fct(('info','صار سجل «من فتح ملفي في العيادة» يحفظ 12 شهرًا','كان 6 أشهر'))),lnk('اقرأ النص الكامل','full'),P('إن لم توافق تستطيع قراءة أوراقك وحذف حسابك، ولا تستطيع الحجز.','mut'),foot=acts(btn('أوافق وأتابع','A11bHome'),btn('ليس الآن','A11bHome','ghost')))),
 ]),
 ('إثبات الرقم',[
  ('phone','رقم الهاتف',scr('رقم هاتفك',P('نعطيك رمزًا ترسله لنا من واتساب هذا الرقم، فنتأكد أنه لك.'),S('Select','label="البلد" items="{{ countries }}" default-value="sy"'),inp('رقم الهاتف','0930 000 345',ltr=True,icon='phone'),back='privacy',foot=acts(btn('أعطني الرمز','code'),btn('ليس عندي واتساب','claim','ghost')))),
  ('phoneBad','رقم غير صالح',scr('رقم هاتفك',P('نعطيك رمزًا ترسله لنا من واتساب هذا الرقم، فنتأكد أنه لك.'),S('Select','label="البلد" items="{{ countries }}" default-value="sy"'),inp('رقم الهاتف','0930 012',err='الرقم ناقص. رقم الجوال السوري 10 أرقام يبدأ بـ 09',ltr=True,icon='phone'),back='privacy',foot=acts(btn('أعطني الرمز','code'),btn('ليس عندي واتساب','claim','ghost')))),
  ('code','رمزك في واتساب',scr('أثبت رقم هاتفك',stk(P('رمزك، صالح حتى '+L('09:52'),'mut ctr'),code('K7M4PX'),c='l'),P('اضغط الزر، ثم اضغط إرسال في واتساب دون تغيير النص، وارجع إلى هنا.'),crd(P('أو أرسل بنفسك إلى '+L('0930 000 100')+':','mut'),P('«رمز التحقق في شفاء: '+L('K7M4PX')+'»','b')),P('ننتظر رسالتك. نتابع وحدنا حين تصل.','cap'),back='phone',foot=acts(btn('افتح واتساب وأرسل','found'),btn('ليس عندي واتساب','claim','ghost')))),
  ('codeLate','لم تصل الرسالة',scr('أثبت رقم هاتفك',stk(P('رمزك، صالح حتى '+L('09:52'),'mut ctr'),code('K7M4PX'),c='l'),note('warning','clock','لم تصلنا رسالتك بعد','تأكد أنك ضغطت إرسال في واتساب وأن النص لم يتغير.'),back='phone',foot=acts(btn('افتح واتساب من جديد','code'),btn('الدخول من الاستقبال','claim','ghost')))),
  ('codeOther','رسالة من رقم آخر',scr('أثبت رقم هاتفك',note('danger','x-circle','وصلت الرسالة من رقم آخر','أرسلها من واتساب الرقم '+L('0930 000 345')+'، أو غيّر الرقم هنا.'),back='phone',foot=acts(btn('أرسل من جديد','code'),btn('غيّر الرقم','phone','secondary')))),
  ('codeHidden','الرقم مخفي',scr('أثبت رقم هاتفك',note('warning','eye-slash','لم يصلنا رقمك من واتساب','واتساب يخفي رقمك خلف اسم مستخدم. يثبته لك موظف الاستقبال في أي عيادة تعمل مع شفاء.'),back='phone',foot=acts(btn('الدخول من الاستقبال','claim')))),
  ('codeExpired','انتهى الرمز',scr('أثبت رقم هاتفك',note('warning','clock','انتهت مدة الرمز','يصلح الرمز 10 دقائق.'),back='phone',foot=acts(btn('رمز جديد','code')))),
  ('codeStop','محاولات كثيرة',scr('أثبت رقم هاتفك',note('warning','clock','جرّب بعد '+L('10:15'),'طُلبت رموز كثيرة من هذا الهاتف. تستطيع الدخول من استقبال العيادة الآن.'),back='phone',foot=acts(btn('الدخول من الاستقبال','claim')))),
  ('codeDown','واتساب متوقف عندنا',scr('أثبت رقم هاتفك',note('warning','warning','التحقق بواتساب متوقف الآن','المشكلة عندنا. جرّب بعد قليل، أو ادخل من استقبال العيادة.'),back='phone',foot=acts(btn('الدخول من الاستقبال','claim'),btn('أعد المحاولة','code','secondary')))),
  ('claim','رمز للاستقبال',scr('أرِ هذا الرمز للاستقبال',QR('https://shifa.example/claim/7Q2M','رمز الدخول من الاستقبال'),P('يمسحه موظف الاستقبال فتدخل حالًا.','ctr'),P('أو يكتبه: '+L('7Q2 M8D'),'ctr b'),P('يصلح 10 دقائق ومرة واحدة.','cap ctr'),P('خارج العيادة؟ اقصد أي عيادة تعمل مع شفاء ومعك هاتفك.','mut ctr'),back='phone')),
  ('claimed','ثبت الرقم في الاستقبال',scr('',stk(icb('check','round'),P('تم. أهلًا بك','h1'),P('ثبّت الاستقبال رقمك '+L('0930 000 345')+'.','mut'),c='l'),nobar=True,mid=True,foot=acts(btn('متابعة','found')))),
 ]),
 ('حساب موجود على الرقم',[
  ('birth','سنة ميلاد صاحب الحساب',scr('خطوة حماية',P('على هذا الرقم حساب من هاتف آخر. لنتأكد أنك صاحبه، اكتب سنة ميلادك.'),inp('سنة الميلاد','',ph='مثال: 1985',ltr=True),back='phone',foot=acts(btn('متابعة','A11bHome'),btn('هذا الرقم جديد لي','newNumber','ghost')))),
  ('birthWrong','سنة غير مطابقة',scr('خطوة حماية',P('على هذا الرقم حساب من هاتف آخر. لنتأكد أنك صاحبه، اكتب سنة ميلادك.'),inp('سنة الميلاد','1979',err='غير مطابقة. بقيت لك محاولة واحدة',ltr=True),back='phone',foot=acts(btn('متابعة','reception'),btn('هذا الرقم جديد لي','newNumber','ghost')))),
  ('reception','يلزم الاستقبال',scr('يلزم أن تمرّ بالاستقبال',stk(icb('buildings','round mutd'),P('حماية لصاحب الحساب، لا يُفتح بعد الآن إلا في عيادة. خذ معك هويتك وهاتفك.'),c='l'),mid=True,back='phone',foot=acts(btn('أظهر رمز الاستقبال','claimId'),btn('هذا الرقم جديد لي','newNumber','ghost')))),
  ('claimId','رمز مع الهوية',scr('أرِ الاستقبال هويتك وهذا الرمز',QR('https://shifa.example/claim/4N8T','رمز إثبات صاحب الحساب'),P('أو يكتبه: '+L('4N8 T2C'),'ctr b'),P('يكتب الموظف اسمك وسنة ميلادك من الهوية. إن طابقا الحساب يُفتح هنا حالًا.','ctr'),P('يصلح 10 دقائق. لا يرى الموظف حسابك ولا سبب طلبك.','cap ctr'),back='reception')),
  ('newNumber','الرقم جديد لي',scr('رقم جديد لك؟',P('نبدأ لك حسابًا فارغًا على هذا الرقم.'),fct(('user','لن ترى شيئًا من الحساب القديم',''),('lock','يُغلق الحساب القديم عن هذا الرقم','يستعيده صاحبه من العيادة')),back='birth',foot=acts(btn('ابدأ حسابًا جديدًا','me'),btn('رجوع','birth','ghost')))),
  ('restore','حساب قيد الحذف',scr('حسابك قيد الحذف',P('طلبت حذفه يوم 15/12، ويُحذف نهائيًا يوم '+L('29/12/2026')+f'. {g(17)}'),P('إن استعدته يعود كل شيء كما كان، ما عدا المواعيد التي أُلغيت.','mut'),foot=acts(btn('استعد حسابي','A11bHome'),btn('أبقِ الحذف','welcome','ghost')))),
 ]),
 ('من أنت',[
  ('me','بياناتك',scr('عرّفنا بنفسك',inp('الاسم الكامل','ريم أحمد العلي'),'<div class="segW">'+S('SegmentedControl','aria-label="الجنس" items="{{ sexes }}" value="f"')+'</div>',inp('تاريخ الميلاد','14/03/1992',hint='يحميك إذا دخل أحد من هاتف آخر',ltr=True),foot=acts(btn('متابعة','found'),btn('كان لي حساب برقم آخر','recover','ghost')))),
  ('recover','استعادة حساب قديم',scr('استعد حسابك القديم',P('إن ذهب رقمك القديم فحسابك ما زال محفوظًا. ننقله إلى هذا الرقم بعد أن يتأكد الاستقبال من هويتك.'),inp('رقمك القديم','0930 000 219',ltr=True,icon='phone'),P('تعود عائلتك وأوراقك، ويُغلق الحساب عن الرقم القديم.','mut'),back='me',foot=acts(btn('أظهر رمز الاستقبال','claimId')))),
  ('found','وُجدت ملفات',scr('وجدنا ملفين على رقمك',P('اختر صاحب كل ملف لتظهر مواعيده.'),lst(li('ريم','مجمع النجار الطبي','',icb('file-text'),NEXT,'A11bFamily'),li('سلمى','مجمع النجار الطبي','',icb('file-text'),NEXT,'A11bFamily')),P('نعرض الاسم الأول فقط حتى تثبت أن الملف لعائلتك.','cap'),foot=acts(btn('ليس الآن','lock','ghost')))),
  ('lock','عرض قفل الملف الطبي',scr('',stk(icb('fingerprint','round'),P('تقفل ملفك الطبي ببصمتك؟','h1'),P('يُطلب قفل هاتفك قبل فتح أوراقك، وتبقى مواعيدك ظاهرة دونه. تغيّره متى شئت من حسابي.','mut'),c='l'),mid=True,nobar=True,foot=acts(btn('فعّل القفل','A11bHome'),btn('ليس الآن','A11bHome','ghost')))),
 ]),
 ('بلا اتصال',[
  ('offline','لا اتصال',scr('رقم هاتفك',inp('رقم الهاتف','0930 000 345',ltr=True,icon='phone'),back='privacy',top=band('wifi-slash','لا اتصال. الدخول الأول يحتاج إنترنت.'),foot=acts(btn('أعد المحاولة','phone')))),
 ]),
]
board('A11bStart','البداية',start,'welcome','الدخول أول مرة وإثبات الرقم. رمز واتساب من A-09، ومن لا واتساب عنده يدخل من الاستقبال.',pk=pk,data={'countries':[{'value':'sy','label':'سوريا +963'},{'value':'tr','label':'تركيا +90'}],'sexes':[{'value':'f','label':'أنثى'},{'value':'m','label':'ذكر'}]},companion=comp('welcome')+[('CodeBig','رمز واتساب بنص مضاعف','big','light','code')])

# ---------------- 2 Home ----------------
pk=Pk()
def track(n,me,cur): return '<div class="track" aria-hidden="true">'+''.join(f'<i class="{"on" if i<cur else "me" if i==me else ""}"></i>' for i in range(n))+'</div>'
def turncard(ahead='3',now='27',exp='11:50',st=badge('الدور يتحرك','info','clock'),extra='',to='A11bLive'):
    return f'<a href="{to}.dc.html" class="crd turn" style="color: inherit;"><div class="row2"><span class="b">دورك اليوم</span>{st}</div><div class="tri"><div class="me"><span>رقمك</span><b>31</b></div><div><span>الآن</span><b>{now}</b></div><div><span>أمامك</span><b>{ahead}</b></div></div><div class="row2 w"><span class="mut">ريم · د. باسل الخطيب · العيادة 2</span><span class="b num">الوقت المتوقع {exp}</span></div>{extra}</a>'
def apc(when,who,doc,clin,st='',nx='',to='A11bAppointments',foot=''):
    return f'<a href="{to}.dc.html" class="apc"><span class="row2 w"><span class="when">{when}</span>{st}</span><span class="who">{av(who,"sm")}<span><b>{who}</b></span></span><span class="mut">{doc}<br>{clin}</span>'+(f'<span class="nx">{nx}</span>' if nx else '')+foot+'</a>'
CONF=badge('أكّدت الحضور','success','check'); WAITC=badge('أكّد حضورك','info','calendar'); PEND=badge('بانتظار موافقة العيادة','warning','clock')
NEXTA=apc('غدًا الخميس 24/12 · '+L('10:15'),'سلمى خالد العمر','د. سامر حداد · طب عام','مجمع النجار الطبي · الشهباء',WAITC)
hello='مرحبًا ريم'
def home(*b,**k): return scr(hello,*b,end=BELL(k.pop('bell','2')),tab='home',**k)
FINDB=acts(btn('احجز موعدًا','A11bSearch'))
hs=[
 ('يوم عادي',[
  ('next','الموعد القادم',home(stk(h2('الموعد القادم'),NEXTA,'<div class="wrap">'+sm('أكّد الحضور','confirmed','primary','check')+sm('التفاصيل','A11bAppointments','secondary')+'</div>'),lst(li('ورقة جديدة من العيادة','ريم · مجمع النجار الطبي','الأربعاء 16/12',icb('file-text'),NEXT,'A11bFile')),acts(btn('احجز موعدًا','A11bSearch','secondary','calendar-plus')))),
  ('confirmed','أُكّد الحضور',home(stk(h2('الموعد القادم'),apc('غدًا الخميس 24/12 · '+L('10:15'),'سلمى خالد العمر','د. سامر حداد · طب عام','مجمع النجار الطبي · الشهباء',CONF)),lst(li('ورقة جديدة من العيادة','ريم · مجمع النجار الطبي','الأربعاء 16/12',icb('file-text'),NEXT,'A11bFile')),acts(btn('احجز موعدًا','A11bSearch','primary','calendar-plus')),snack=snack('أكّدت حضور سلمى غدًا'))),
  ('several','أكثر من موعد',home(stk(h2('المواعيد القادمة',f'<a class="b" style="display:flex;align-items:center;min-height:48px;" href="A11bAppointments.dc.html">الكل (4)</a>'),NEXTA,apc('الأحد 27/12 · '+L('17:30'),'أحمد العلي','د. باسل الخطيب · عظمية','مجمع النجار الطبي · الشهباء',CONF)),acts(btn('احجز موعدًا','A11bSearch','primary','calendar-plus')))),
  ('nothing','لا شيء بعد',home(empty('calendar','لا مواعيد قادمة','ابحث عن طبيب واختر وقتًا، أو اعثر على ملفك في عيادتك.'),acts(btn('ابحث عن طبيب','A11bSearch'),btn('اعثر على ملف في عيادتي','A11bFamily','secondary')),bell='',mid=False)),
 ]),
 ('يوم الموعد',[
  ('live','الدور يتحرك',home(turncard(extra=f'<div class="nx mut">{ic("route","s")} انطلق نحو <b class="num">11:20</b> إن كان الطريق 20 دقيقة {m(2)}</div>'),stk(h2('بعد ذلك'),NEXTA),acts(btn('احجز موعدًا','A11bSearch','secondary','calendar-plus')))),
  ('called','نودي عليك',home(f'<section class="crd solid"><p class="h1">تفضّل إلى العيادة 2</p><p>ريم · رقم 31 · د. باسل الخطيب</p></section>',acts(btn('افتح الدور','A11bLive')),stk(h2('بعد ذلك'),NEXTA))),
  ('two','دوران لشخصين',home(turncard('12','18'),f'<a href="A11bLive.dc.html" class="crd turn" style="color:inherit;"><div class="row2"><span class="b">دور سلمى</span>{badge("الدور يتحرك","info","clock")}</div><div class="tri"><div class="me"><span>رقمها</span><b>24</b></div><div><span>الآن</span><b>16</b></div><div><span>أمامها</span><b>7</b></div></div><div class="row2 w"><span class="mut">د. سامر حداد · العيادة 3</span><span class="b num">الوقت المتوقع 11:20</span></div></a>')),
 ]),
 ('يحتاج انتباهك',[
  ('notifOff','الإشعارات متوقفة',home(note('warning','bell','الإشعارات متوقفة','لن يصلك تنبيه حين يقترب دورك.'),acts(btn('شغّلها','A11bSettings','secondary')),turncard())),
 ]),
 ('تحميل وأعطال',[
  ('loading','تحميل',home('<div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n3 }}"')+'</div><div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n3 }}"')+'</div>')),
  ('offline','بلا اتصال',home(turncard('18','12',st=badge('كما كان '+L('09:12'),'warning','wifi-slash')),stk(h2('الموعد القادم'),NEXTA),acts(btn('الحجز يحتاج اتصالًا','','secondary',dis=True)),top=OFF)),
  ('error','تعذّر التحميل',home(empty('warning','لم نستطع تحميل مواعيدك','المشكلة عندنا وليست في هاتفك.',btn('أعد المحاولة','next','primary','rotate'),btn('افتح المحفوظ على هاتفك','offline','secondary')))),
 ]),
]
board('A11bHome','الرئيسية',hs,'next',f'أهم شيء اليوم أولًا: الدور المباشر، ثم الموعد القادم. خمسة تبويبات في الأسفل والإشعارات تحت الجرس {g(1)}.',pk=pk,data={'n3':3},companion=comp('live'))

# ---------------- 3 Family ----------------
pk=Pk()
AG=badge('لم يوافق بعد','warning','clock')
def fam(end=True): return lst(li('ريم أحمد العلي','أنت','ملفك في عيادتين',av('ريم أحمد العلي'),NEXT,'person'),li('سلمى خالد العمر','ابنة · 8 سنوات','ملفها في عيادة واحدة',av('سلمى خالد العمر'),NEXT,'person'),li('كريم خالد العمر','ابن · 5 سنوات','لا ملف مرتبط بعد',av('كريم خالد العمر'),NEXT,'personNone'),li('أحمد العلي','أب · 71 سنة','ترى مواعيده. ملفه الطبي مغلق',av('أحمد العلي'),NEXT,'adult'))
def ask(name,rel,cl='مجمع النجار الطبي',inpv='',err='',l='سنة ميلاد سلمى'): return stk(P(f'ملف باسم «{name}» في {cl}.'),pk.opts('mt',[('ريم','أنت'),('سلمى','ابنتك'),('كريم','ابنك'),('شخص آخر من العائلة','أضيفه الآن')],1),inp(l,inpv,hint='' if err else 'كما سجّلتها العيادة',err=err,ltr=True),c='l')
fs=[
 ('العائلة',[
  ('list','أفراد العائلة',scr('عائلتي',P('تحجز لهم وتتابع دورهم من هاتفك.','mut'),fam(),acts(btn('أضف فردًا','add','primary','plus'),btn('اعثر على ملف في عيادة','charts','secondary','magnifying-glass')),P('3 من 10 أفراد معك','cap ctr'),back='A11bSettings')),
  ('add','إضافة فرد',scr('فرد جديد',inp('الاسم الكامل',''),'<div class="segW">'+S('SegmentedControl','aria-label="الجنس" items="{{ sexes }}" value="f"')+'</div>',inp('تاريخ الميلاد','',ph='يوم/شهر/سنة',ltr=True),S('Select','label="صلته بك" items="{{ rels }}" default-value="son"'),P(f'تستطيع الحجز له حالًا، حتى بلا ملف في أي عيادة. {g(2)}','cap'),back='list',foot=acts(btn('أضف','list')))),
  ('addErr','خطأ في الإضافة',scr('فرد جديد',inp('الاسم الكامل','كريم',err='اكتب الاسم مع اسم الأب والعائلة'),'<div class="segW">'+S('SegmentedControl','aria-label="الجنس" items="{{ sexes }}" value="m"')+'</div>',inp('تاريخ الميلاد','31/02/2021',err='هذا التاريخ غير موجود',ltr=True),S('Select','label="صلته بك" items="{{ rels }}" default-value="son"'),back='list',foot=acts(btn('أضف','list')))),
  ('limit','اكتمل العدد',scr('عائلتي',P('تحجز لهم وتتابع دورهم من هاتفك.','mut'),note('info','users','وصلت إلى 10 أفراد','أزل فردًا لتضيف غيره، أو ينشئ البالغ حسابه برقمه.'),fam(),P('و7 آخرون','mut ctr'),back='A11bSettings')),
  ('empty','أنت وحدك',scr('عائلتي',lst(li('ريم أحمد العلي','أنت','ملفك في عيادتين',av('ريم أحمد العلي'),NEXT,'person')),P('أضف أطفالك أو والديك لتحجز لهم وتتابع دورهم.','mut'),acts(btn('أضف فردًا','add','primary','plus')),back='A11bSettings')),
 ]),
 ('ربط ملف من عيادة',[
  ('charts','ملفات على رقمك',scr('ملفات على رقمك',P('مسجّلة برقم '+L('0930 000 345')+'. لا يرتبط شيء قبل أن تختار.'),lst(li('ريم','مجمع النجار الطبي','',icb('file-text'),badge('مرتبط','success','check')),li('سلمى','مجمع النجار الطبي','',icb('file-text'),NEXT,'match')),P('ملفك برقم آخر؟ اطلب من الاستقبال تصحيح رقمك في العيادة.','cap'),back='list')),
  ('match','من صاحب الملف؟',scr('من صاحب هذا الملف؟',ask('سلمى',''),back='charts',foot=acts(btn('اربط الملف','matched')))),
  ('noMatch','لا تطابق',scr('من صاحب هذا الملف؟',ask('سلمى','',inpv='2017',err='لم نستطع المطابقة. بقيت لك محاولتان'),back='charts',foot=acts(btn('اربط الملف','matched')))),
  ('receptionNeeded','بعد ثلاث محاولات',scr('يلزم الاستقبال',stk(icb('buildings','round mutd'),P('لم نستطع مطابقة الملف. اطلب من استقبال مجمع النجار الطبي أن يربطه بك.'),P(L('021 212 3456'),'b'),c='l'),mid=True,back='charts',foot=acts(btn('اتصل بالعيادة','','primary','phone'),btn('عُد إلى العائلة','list','ghost')))),
  ('matched','ارتبط الملف',scr('',stk(icb('check','round'),P('ارتبط ملف سلمى','h1'),P('ترى مواعيدها وأوراقها من مجمع النجار الطبي.','mut'),c='l'),mid=True,nobar=True,foot=acts(btn('افتح ملفها','A11bFile'),btn('تم','list','ghost')))),
  ('noCharts','لا ملفات على الرقم',scr('ملفات على رقمك',empty('file-text','لا ملف على هذا الرقم','ربما سجّلت العيادة رقمًا آخر لك. يصححه الاستقبال، وتستطيع الحجز الآن دون ملف.',btn('احجز موعدًا','A11bSearch')),back='list')),
 ]),
 ('فرد واحد',[
  ('person','ملف طفل',scr('سلمى خالد العمر',crd('<div class="doc">'+av('سلمى خالد العمر','lg')+'<span class="t"><b>8 سنوات · ابنة</b><span class="mut num">تولد 02/05/2018</span></span></div>'),stk(h2('عياداتها'),lst(li('مجمع النجار الطبي','المواعيد والملف الطبي','منذ 12/10/2026',icb('buildings'),sm('إزالة','unlink','ghost')))),lst(li('معلوماتها الصحية','','',icb('smile'),NEXT,'A11bHealth'),li('عدّل بياناتها','','',icb('pencil'),NEXT,'add')),acts(btn('أزلها من عائلتي','remove','ghost')),back='list')),
  ('personNone','بلا ملف مرتبط',scr('كريم خالد العمر',crd('<div class="doc">'+av('كريم خالد العمر','lg')+'<span class="t"><b>5 سنوات · ابن</b><span class="mut num">تولد 19/09/2021</span></span></div>'),note('info','info','لا ملف مرتبط بعد',f'تستطيع الحجز له الآن. تنشئ العيادة ملفه عند أول زيارة.'),acts(btn('احجز له','A11bSearch'),btn('اعثر على ملفه','charts','secondary')),back='list')),
  ('unlink','إزالة عيادة',scr('سلمى خالد العمر',crd(P('مجمع النجار الطبي')),back='list',sheet=h2('تزيل ربط مجمع النجار الطبي؟')+P('تختفي أوراق سلمى من هذا الهاتف، ويبقى ملفها عند العيادة كما هو.')+acts(btn('أزل الربط','person','danger'),btn('تراجع','person','ghost')))),
  ('remove','إزالة فرد',scr('سلمى خالد العمر',crd(P('8 سنوات · ابنة')),back='list',sheet=h2('تزيل سلمى من عائلتك؟')+note('warning','calendar','لسلمى موعد غدًا '+L('10:15'),'يبقى محجوزًا في العيادة، ولا تراه هنا. ألغه أولًا إن لم تكن تريده.')+P(f'يبقى ملفها عند العيادة. {g(9)}','mut')+acts(btn('أزلها','list','danger'),btn('افتح موعدها','A11bAppointments','secondary'),btn('تراجع','person','ghost')))),
 ]),
 ('ملف بالغ آخر',[
  ('adult','ملف مغلق',scr('أحمد العلي',crd('<div class="doc">'+av('أحمد العلي','lg')+'<span class="t"><b>71 سنة · أب</b><span class="mut num">تولد 08/01/1955</span></span></div>'),note('info','lock','ملفه الطبي مغلق','ترى مواعيده وتحجز له. أوراقه تُفتح حين يوافق هو.'),acts(btn('اطلب موافقته','askConsent')),back='list')),
  ('askConsent','كيف يوافق؟',scr('موافقة أحمد',P('هو صاحب الملف، والموافقة منه وحده.'),lst(li('في العيادة','يحضر معك ويقول للاستقبال إنه موافق','',icb('buildings'),NEXT,'waitReception'),li('من هاتفه','يعطيك رمزًا من تطبيق شفاء عنده','',icb('device'),NEXT,'typeCode')),P('يستطيع إنهاء ذلك في أي وقت.','cap'),back='adult')),
  ('typeCode','رمز من هاتفه',scr('رمز من هاتف أحمد',P(f'يفتح أحمد التطبيق على هاتفه، ثم حسابي، ثم «من يرى ملفي من عائلتي»، ويعطيك الرمز الظاهر. {g(3)}'),code('7305'),back='askConsent',foot=acts(btn('افتح الملف','opened')))),
  ('codeOld','الرمز انتهى',scr('رمز من هاتف أحمد',code('730518'),note('danger','x-circle','الرمز غير صحيح أو انتهى','يصلح 10 دقائق. اطلب من أحمد رمزًا جديدًا.'),back='askConsent',foot=acts(btn('امسح الرمز','typeCode')))),
  ('waitReception','بانتظار الاستقبال',scr('أحمد العلي',note('warning','clock','بانتظار موافقته في الاستقبال','عند زيارته القادمة يقول لموظف الاستقبال إنه موافق أن ترى ريم ملفه.'),apc('الأحد 27/12 · '+L('17:30'),'أحمد العلي','د. باسل الخطيب · عظمية','مجمع النجار الطبي · الشهباء',CONF),acts(btn('اختر طريقة أخرى','askConsent','ghost')),back='list')),
  ('opened','انفتح الملف',scr('',stk(icb('check','round'),P('انفتح ملف أحمد','h1'),P('وافق من هاتفه يوم 23/12/2026.','mut'),c='l'),nobar=True,mid=True,foot=acts(btn('افتح ملفه','A11bFile'),btn('تم','list','ghost')))),
  ('closed','أُغلق الملف',scr('أحمد العلي',note('info','lock','الملف الطبي مغلق',f'ترى مواعيده وتحجز له. أوراقه لم تعد على هذا الهاتف.'),P(g(4)),acts(btn('اطلب موافقته','askConsent','secondary')),back='list')),
 ]),
 ('من جهة صاحب الملف',[
  ('iAsk','قبل إعطاء الرمز',scr('افتح ملفك لشخص من عائلتك',P('من تعطيه الرمز يرى ملفك الطبي من هاتفه.'),stk(h2('ماذا يرى'),fct(('file-text','وصفاتك وتقاريرك وملخصات زياراتك',''),('blood-drop','ما كتبته عن حساسيتك وأدويتك',''))),P('تنهي ذلك متى شئت، ولا نخبره بالسبب.','mut'),back='iNone',foot=acts(btn('أوافق، أظهر الرمز','iCode'),btn('تراجع','iNone','ghost')))),
  ('iCode','رمزي للموافقة',scr('أعطِه هذا الرمز',code('730518'),P('يصلح 10 دقائق ومرة واحدة.','cap ctr'),P('يكتبه في تطبيقه عند اسمك. لا ترسله لمن لا تثق به.','ctr'),back='iAsk',foot=acts(btn('تم','iList'),btn('أوقف الرمز','iAsk','ghost')))),
  ('iList','من يرى ملفي',scr('من يرى ملفي من عائلتي',lst(li('ريم أحمد العلي','وافقت من هاتفك يوم 23/12/2026','',av('ريم أحمد العلي'),sm('أنهِ','iEnd','ghost'))),P('لا يرى ملفك أحد غيرهم من عائلتك.','cap'),acts(btn('أضف شخصًا','iAsk','secondary','plus')),back='A11bSettings')),
  ('iEnd','إنهاء الموافقة',scr('من يرى ملفي من عائلتي',lst(li('ريم أحمد العلي','وافقت من هاتفك يوم 23/12/2026','',av('ريم أحمد العلي'))),back='A11bSettings',sheet=h2('تغلق ملفك عن ريم؟')+P('يُغلق حالًا. يظهر عندها أن الملف مغلق، ولا يُذكر أنك أغلقته ولا متى.')+acts(btn('أغلقه الآن','iNone','danger'),btn('تراجع','iList','ghost')))),
  ('iNone','لا أحد يرى ملفي',scr('من يرى ملفي من عائلتي',empty('lock','لا أحد غيرك يرى ملفك','إن أردت أن يتابع أحد من عائلتك أوراقك، أعطه رمزًا.',btn('أعطِ رمزًا','iAsk','secondary')),back='A11bSettings')),
 ]),
 ('بلوغ 18',[
  ('soon18','قبل 30 يومًا',scr('هبة خالد العمر',note('info','calendar','تبلغ هبة 18 سنة يوم '+L('20/1/2027'),'بعدها يُغلق ملفها الطبي عندك حتى توافق هي. تبقى مواعيدها ظاهرة.'),acts(btn('كيف توافق هبة؟','askConsent','secondary')),back='list')),
  ('now18','بعد البلوغ',scr('هبة خالد العمر',note('info','lock','ملفها الطبي مغلق','بلغت هبة 18 سنة، والموافقة صارت لها. ما زلت ترى مواعيدها وتحجز لها.'),acts(btn('اطلب موافقتها','askConsent')),back='list')),
 ]),
]
board('A11bFamily','العائلة',fs,'list','أفراد العائلة وربط ملفاتهم في العيادات، وموافقة البالغ على فتح ملفه لغيره.',pk=pk,data={'sexes':[{'value':'f','label':'أنثى'},{'value':'m','label':'ذكر'}],'rels':[{'value':'son','label':'ابن أو ابنة'},{'value':'par','label':'أب أو أم'},{'value':'sp','label':'زوج أو زوجة'},{'value':'sib','label':'أخ أو أخت'},{'value':'oth','label':'قرابة أخرى'}]},companion=comp('list'))
