from app1 import *
# ---------------- 4 Search ----------------
pk=Pk()
VER=badge('طبيب موثّق','success','check')
def heart(on=False): return f'<span class="ib {"fav" if on else ""}" role="img" aria-label="{"في المفضلة" if on else "أضف إلى المفضلة"}">{ic("heart")}</span>'
def dcard(n,sp,cl,free,ver=True,fav=False,to='A11bDoctor',st=''):
    return f'<a href="{to}.dc.html" class="apc"><span class="doc">{av(n,"lg")}<span class="t"><b>{n}</b><span class="mut">{sp}</span></span>{heart(fav)}</span><span class="mut">{cl}</span><span class="row2 w"><span class="b num">{free}</span>{VER if ver else ""}</span>{st}</a>'
D1=dcard('د. سامر حداد','طب عام','مجمع النجار الطبي · الشهباء، حلب','أقرب وقت: اليوم '+L('17:15'),fav=True)
D2=dcard('د. باسل الخطيب','عظمية','مجمع النجار الطبي · الشهباء، حلب','أقرب وقت: غدًا '+L('09:30'))
D3=dcard('د. لينا العلي','أسنان','عيادة الشفاء · أعزاز','أقرب وقت: الأحد 27/12')
D4=dcard('د. ديما الأحمد','طب عام','مركز النور · الموكامبو، حلب','الحجز بالهاتف فقط')
def sbox(v='',ph='اسم طبيب أو عيادة'): return inp('ابحث',v,ph=ph,icon='magnifying-glass')
filt='<div class="wrap">'+sm('حلب','fCity','secondary')+sm('كل الاختصاصات','fSpec','secondary')+sm('كل المناطق','fArea','secondary')+'</div>'
SP=['طب عام','أسنان','عظمية']
SO=P('الأقرب إلى الاسم أولًا، ثم أقرب وقت متاح.','cap')
ss=[
 ('البحث',[
  ('start','قبل البحث',scr('بحث',sbox(),stk(h2('المفضلة','<a class="b" href="A11bSearch.dc.html"></a>'),D1),stk(h2('الاختصاصات'),'<div class="wrap">'+''.join(sm(x,'results') for x in SP)+'</div>'),tab='find',end=BELL())),
  ('typing','نتائج أثناء الكتابة',scr('بحث',sbox('سامر حدا'),lst(li('د. سامر حداد','طب عام · مجمع النجار الطبي','',av('د. سامر حداد'),NEXT,'A11bDoctor'),li('مجمع النجار الطبي','الشهباء، حلب','فيه د. سامر حداد',icb('buildings'),NEXT,'A11bDoctor')),tab='find',end=BELL())),
  ('results','النتائج',scr('بحث',sbox(),filt,P('3 أطباء','b'),SO,stk(D1,D2,D4),tab='find',end=BELL())),
  ('none','لا نتائج',scr('بحث',sbox('د. فراس'),filt,empty('magnifying-glass','لا طبيب بهذا الاسم في حلب','ربما لا تعمل عيادته مع شفاء بعد، أو يعمل في مدينة أخرى.',btn('ابحث في كل المدن','results'),btn('امسح البحث','start','ghost')),tab='find',end=BELL())),
  ('guest','دون حساب',scr('بحث',sbox(),P(f'تتصفح دون حساب. نطلب رقمك عند الحجز فقط. {m(3)}','mut'),stk(h2('الاختصاصات'),'<div class="wrap">'+''.join(sm(x,'results') for x in SP)+'</div>'),stk(D1,D2),foot=acts(btn('ادخل برقم هاتفك','A11bStart','secondary')))),
 ]),
 ('الترشيح',[
  ('fCity','المدينة',scr('بحث',sbox(),filt,D1,tab='find',end=BELL(),sheet=h2('المدينة')+pk.opts('city',[('كل المدن',''),('حلب',''),('أعزاز','')],1)+acts(btn('أظهر النتائج','results')))),
  ('fArea','المنطقة',scr('بحث',sbox(),filt,D1,tab='find',end=BELL(),sheet=h2('المنطقة في حلب')+pk.opts('area',[('كل المناطق',''),('الشهباء',''),('الموكامبو',''),('الفرقان',''),('العزيزية','')],0)+acts(btn('أظهر النتائج','results')))),
  ('fSpec','الاختصاص',scr('بحث',sbox(),filt,D1,tab='find',end=BELL(),sheet=h2('الاختصاص')+pk.opts('sp',[('كل الاختصاصات','')]+[(x,'') for x in SP],0)+acts(btn('أظهر النتائج','results')))),
 ]),
 ('المفضلة وأعطال',[
  ('favs','المفضلة',scr('المفضلة',stk(D1,dcard('د. باسل الخطيب','عظمية','مجمع النجار الطبي · الشهباء، حلب','لم يعد يستقبل الحجز هنا',ver=True,fav=True)),back='start')),
  ('loading','تحميل',scr('بحث',sbox(),*['<div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n3 }}" avatar="{{ yes }}"')+'</div>']*3,tab='find',end=BELL())),
  ('offline','بلا اتصال',scr('بحث',empty('wifi-slash','البحث يحتاج اتصالًا','مواعيدك وأوراقك المفتوحة ما زالت معك.',btn('أعد المحاولة','results','primary','rotate')),tab='find',end=BELL(),top=OFF)),
 ]),
]
board('A11bSearch','البحث',ss,'results','البحث بالاختصاص والمدينة والمنطقة والاسم، ويقبل اختلاف الإملاء.',pk=pk,data={'n3':3},companion=comp('results'))

# ---------------- 5 Doctor ----------------
pk=Pk()
DAYS=[('الأربعاء','23','6 أوقات'),('الخميس','24','11 وقتًا'),('الجمعة','25','عطلة'),('السبت','26','اكتمل'),('الأحد','27','14 وقتًا')]
def days(cur=1): return '<div class="days">'+''.join(f'<button type="button" class="day {"on" if i==cur else ""}" {"disabled" if i in (2,3) else ""}><span>{a}</span><b class="num">{b}</b><span>{c}</span></button>' for i,(a,b,c) in enumerate(DAYS))+'</div>'
def times(sel='10:15',to='',gone=''):
    def tb(t): return f'<a class="tm" href="{to}.dc.html">{t}</a>' if to else f'<button type="button" class="tm {"on" if t==sel else ""}" {"disabled" if t==gone else ""}>{t}</button>'
    return stk('<span class="b">صباحًا</span><div class="tms">'+''.join(tb(t) for t in ['09:00','09:30','10:15','10:45','11:00','11:30'])+'</div><span class="b">بعد الظهر</span><div class="tms">'+''.join(tb(t) for t in ['16:00','16:30','17:15'])+'</div>')
def dhead(n='د. سامر حداد',sp='طب عام',v=True): return '<div class="doc">'+av(n,'xl')+f'<span class="t"><span class="h2">{n}</span><span class="mut">{sp}</span>{VER if v else ""}</span></div>'
PLACE=crd(fct(('buildings','مجمع النجار الطبي · فرع الشهباء','شارع النيل، بناء الياسمين، الطابق 2. قرب صيدلية النيل'),('banknote','المعاينة '+L('150,000')+' ل.س','المراجعة خلال 10 أيام مجانية'),('clock','مدة الموعد نحو 15 دقيقة','')),'<div class="wrap">'+sm('الاتجاهات','','secondary')+sm('اتصل','','secondary','phone')+'</div>')
PLACE2=crd(fct(('buildings','مركز النور','الموكامبو، حلب. بناء الريحان، الطابق 1'),('phone',L('021 212 7788'),'')),'<div class="wrap">'+sm('الاتجاهات','','secondary')+'</div>')
FAVB=ib('heart','أضف إلى المفضلة','faved')
ds=[
 ('صفحة الطبيب',[
  ('page','بأوقات متاحة',scr('الطبيب',dhead(),stk(h2('أقرب الأوقات'),P('اضغط وقتًا لتحجزه.','mut'),days(),times('','A11bBook')),PLACE,stk(h2('عن الطبيب'),P('طب الأسرة ومتابعة الأمراض المزمنة. يتكلم العربية والإنكليزية.')),back='A11bSearch',end=FAVB,foot=acts(btn('احجز','A11bBook')))),
  ('faved','أُضيف إلى المفضلة',scr('الطبيب',dhead(),PLACE,back='A11bSearch',end=f'<button type="button" class="ib fav" aria-label="أزل من المفضلة" onClick="{{{{ go.page }}}}">{ic("heart")}</button>',snack=snack('أُضيف د. سامر إلى المفضلة','تراجع','page'))),
  ('branches','في أكثر من فرع',scr('الطبيب',dhead(),stk(h2('أين تريد الموعد؟'),pk.opts('br',[('فرع الشهباء','أقرب وقت: اليوم '+L('17:15')),('فرع الفرقان','أقرب وقت: السبت 26/12 '+L('10:00'))],0)),stk(h2('الأوقات'),days(),times('','A11bBook')),back='A11bSearch',end=FAVB,foot=acts(btn('احجز','A11bBook')))),
  ('full','لا وقت قريبًا',scr('الطبيب',dhead(),note('info','calendar','لا وقت متاح خلال 30 يومًا','جرّب طبيبًا آخر في العيادة نفسها، أو اتصل بها.'),stk(h2('في العيادة نفسها'),D2),PLACE,back='A11bSearch',end=FAVB)),
  ('phoneOnly','الحجز بالهاتف فقط',scr('الطبيب',dhead('د. ديما الأحمد','طب عام'),note('info','phone','هذه العيادة تحجز بالهاتف','بين 09:00 و17:00، عدا الجمعة.'),PLACE2,back='A11bSearch',end=FAVB,foot=acts(btn('اتصل بالعيادة','','primary','phone')))),
  ('loading','تحميل',scr('الطبيب','<div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n3 }}" avatar="{{ yes }}"')+'</div><div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n3 }}"')+'</div>',back='A11bSearch')),
  ('error','تعذّر التحميل',scr('الطبيب',empty('warning','لم نستطع فتح هذه الصفحة','المشكلة عندنا. جرّب بعد قليل.',btn('أعد المحاولة','page','primary','rotate')),back='A11bSearch')),
  ('gone','لم يعد متاحًا',scr('الطبيب',empty('user','لم يعد هذا الطبيب متاحًا للحجز','ربما انتقل أو أوقفت عيادته الحجز من التطبيق.',btn('ابحث عن طبيب آخر','A11bSearch')),back='A11bSearch')),
 ]),
 ('صفحة العيادة',[
  ('clinic','من رابط العيادة أو رمزها',scr('العيادة',stk('<h2 class="h1">مجمع النجار الطبي</h2>',P('الشهباء والفرقان، حلب','mut')),stk(h2('الأطباء'),D1,D2),stk(h2('الفروع'),lst(li('فرع الشهباء','شارع النيل، بناء الياسمين','مفتوح حتى '+L('21:00'),icb('map-pin'),NEXT,'page'),li('فرع الفرقان','مقابل الحديقة العامة','مفتوح حتى '+L('18:00'),icb('map-pin'),NEXT,'page'))),back='A11bSearch')),
 ]),
]
board('A11bDoctor','صفحة الطبيب والعيادة',ds,'page','البيانات المنشورة في A-11a. رابط العيادة أو رمزها يفتح هنا حين يكون التطبيق مثبتًا.',pk=pk,data={'n3':3},companion=comp('page','Small','Big'))

# ---------------- 6 Book ----------------
pk=Pk()
def steps(n): return '<div class="steps" role="img" aria-label="الخطوة %d من 4">'%n+''.join(f'<i class="{"on" if i<n else ""}"></i>' for i in range(4))+'</div>'
SUM=lambda t='الخميس 24/12 · '+L('10:15'): crd(f'<span class="when h2 num">{t}</span>',P('د. سامر حداد · طب عام<br>مجمع النجار الطبي · فرع الشهباء','mut'),cls='tint')
HOLD=lambda t='4:31':P(f'الوقت محجوز لك {L(t)} دقيقة','b ctr')
def res(icon,t,x,*b,cls='',**k): return scr('',stk(icb(icon,'round '+cls),P(t,'h1'),x if x.startswith('<') else P(x,'mut'),c='l'),nobar=True,mid=True,foot=acts(*b),**k)
bs=[
 ('الحجز',[
  ('type','1. نوع الموعد',scr('حجز موعد',steps(1),P('د. سامر حداد · فرع الشهباء','b'),pk.opts('ty',[('معاينة أولى','15 دقيقة · '+L('150,000')+' ل.س'),('مراجعة','10 دقائق · مجانية خلال 10 أيام من المعاينة'),('تخطيط قلب','20 دقيقة · السعر في العيادة. أحضر تخطيطًا سابقًا إن وُجد')],0),back='A11bDoctor',foot=acts(btn('متابعة','time')))),
  ('typeT','1. من وقت ضغطته في صفحة الطبيب',scr('حجز موعد',steps(1),SUM(),h2('ما نوع الموعد؟'),pk.opts('ty2',[('معاينة أولى','15 دقيقة · '+L('150,000')+' ل.س'),('مراجعة','10 دقائق · مجانية خلال 10 أيام من المعاينة'),('تخطيط قلب','20 دقيقة · لا يتسع لها هذا الوقت، فنعرض أوقاتًا أخرى')],0),back='A11bDoctor',foot=HOLD('4:58')+acts(btn('متابعة','who'),btn('غيّر الوقت','time','ghost')))),
  ('time','2. الوقت',scr('حجز موعد',steps(2),P('د. سامر حداد · فرع الشهباء','b'),days(),times(),back='type',foot=acts(btn('متابعة','who')))),
  ('queue','2. أو رقم في الدور',scr('حجز رقم',steps(2),P('د. باسل الخطيب · فرع الشهباء','b'),days(0),crd('<div class="turnBig"><span class="mut">رقمك</span><span class="n">31</span></div>',P('الوقت المتوقع نحو '+L('11:50')+'. الآن رقم 12.','ctr'),P('الرقم تقدير حتى تثبّته.','cap ctr')),P('تأخذه من بيتك وتتابعه من هنا.','mut'),back='type',foot=acts(btn('احجز هذا الرقم','who')))),
  ('who','3. لمن الموعد؟',scr('حجز موعد',steps(3),SUM(),stk(h2('لمن الموعد؟'),pk.opts('bw',[('ريم','أنت',av('ريم أحمد العلي')),('سلمى','8 سنوات',av('سلمى خالد العمر')),('كريم','5 سنوات',av('كريم خالد العمر')),('أحمد','71 سنة',av('أحمد العلي'))],1),sm('أضف فردًا','A11bFamily','ghost','plus')),back='time',foot=HOLD()+acts(btn('متابعة','review')))),
  ('review','4. المراجعة',scr('حجز موعد',steps(4),SUM(),fct(('user','سلمى خالد العمر','8 سنوات'),('banknote','المعاينة '+L('150,000')+' ل.س','تُدفع في العيادة'),('clock','احضر قبل 10 دقائق',''),('calendar','تلغي أو تنقل حتى '+L('06:15')+' غدًا','بعدها تتصل بالعيادة')),back='who',foot=HOLD('3:12')+acts(btn('ثبّت الموعد','share')))),
  ('reviewQ','مراجعة رقم الدور',scr('حجز رقم',steps(4),crd('<span class="h2 num">اليوم · رقم 31</span>',P('الوقت المتوقع نحو '+L('11:50')+'<br>د. باسل الخطيب · عظمية<br>مجمع النجار الطبي · فرع الشهباء','mut'),cls='tint'),fct(('user','ريم أحمد العلي','أنت'),('banknote','المعاينة '+L('200,000')+' ل.س','تُدفع في العيادة'),('calendar','تلغي حتى يُنادى رقمك','')),back='who',foot=HOLD('4:05')+acts(btn('ثبّت الرقم','doneQ')))),
  ('soon','يكاد الوقت ينتهي',scr('حجز موعد',steps(4),SUM(),fct(('user','سلمى خالد العمر','8 سنوات')),note('warning','clock','بقيت 45 ثانية','ثم يعود الوقت متاحًا لغيرك.'),back='who',foot=acts(btn('ثبّت الموعد','share'),btn('أحتاج وقتًا أكثر','review','secondary')))),
  ('share','مشاركة المعلومات الصحية',scr('أول حجز لسلمى من التطبيق هنا',P('تشارك العيادة ما كتبته عن صحة سلمى؟ يساعد الطبيب على تجنب دواء يؤذيها.'),crd(fct(('warning','حساسية: بنسلين',''),('medicines','أدوية: لا شيء',''),('blood-drop','زمرة الدم: '+L('A+'),''))),P('يظهر في ملفها «ذكره المريض» حتى يؤكده طبيب. تغيّر رأيك متى شئت.','cap'),back='review',foot=acts(btn('شارك وثبّت الموعد','done'),btn('ثبّت دون مشاركة','done','secondary')))),
  ('sending','جارٍ التثبيت',scr('حجز موعد',steps(4),SUM(),P('نثبّت الموعد. لا تغلق الصفحة.','mut'),foot=acts(S('Button','variant="primary" size="lg" loading="{{ yes }}"','ثبّت الموعد')))),
 ]),
 ('النتيجة',[
  ('done','ثُبّت الموعد',res('check','ثُبّت موعد سلمى','<div class="stk"><p class="h2 num">الخميس 24/12 · '+L('10:15')+'</p><p class="mut">د. سامر حداد · مجمع النجار الطبي، فرع الشهباء</p><p class="mut">احضر قبل 10 دقائق.</p></div>',btn('متابعة','perm'),btn('أضف إلى تقويم الهاتف','','ghost','calendar-plus'))),
  ('doneQ','ثُبّت الرقم',res('check','رقمك 31','<div class="stk"><p class="h2 num">اليوم · نحو '+L('11:50')+'</p><p class="mut">د. باسل الخطيب · مجمع النجار الطبي، فرع الشهباء</p><p class="mut">ابقَ في بيتك، وننبّهك حين يقترب دورك.</p></div>',btn('تابع الدور','A11bLive'),btn('شارك','','ghost'))),
  ('perm','إذن الإشعارات بعد أول حجز',res('bell-ring','ننبّهك حين يقترب الدور؟','يصلك تذكير قبل الموعد، وتنبيه حين يبقى أمامك 3 مرضى، ونداء إلى غرفة الطبيب. لا رسائل دعائية.',btn('فعّل التنبيهات','permSys'),btn('ليس الآن','A11bAppointments','ghost'))),
  ('permSys','نافذة إذن أندرويد',res('bell-ring','ننبّهك حين يقترب الدور؟','يصلك تذكير قبل الموعد، وتنبيه حين يبقى أمامك 3 مرضى، ونداء إلى غرفة الطبيب.',btn('فعّل التنبيهات','permSys'),btn('ليس الآن','A11bAppointments','ghost'),sheet=P('هذه النافذة يرسمها أندرويد','cap ctr')+h2('هل تسمح لتطبيق شفاء بإرسال إشعارات؟')+acts(btn('السماح','A11bAppointments','secondary'),btn('عدم السماح','A11bAppointments','ghost')))),
  ('pending','يحتاج موافقة العيادة',res('hourglass','أرسلنا الطلب إلى العيادة','<div class="stk"><p class="h2 num">الخميس 24/12 · '+L('10:15')+'</p><p class="mut">تردّ العيادة قبل '+L('08:15')+' غدًا. الوقت محجوز لسلمى حتى ذلك الحين.</p></div>',btn('إلى مواعيدي','A11bAppointments'),cls='warn')),
 ]),
 ('تعذّر الحجز',[
  ('failed','خطأ عندنا',scr('حجز موعد',steps(4),SUM(),note('danger','warning','لم يُثبَّت الموعد','المشكلة عندنا. الوقت ما زال محجوزًا لك، ولن يُحجز مرتين إن أعدت المحاولة.'),back='who',foot=HOLD('2:05')+acts(btn('أعد المحاولة','done'),btn('اتصل بالعيادة','','ghost','phone')))),
  ('taken','سبقك أحد',scr('حجز موعد',steps(2),note('warning','clock','حُجز '+L('10:15')+' قبلك بلحظات','اختر وقتًا آخر. أقرب وقت بعده '+L('10:45')+'.'),days(),times('10:45',gone='10:15'),back='A11bDoctor',foot=acts(btn('متابعة','who')))),
  ('expired','انتهى حجز الوقت',scr('حجز موعد',steps(4),note('warning','clock','مضت 5 دقائق','تحرّر الوقت '+L('10:15')+'. ما زال متاحًا، وما كتبته محفوظ.'),SUM(),back='who',foot=acts(btn('احجز الوقت مجددًا','review'),btn('اختر وقتًا آخر','time','ghost')))),
  ('sameDay','موعد في اليوم نفسه',scr('حجز موعد',note('info','calendar','لسلمى موعد مع د. سامر هذا اليوم','الخميس 24/12 '+L('10:15')+'. تستطيع نقله بدل حجز ثانٍ.'),back='time',foot=acts(btn('افتح الموعد','A11bAppointments'),btn('اختر يومًا آخر','time','ghost')))),
  ('limit','مواعيد كثيرة',scr('حجز موعد',note('warning','calendar','لسلمى 3 مواعيد قادمة في هذه العيادة','هذا أقصى ما يُحجز من التطبيق. ألغِ واحدًا أو اتصل بالعيادة.'),back='A11bDoctor',foot=acts(btn('افتح مواعيدها','A11bAppointments'),btn('اتصل بالعيادة','','ghost','phone')))),
  ('blocked','الحجز موقوف',scr('حجز موعد',note('info','phone','احجز بالهاتف','تطلب هذه العيادة أن تحجز معها مباشرة. '+L('021 212 3456')),back='A11bDoctor',foot=acts(btn('اتصل بالعيادة','','primary','phone')))),
  ('signin','زائر دون حساب',scr('حجز موعد',steps(3),SUM(),P(f'ادخل برقم هاتفك لنثبّت الموعد. نحفظ اختيارك حتى تعود. {g(22)}'),back='time',foot=HOLD()+acts(btn('ادخل برقم هاتفك','A11bStart')))),
  ('offline','انقطع الاتصال',scr('حجز موعد',steps(4),SUM(),P('لم يُرسل الحجز بعد. ما كتبته محفوظ.'),top=band('wifi-slash','لا اتصال. الحجز يحتاج إنترنت.'),back='who',foot=acts(btn('أعد المحاولة','done')))),
 ]),
]
board('A11bBook','الحجز',bs,'type','قواعد A-11a نفسها: حجز مؤقت 5 دقائق وحدود وموافقة. الجديد هنا مشاركة المعلومات الصحية وإذن الإشعارات.',pk=pk,companion=comp('who','Small','Big')+[('DoneDark','ثُبّت الموعد، داكن','normal','dark','done')])

# ---------------- 7 Appointments ----------------
pk=Pk()
seg=lambda v:'<div class="segW">'+S('SegmentedControl',f'aria-label="المواعيد" items="{{{{ segs }}}}" value="{v}"')+'</div>'
A1=apc('اليوم · رقم 31 · نحو '+L('11:50'),'ريم أحمد العلي','د. باسل الخطيب · عظمية','مجمع النجار الطبي · الشهباء',badge('الدور يتحرك','info','clock'),to='A11bLive')
def mine(*b,**k): return scr('مواعيدي',*b,tab='appt',end=BELL(),**k)
def one(st,*b,who=('سلمى خالد العمر','د. سامر حداد · طب عام'),when='الخميس 24/12 · '+L('10:15'),foot='',**k):
    return scr('الموعد',stk(f'<div class="row2 w"><span class="h1 num">{when}</span>{st}</div>','<div class="doc">'+av(who[0])+f'<span class="t"><b>{who[0]}</b><span class="mut">{who[1]}</span></span></div>'),*b,back='coming',foot=foot,**k)
WHERE=crd(fct(('map-pin','مجمع النجار الطبي · فرع الشهباء','شارع النيل، بناء الياسمين، الطابق 2'),('phone',L('021 212 3456'),'')),'<div class="wrap">'+sm('الاتجاهات','','secondary')+sm('اتصل','','secondary','phone')+sm('أضف إلى التقويم','','secondary','calendar-plus')+'</div>')
MV='<div class="wrap">'+sm('انقل الموعد','move','secondary')+sm('ألغِ الموعد','cancel','ghost')+'</div>'
NEARS=stk('<span class="b">أقرب الأوقات</span>','<div class="wrap">'+sm('الأحد '+L('09:00'),'A11bBook')+sm('الأحد '+L('10:45'),'A11bBook')+sm('الاثنين '+L('09:30'),'A11bBook')+'</div>')
as_=[
 ('القائمة',[
  ('coming','القادمة',mine(seg('c'),pk.people('ap'),A1,NEXTA,apc('الأحد 27/12 · '+L('17:30'),'أحمد العلي','د. باسل الخطيب · عظمية','مجمع النجار الطبي · الشهباء',CONF),apc('الثلاثاء 29/12 · '+L('12:00'),'كريم خالد العمر','د. سامر حداد · طب عام','مجمع النجار الطبي · الشهباء',PEND))),
  ('past','السابقة',mine(seg('p'),pk.people('ap2'),apc('الأربعاء 16/12 · '+L('11:00'),'ريم أحمد العلي','د. سامر حداد · طب عام','مجمع النجار الطبي · الشهباء',badge('انتهت الزيارة','neutral','check'),nx=ic('file-text','s')+' وصفة وإجازة من هذه الزيارة',to='A11bFile'),apc('الأحد 6/12 · '+L('09:30'),'أحمد العلي','د. باسل الخطيب · عظمية','مجمع النجار الطبي · الشهباء',badge('لم يحضر','warning','x')),apc('الأربعاء 2/12 · '+L('09:30'),'سلمى خالد العمر','د. سامر حداد · طب عام','مجمع النجار الطبي · الشهباء',badge('انتهت الزيارة','neutral','check'),nx=ic('file-text','s')+' وصفة وإحالة من هذه الزيارة',to='A11bFile'),apc('الأحد 22/11 · '+L('10:00'),'كريم خالد العمر','د. سامر حداد · طب عام','مجمع النجار الطبي · الشهباء',badge('ألغيته أنت','neutral','x')))),
  ('empty','لا مواعيد',mine(seg('c'),empty('calendar','لا مواعيد قادمة','تظهر هنا مواعيد عائلتك، حتى التي حجزها الاستقبال.',btn('احجز موعدًا','A11bSearch')))),
  ('longNames','أسماء طويلة',mine(seg('c'),apc('السبت 26/12 · '+L('10:00'),'عبد الرحمن محمد نور الدين الحاج حسين','د. عبد القادر مصطفى الشيخ إبراهيم · طب عام','مجمع النجار الطبي التخصصي · فرع الفرقان',WAITC))),
  ('loading','تحميل',mine(seg('c'),*['<div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n3 }}"')+'</div>']*3)),
  ('error','تعذّر التحميل',mine(seg('c'),empty('warning','لم نستطع تحميل مواعيدك','المشكلة عندنا وليست في هاتفك.',btn('أعد المحاولة','coming','primary','rotate')))),
  ('offline','بلا اتصال',mine(seg('c'),NEXTA,apc('الأحد 27/12 · '+L('17:30'),'أحمد العلي','د. باسل الخطيب · عظمية','مجمع النجار الطبي · الشهباء',badge('إلغاء بانتظار الاتصال','warning','wifi-slash')),top=OFF)),
 ]),
 ('موعد واحد',[
  ('one','قبل تأكيد الحضور',one(WAITC,WHERE,crd(fct(('banknote','المعاينة '+L('150,000')+' ل.س',''),('calendar','تلغي أو تنقل حتى '+L('06:15')+' غدًا',''))),MV,foot=acts(btn('أكّد الحضور','confirmed','primary','check')))),
  ('confirmed','أكّدت الحضور',one(CONF,WHERE,crd(fct(('banknote','المعاينة '+L('150,000')+' ل.س',''),('calendar','تلغي أو تنقل حتى '+L('06:15')+' غدًا',''))),MV)),
  ('approval','بانتظار الموافقة',one(PEND,note('info','clock','تردّ العيادة قبل '+L('08:15')+' غدًا','الوقت محجوز لسلمى حتى ذلك الحين.'),WHERE,acts(btn('اسحب الطلب','cancel','ghost')))),
  ('refused','لم توافق العيادة',one(badge('لم توافق العيادة','danger','x'),note('info','info','سبب العيادة','الطبيب غير موجود.'),NEARS,foot=acts(btn('كل الأوقات','A11bBook'),btn('اتصل بالعيادة','','ghost','phone')))),
  ('noAnswer','لم تردّ العيادة',one(badge('لم تؤكده العيادة','warning','clock'),note('info','info','لم تردّ العيادة في الوقت','لم يُحجز الموعد. اختر وقتًا آخر أو اتصل بها.'),NEARS,foot=acts(btn('كل الأوقات','A11bBook'),btn('اتصل بالعيادة','','ghost','phone')))),
  ('byClinic','ألغته العيادة',one(badge('ألغته العيادة','danger','x'),note('warning','info','اعتذرت العيادة عن هذا الموعد','الطبيب غير موجود.'),NEARS,foot=acts(btn('كل الأوقات','A11bBook'),btn('اتصل بالعيادة','','ghost','phone')))),
  ('pastOne','موعد سابق',one(badge('انتهت الزيارة','neutral','check'),lst(li('أوراق هذه الزيارة','وصفة وإجازة','',icb('file-text'),NEXT,'A11bFile')),who=('ريم أحمد العلي','د. سامر حداد · طب عام'),when='الأربعاء 16/12 · '+L('11:00'),foot=acts(btn('احجز مرة ثانية','A11bBook')))),
  ('clinicMoved','نقلته العيادة',one(WAITC,note('warning','calendar','نقلت العيادة الموعد','كان الخميس '+L('10:15')+' وصار الخميس '+L('12:30')+'.'),WHERE,MV,when='الخميس 24/12 · '+L('12:30'),foot=acts(btn('يناسبني','confirmed','primary','check')))),
  ('late','بعد مهلة الإلغاء',one(CONF,note('info','phone','للتغيير اتصل بالعيادة','انتهت مهلة الإلغاء والنقل من التطبيق عند '+L('06:15')+'.'),WHERE)),
  ('unavailable','العيادة غير متاحة',one(badge('العيادة غير متاحة','warning','warning'),note('warning','phone','اتصل بالعيادة قبل أن تذهب','لا نستطيع تأكيد هذا الموعد من التطبيق الآن. '+L('021 212 3456')),foot=acts(btn('اتصل بالعيادة','','primary','phone')))),
 ]),
 ('النقل والإلغاء',[
  ('move','نقل الموعد',scr('نقل الموعد',P('الموعد الآن: الخميس '+L('10:15')+'. يبقى لك حتى تثبّت الجديد.','mut'),days(4),times('10:45'),back='one',foot=acts(btn('انقله إلى الأحد '+L('10:45'),'moved')))),
  ('moved','نُقل',one(WAITC,WHERE,MV,when='الأحد 27/12 · '+L('10:45'),snack=snack('نُقل موعد سلمى إلى الأحد'))),
  ('moveWait','النقل ينتظر الموافقة',one(CONF,note('info','clock','طلبت نقله إلى الأحد '+L('10:45'),'تردّ العيادة قبل '+L('08:15')+' غدًا. موعدك الحالي لك حتى ذلك الحين.'),WHERE,acts(btn('اسحب طلب النقل','one','ghost')))),
  ('moveNo','لم يُقبل النقل',one(CONF,note('warning','info','لم تقبل العيادة النقل','موعدك الخميس '+L('10:15')+' كما هو.'),WHERE,MV)),
  ('movesUsed','نفدت مرات النقل',one(CONF,note('info','phone','نقلته 3 مرات','للنقل مرة أخرى اتصل بالعيادة. الإلغاء ما زال متاحًا.'),WHERE,'<div class="wrap">'+sm('ألغِ الموعد','cancel','ghost')+'</div>')),
  ('cancel','تأكيد الإلغاء',one(CONF,WHERE,sheet=h2('تلغي موعد سلمى؟')+P('الخميس 24/12 · '+L('10:15')+' مع د. سامر حداد. يذهب الوقت لمريض آخر.')+acts(btn('ألغِ الموعد','cancelled','danger'),btn('انقله بدل ذلك','move','secondary'),btn('أبقِه','one','ghost')))),
  ('cancelled','أُلغي',one(badge('ألغيته أنت','neutral','x'),P('أُلغي اليوم '+L('09:41')+'.','mut'),foot=acts(btn('احجز موعدًا آخر','A11bBook')))),
  ('queued','إلغاء بلا اتصال',one(badge('بانتظار الاتصال','warning','wifi-slash'),note('warning','wifi-slash','لم يصل الإلغاء إلى العيادة بعد','نرسله حين يعود الاتصال. إن عاد بعد '+L('06:15')+' غدًا لا يُقبل، ونخبرك.'),acts(btn('تراجع عن الإلغاء','one','secondary')),top=OFF)),
  ('tooLate','رُفض بعد العودة',one(CONF,note('danger','x-circle','لم يُلغَ الموعد','عاد الاتصال بعد انتهاء المهلة. الموعد قائم.'),WHERE,foot=acts(btn('اتصل بالعيادة','','primary','phone')))),
 ]),
]
board('A11bAppointments','مواعيدي',as_,'coming','مواعيد العائلة كلها في كل العيادات المرتبطة، أيًا كان من حجزها.',pk=pk,data={'n3':3,'segs':[{'value':'c','label':'القادمة'},{'value':'p','label':'السابقة'}]},companion=comp('coming')+[('OneBig','موعد واحد بنص مضاعف','big','light','one')])
