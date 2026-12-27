from app2 import *
# ---------------- 8 Live ----------------
pk=Pk()
FOOTA=lambda:acts(btn('وصلتُ إلى العيادة','arrive','secondary','check'))
def tri(now,ahead,exp): return f'<div class="tri"><div><span>الآن</span><b>{now}</b></div><div><span>أمامك</span><b>{ahead}</b></div><div><span>الوقت المتوقع</span><b>{exp}</b></div></div>'
def lv(big,now,ahead,exp,*b,st=badge('الدور يتحرك','info','clock'),fresh='حُدّث الآن',me=9,cur=6,**k):
    k.setdefault('back','A11bHome')
    return scr('دور ريم',crd(f'<div class="turnBig"><span class="mut">رقمك</span><span class="n">{big}</span>{st}</div>',track(10,me,cur),tri(now,ahead,exp),P(f'{fresh} · الوقت تقدير وقد يتغير','cap ctr')),P('د. باسل الخطيب · العيادة 2<br>مجمع النجار الطبي، فرع الشهباء','mut ctr'),*b,**k)
NEAR=lambda t='حين يبقى أمامك 3':lst(li('نبّهني',t,'',icb('bell-ring'),'غيّر','nearPick'))
GOT=lambda t:lst(li('متى أنطلق؟','الطريق 20 دقيقة. انطلق نحو '+L(t)+'، لتصل قبل الدور بـ 10 دقائق','',icb('route'),m(2),'travel'))
GO=GOT('11:20')
ACTQ='<div class="wrap">'+sm('الاتجاهات','','secondary')+sm('اتصل','','secondary','phone')+sm('ألغِ الرقم','cancelQ','ghost')+'</div>'
ls=[
 ('في البيت',[
  ('far','الدور بعيد',lv('31','19','11','11:50',GO,NEAR(),FOOTA(),ACTQ,me=9,cur=2)),
  ('nearPick','متى ننبّهك؟',lv('31','19','11','11:50',NEAR(),me=9,cur=2,sheet=h2('نبّهني حين يبقى أمامي')+pk.opts('nr',[('2 مريضان',''),('3 مرضى','اختيار العيادة'),('5 مرضى',''),('10 مرضى',''),('لا تنبّهني','يصلك النداء فقط')],1)+P(f'نتذكر اختيارك في المرة القادمة. {g(5)}','cap')+acts(btn('احفظ','far')))),
  ('travel','وقت الطريق',lv('31','19','11','11:50',GO,me=9,cur=2,sheet=h2('كم يستغرق الطريق؟')+pk.chips('tr',['10 دقائق','20 دقيقة','30 دقيقة','45 دقيقة','ساعة'],1)+P('ننبّهك لتنطلق بحيث تصل قبل دورك بـ 10 دقائق. لا نعرف موقعك ولا نطلبه.','mut')+acts(btn('احفظ','far'),btn('لا أريد هذا التنبيه','far','ghost')))),
  ('near','اقترب الدور',lv('31','27','3','11:50',note('info','clock','اقترب دورك','بقي أمامك 3 مرضى.'),NEAR(),FOOTA(),ACTQ,me=9,cur=6)),
  ('delay','الطبيب متأخر',lv('31','19','11','12:05',note('warning','clock','تأخر د. باسل 15 دقيقة','عدّلنا الوقت المتوقع ووقت انطلاقك.'),GOT('11:35'),FOOTA(),ACTQ,me=9,cur=2)),
  ('before','قبل بدء الدوام',lv('31','لم يبدأ','30','11:50',P('يبدأ د. باسل '+L('08:30')+'. يتحرك الدور بعدها.','ctr'),NEAR(),ACTQ,st=badge('لم يبدأ الدور','neutral','clock'),me=9,cur=0)),
 ]),
 ('إلغاء الرقم',[
  ('cancelQ','تأكيد الإلغاء',lv('31','19','11','11:50',me=9,cur=2,sheet=h2('تلغي رقم ريم في الدور؟')+P('رقم 31 عند د. باسل الخطيب اليوم. إن حجزت بعدها تأخذ رقمًا جديدًا في آخر الدور.')+acts(btn('ألغِ الرقم','cancelledQ','danger'),btn('أبقِه','far','ghost')))),
  ('cancelledQ','أُلغي',scr('دور ريم',stk(icb('check','round mutd'),P('أُلغي رقمك','h1'),P('خرجت ريم من دور د. باسل اليوم.','mut'),c='l'),mid=True,back='A11bHome',foot=acts(btn('احجز موعدًا آخر','A11bBook'),btn('إلى الرئيسية','A11bHome','ghost')))),
  ('cancelLate','نودي قبل الإلغاء',scr('دور ريم',note('warning','info','لم يُلغَ الرقم','نودي على رقمك '+L('11:46')+' قبل أن يصل الإلغاء. إن لم تستطع الحضور فاتصل بالعيادة.'),back='A11bHome',foot=acts(btn('اتصل بالعيادة','','primary','phone'),btn('افتح الدور','called','ghost')))),
 ]),
 ('النداء',[
  ('called','نودي عليك',raw(bar('دور ريم','A11bHome')+'<main class="call"><p>ريم · د. باسل الخطيب</p><div class="ring"><span class="n">31</span></div><p class="w">تفضّل إلى العيادة 2</p><p>الطابق 2 · نودي '+L('11:46')+'</p></main><div class="foot">'+acts(btn('اتصل بالعيادة','','secondary','phone'))+'</div>')),
  ('recalled','نداء ثانٍ',raw(bar('دور ريم','A11bHome')+'<main class="call"><p>ريم · د. باسل الخطيب</p><div class="ring"><span class="n">31</span></div><p class="w">نداء ثانٍ: تفضّل إلى العيادة 2</p><p>الطابق 2 · نودي '+L('11:46')+' ثم '+L('11:48')+'</p></main><div class="foot">'+acts(btn('اتصل بالعيادة','','secondary','phone'))+'</div>')),
  ('inside','عند الطبيب',scr('دور ريم',stk(icb('stethoscope','round'),P('أنت الآن عند الطبيب','h1'),P('تصلك أوراق الزيارة هنا حين تصدرها العيادة.','mut'),c='l'),mid=True,back='A11bHome')),
  ('passed','فاتك الدور',scr('دور ريم',crd(f'<div class="turnBig"><span class="mut">رقمك</span><span class="n">31</span>{badge("مرّ دورك","warning","warning")}<span>الآن رقم 33</span></div>'),P(f'نودي عليك '+L('11:46')+' و'+L('11:48')+f'. راجع الاستقبال ليعيدك إلى الدور. {g(11)}'),back='A11bHome',foot=acts(btn('اتصل بالعيادة','','primary','phone')))),
  ('done','انتهت الزيارة',scr('دور ريم',stk(icb('check','round'),P('انتهت زيارتك','h1'),P('أصدرت العيادة ورقة جديدة.','mut'),c='l'),mid=True,back='A11bHome',foot=acts(btn('افتح ملفي الطبي','A11bFile'),btn('إلى الرئيسية','A11bHome','ghost')))),
 ]),
 ('تحميل وانقطاع',[
  ('loading','تحميل',scr('دور ريم','<div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n4 }}"')+'</div><div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n4 }}"')+'</div>',back='A11bHome')),
  ('stale','لم يتحدّث',lv('31','24','6','11:50',NEAR(),st=badge('كما كان '+L('10:52'),'warning','wifi-slash'),fresh='آخر تحديث '+L('10:52'),top=band('wifi-slash','لا اتصال. قد يكون الدور تقدّم. اتصل بالعيادة إن كنت قريبًا من موعدك.'),me=9,cur=2,foot=acts(btn('اتصل بالعيادة','','secondary','phone')))),
  ('stopped','توقف الدور',lv('31','19','11','—',note('warning','clock','توقف الدور مؤقتًا','تقول العيادة: الطبيب في حالة طارئة. ننبّهك حين يعود.'),ACTQ,st=badge('متوقف مؤقتًا','warning','clock'),me=9,cur=2)),
  ('dayOff','ألغت العيادة اليوم',scr('دور ريم',stk(icb('warning','round warn'),P('أُلغي دوام د. باسل اليوم','h1'),P('اعتذرت العيادة عن بقية الدور. رقمك 31 لم يعد صالحًا.','mut'),c='l'),mid=True,back='A11bHome',foot=acts(btn('احجز يومًا آخر','A11bBook'),btn('اتصل بالعيادة','','ghost','phone')))),
 ]),
 ('تسجيل الوصول',[
  ('arrive','مسح رمز الشاشة',raw(bar('سجّل وصولك','far')+'<main class="scan"><div class="fr"></div></main><div class="foot">'+P('وجّه الهاتف إلى الرمز على شاشة قاعة الانتظار.','ctr')+acts(btn('لا أستطيع المسح','typeArrive','ghost'))+'</div>')),
  ('camera','الكاميرا ممنوعة',scr('سجّل وصولك',empty('scan','نحتاج الكاميرا لمسح الرمز','لا نحفظ أي صورة. أو اكتب الرمز الظاهر تحته على الشاشة.',btn('اسمح بالكاميرا','arrive'),btn('اكتب الرمز','typeArrive','secondary')),back='far')),
  ('typeArrive','كتابة الرمز',scr('سجّل وصولك',P('اكتب الرمز المكتوب على شاشة قاعة الانتظار.'),inp('رمز الوصول','5T9K',ltr=True).replace(' inputmode="numeric"',''),back='arrive',foot=acts(btn('سجّل الوصول','arrived')))),
  ('arriveWho','من وصل؟',scr('سجّل وصولك',P('لعائلتك موعدان اليوم في هذه العيادة. من وصل؟'),'<div class="crd">'+chk('ريم · رقم 31 · د. باسل الخطيب',True)+chk('سلمى · رقم 24 · د. سامر حداد',True)+'</div>',P(g(12)),back='far',foot=acts(btn('سجّل الوصول','arrived')))),
  ('arrived','سُجّل الوصول',lv('31','28','2','11:50',P('اجلس في قاعة الانتظار. يصلك النداء هنا وعلى الشاشة.','ctr'),st=badge('سُجّل وصولك '+L('11:28'),'success','check'),me=9,cur=7)),
  ('arriveFail','رمز لا يصلح',scr('سجّل وصولك',stk(icb('qr','round warn'),P('هذا الرمز لا يصلح','h1'),P('ربما هو لعيادة أخرى أو من يوم سابق. امسح الرمز الظاهر الآن على الشاشة، أو أخبر الاستقبال.','mut'),c='l'),mid=True,back='far',foot=acts(btn('امسح مجددًا','arrive')))),
  ('arrivalUndone','لم يجدك الاستقبال',lv('31','28','2','11:50',note('warning','user','لم يجدك الاستقبال في القاعة','أُلغي تسجيل وصولك وبقي رقمك 31. إن كنت هنا فأخبر الاستقبال، فهو يسجّلك.'),me=9,cur=7)),
  ('arriveNone','لا موعد اليوم هنا',scr('سجّل وصولك',stk(icb('calendar','round mutd'),P('لا موعد لكم اليوم هنا','h1'),P('ربما موعدكم في فرع آخر أو يوم آخر. راجع مواعيدك أو اسأل الاستقبال.','mut'),c='l'),mid=True,back='far',foot=acts(btn('افتح مواعيدي','A11bAppointments')))),
  ('arriveWait','الموعد ينتظر الموافقة',scr('سجّل وصولك',stk(icb('clock','round warn'),P('لم توافق العيادة على الموعد بعد','h1'),P('اسأل الاستقبال، فهو يوافق عليه ويسجّل وصولك.','mut'),c='l'),mid=True,back='far',foot=acts(btn('حسنًا','far')))),
  ('arriveOff','التسجيل متوقف',scr('سجّل وصولك',stk(icb('buildings','round mutd'),P('سجّل وصولك عند الاستقبال','h1'),P('أوقفت العيادة تسجيل الوصول من التطبيق.','mut'),c='l'),mid=True,back='far',foot=acts(btn('حسنًا','far')))),
  ('early','قبل الوقت',scr('سجّل وصولك',stk(icb('clock','round warn'),P('وصلت مبكرًا','h1'),P('يبدأ التسجيل من التطبيق '+L('09:50')+'، قبل موعدك بساعتين. إن أردت الانتظار هنا أخبر الاستقبال.','mut'),c='l'),mid=True,back='far',foot=acts(btn('حسنًا','far')))),
 ]),
]
board('A11bLive','الدور المباشر',ls,'far','الأرقام كما على شاشة العيادة. الوقت تقدير دائمًا. تسجيل الوصول يظهر فقط حين يفعّله مالك العيادة.',pk=pk,data={'n4':4},companion=comp('near')+[('CalledDark','نودي عليك، داكن','normal','dark','called'),('CalledSmall','نودي عليك، هاتف صغير','small','light','called'),('CalledBig','نودي عليك، نص مضاعف','big','light','called')])

# ---------------- 9 Notify ----------------
pk=Pk()
def ntf(t,x,acts_=(),when='الآن',ongoing=''):
    return f'<div class="ntf"><span class="o"><i>ش</i>شفاء · {when}{" · مستمر" if ongoing else ""}</span><b>{t}</b><span class="mut">{x}</span>{ongoing}'+('<span class="acts">'+''.join(f'<button type="button"{act(b)}>{a}</button>' for a,b in acts_)+'</span>' if acts_ else '')+'</div>'
def lock(clk,*n): return raw(f'<main class="lock"><p class="clk">{clk}</p><p class="ctr">الأربعاء 23 كانون الأول</p>'+''.join(n)+'</main>')
BARO=lambda c,t:'<div class="track">'+''.join(f'<i class="{"on" if i<c else "me" if i==9 else ""}"></i>' for i in range(10))+f'</div><span class="cap">{t}</span>'
R1='سلمى · الخميس 24/12 · '+L('10:15')+' · مجمع النجار الطبي'
ns=[
 ('الموعد',[
  ('remind','تذكير بزرين',lock(L('18:00'),ntf('موعد سلمى غدًا',R1,[('تأكيد','okd'),('إلغاء','undo')]))),
  ('okd','بعد التأكيد',lock(L('18:00'),ntf('أكّدت حضور سلمى',R1))),
  ('undo','بعد الإلغاء، 10 ثوانٍ',lock(L('18:01'),ntf('يُلغى موعد سلمى بعد 10 ثوانٍ',R1,[('تراجع','remind')])+f'<p class="ctr">{g(10)}</p>')),
  ('cancelled','أُلغي',lock(L('18:01'),ntf('أُلغي موعد سلمى',R1,[('احجز موعدًا آخر','remind')]))),
  ('moved','نقلته العيادة',lock(L('09:41'),ntf('تغيّر وقت موعد سلمى','صار الخميس 24/12 · '+L('12:30')+' · مجمع النجار الطبي',[('افتح الموعد','moved')]))),
 ]),
 ('الدور',[
  ('ongoing','إشعار مستمر يتقدم',lock(L('11:02'),ntf('أمام ريم 5','رقمها 31 · الآن 25 · نحو '+L('11:50'),ongoing=BARO(5,'مجمع النجار الطبي · حُدّث '+L('11:02')))+f'<p class="ctr">{m(1)}</p>')),
  ('leave','وقت الانطلاق',lock(L('11:20'),ntf('انطلق الآن لموعد ريم','الطريق 20 دقيقة · الدور نحو '+L('11:50')+' · مجمع النجار الطبي')+f'<p class="ctr">{m(2)}</p>')),
  ('near','اقترب دورك',lock(L('11:14'),ntf('اقترب دور ريم','بقي أمامها 3 مرضى · رقم 31 · مجمع النجار الطبي',[('افتح الدور','near')]))),
  ('called','النداء',lock(L('11:46'),ntf('ريم: تفضّل إلى العيادة 2','رقم 31 · مجمع النجار الطبي',[('افتح الدور','called')]))),
  ('delay','تأخر الطبيب (يوم آخر)',lock(L('10:35'),ntf('تأخر دور ريم نحو 15 دقيقة','المتوقع '+L('12:05')+' · مجمع النجار الطبي'))),
 ]),
 ('الملف والحساب',[
  ('paper','ورقة جديدة',lock(L('12:20'),ntf('ورقة جديدة من العيادة','ريم · مجمع النجار الطبي',[('افتحها','paper')]))),
  ('device','دخول من هاتف آخر',lock(L('20:14'),ntf('دخل هاتف جديد إلى حسابك','إن لم تكن أنت، أنهِ دخوله الآن.',[('راجع أجهزتي','device')])+f'<p class="ctr">{m(6)}</p>')),
  ('access','تغيير في من يرى ملفك',lock(L('19:05'),ntf('تغيّر من يرى أوراقك','افتح التطبيق لتراه.'))),
 ]),
]
board('A11bNotify','الإشعارات على شاشة القفل',ns,'near','يرسمها أندرويد، والكلام والأزرار منا. لا يظهر أبدًا نوع الورقة ولا اختصاص الطبيب.',pk=pk,companion=comp('ongoing','Small'))

# ---------------- 10 File ----------------
pk=Pk()
NEW='<span class="newDot"></span><b style="color: var(--shifa-color-text-default);">جديد</b>'
def dr(t,sub,ico='file-text',new=False,st='',to='',cl='مجمع النجار الطبي'): return li(t,sub,cl,icb(ico),(NEW if new else st)+('' if st else NEXT),to)
RX=dr('وصفة طبية','د. سامر حداد',new=True,to='rx',ico='medicines'); SMRY=dr('ملخص الزيارة','د. سامر حداد',new=True,to='summary',ico='stethoscope'); LV=dr('إجازة مرضية','د. سامر حداد',to='rx'); IMG=dr('صورة أشعة','أضافتها د. ديما الأحمد',ico='image',to='attach',cl='مركز النور')
OLDRX=dr('وصفة طبية','د. سامر حداد',ico='medicines',st=badge('ملغاة','danger','x'),to='cancelledDoc')
kinds=pk.chips('fk',['الكل','وصفات','تقارير','إجازات','إحالات','ملخصات','صور'],0)
def ff(*b,**k):
    k.setdefault('end',sm('من فتحه؟','A11bHealth','ghost')); return scr('ملفي الطبي',*b,tab='file',**k)
def paper(void=False): return f'''<div class="ppr" style="position: relative;"><div class="hd"><span><b>مجمع النجار الطبي</b><br>د. سامر حداد · طب عام</span><span class="num">{L("2026-000398" if void else "2026-000431")}<br>{L("16/12/2026")}</span></div><span>ريم أحمد العلي · 34 سنة · أنثى</span><b>وصفة طبية</b><div class="rx"><b dir="ltr">Paracetamol 500 mg, tablet</b><span>حبة كل 8 ساعات عند اللزوم، 5 أيام</span></div><div class="rx"><b dir="ltr">Chlorhexidine 0.12%, mouthwash</b><span>مضمضة مرتين يوميًا، 7 أيام</span></div><div class="rx"><b dir="ltr">Sodium chloride 0.9%, nasal spray</b><span>بخة في كل منخر 3 مرات يوميًا</span></div><span class="cap" style="color:#555;">صدرت من شفاء. يتحقق منها بالرمز المطبوع.</span>{"<span class='void'>ملغاة</span>" if void else ""}</div>'''
def dv(t,*b,**k): k.setdefault('back','list'); return scr(t,*b,**k)
MORE=ib('share','مشاركة','share')
fl=[
 ('القائمة',[
  ('list','أوراقي',ff(pk.people('fw',1),kinds+f'<span>{m(7)}</span>',stk(h2('الأربعاء 16/12/2026'),lst(RX,SMRY,LV,OLDRX)),stk(h2('الأحد 22/11/2026'),lst(IMG)),P(f'أوراق كل العيادات في قائمة واحدة، الأحدث أولًا. {g(6)}','cap'))),
  ('child','ملف طفل',ff(pk.people('fw2',2),stk(h2('الأربعاء 2/12/2026'),lst(dr('وصفة طبية','د. سامر حداد',ico='medicines',to='rx'),dr('إحالة إلى طبيب','د. سامر حداد',ico='arrow-forward',to='rx'))))),
  ('empty','لا أوراق بعد',ff(pk.people('fw3',1),empty('file-text','لا أوراق بعد','تظهر هنا الوصفات والتقارير حين تصدرها العيادة. ما سبق استعمال العيادة للتطبيق يظهر إن أظهره الطبيب.'))),
  ('closed','ملف بالغ مغلق',ff(pk.people('fw4',4),empty('lock','ملف أحمد الطبي مغلق','ترى مواعيده. أوراقه تُفتح حين يوافق هو.',btn('اطلب موافقته','A11bFamily')))),
  ('noLink','لا ملف مرتبط',ff(pk.people('fw5',3),empty('file-text','لا ملف لكريم في أي عيادة','يُنشأ عند أول زيارة، أو اعثر على ملف سابق.',btn('اعثر على ملف','A11bFamily','secondary')))),
  ('lockScreen','مقفل بالبصمة',ff(stk(icb('fingerprint','round'),P('ملفك مقفل','h1'),P(f'يُقفل بعد 5 دقائق من الخروج. {g(7)}','mut'),c='l'),mid=True,foot=acts(btn('افتح ببصمتك أو قفل هاتفك','list')))),
  ('offline','بلا اتصال',ff(pk.people('fw6',1),lst(RX.replace(NEW,''),dr('إجازة مرضية','د. سامر حداد',st='تحتاج اتصالًا')),P('الأوراق التي فتحتها من قبل تُقرأ دون اتصال.','cap'),top=OFF)),
  ('loading','تحميل',ff(pk.people('fw7',1),'<div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n3 }}"')+'</div><div class="crd">'+S('Skeleton','label="تحميل" lines="{{ n3 }}"')+'</div>')),
 ]),
 ('ورقة واحدة',[
  ('rx','وصفة',dv('وصفة طبية',P('ريم · د. سامر حداد · '+L('16/12/2026'),'mut'),paper(),end=MORE,foot=acts(btn('أظهرها للصيدلي','pharmacy')))),
  ('pharmacy','عرض الصيدلية',raw(bar('وصفة ريم أحمد العلي','rx')+'<main class="sc"><p class="b num">رقم '+L('2026-000431')+' · '+L('16/12/2026')+'</p><ul class="ph fct"><li><span class="d" dir="ltr">Paracetamol<br>500 mg</span><span>حبوب · حبة كل 8 ساعات عند اللزوم، 5 أيام</span></li><li><span class="d" dir="ltr">Chlorhexidine<br>0.12%</span><span>مضمضة · مرتين يوميًا، 7 أيام</span></li><li><span class="d" dir="ltr">Sodium chloride<br>0.9%</span><span>بخاخ أنف · 3 مرات يوميًا</span></li></ul>'+P('د. سامر حداد · مجمع النجار الطبي · '+L('021 212 3456'),'mut')+P(f'تبقى الشاشة مضاءة هنا {m(4)}','cap')+'</main>')),
  ('summary','ملخص الزيارة',dv('ملخص الزيارة',P('ريم · د. سامر حداد · '+L('16/12/2026'),'mut'),crd(stk('<span class="b">ما وجده الطبيب</span>',P('التهاب حلق خفيف.')),stk('<span class="b">ما عليك فعله</span>',P('راحة وسوائل دافئة، والدواء كما في الوصفة. راجع العيادة إن بقيت الحرارة أكثر من 3 أيام.')),stk('<span class="b">المراجعة</span>',P('بعد 10 أيام، أو قبلها إن ساءت الأعراض.'))),end=MORE,foot=acts(btn('احجز المراجعة','A11bBook','secondary','calendar-plus')))),
  ('edited','ملخص عُدّل',dv('ملخص الزيارة',P('ريم · د. سامر حداد · '+L('16/12/2026'),'mut'),note('info','info','عُدّل يوم '+L('18/12/2026'),'تغيّر موعد المراجعة: بعد 7 أيام بدل 10.'),crd(stk('<span class="b">ما وجده الطبيب</span>',P('التهاب حلق خفيف.')),stk('<span class="b">ما عليك فعله</span>',P('راحة وسوائل دافئة، والدواء كما في الوصفة. راجع العيادة إن بقيت الحرارة أكثر من 3 أيام.')),stk('<span class="b">المراجعة</span>',P('بعد 7 أيام.'))),P(g(19)),end=MORE)),
  ('attach','صورة أضافتها العيادة',dv('صورة أشعة',P('ريم · د. ديما الأحمد · مركز النور · '+L('22/11/2026'),'mut'),f'<div style="display:grid;place-items:center;height:380px;background:var(--shifa-color-bg-surface-raised);border-radius:var(--shifa-shape-radius-control);color:var(--shifa-color-text-muted);"><span class="stk ctr" style="align-items:center;">{ic("image","x")}<span>صورة أشعة تجريبية</span></span></div>',P('قرّب بإصبعين.','cap ctr'),end=MORE)),
  ('cancelledDoc','ورقة ملغاة',dv('وصفة طبية',note('danger','x-circle','ألغاها الطبيب يوم '+L('16/12/2026'),'لا تستعملها. حلّت محلها وصفة أحدث.'),paper(True),foot=acts(btn('افتح الوصفة الصالحة','rx')))),
  ('withdrawn','سحبها الطبيب',dv('ورقة',empty('eye-slash','لم تعد هذه الورقة ظاهرة','سحبتها العيادة. اسألها إن كنت تحتاجها.',btn('اتصل بالعيادة','','secondary','phone')))),
  ('share','قبل المشاركة',dv('وصفة طبية',paper(),sheet=h2('مشاركة الوصفة خارج التطبيق؟')+P('بعد إرسالها لا نستطيع سحبها، ويقرؤها كل من تصله.')+acts(btn('اختر أين ترسلها','rx'),btn('تراجع','rx','ghost')))),
  ('fetch','تنزيل الورقة',dv('وصفة طبية','<div class="crd" style="align-items:center;">'+S('Spinner','size="md"')+P('ننزّل الورقة ونتأكد أنها كما أصدرها الطبيب.','ctr')+'</div>')),
  ('broken','تعذّر فتحها',dv('وصفة طبية',empty('warning','لم تُفتح الورقة','وصلت ناقصة فلم نعرضها. جرّب مرة أخرى.',btn('أعد التنزيل','rx')))),
 ]),
]
board('A11bFile','ملفي الطبي',fl,'list','تظهر الوصفة والإجازة والتقرير والإحالة تلقائيًا حين تصدر، والملخص والصور بضغطة من الطبيب.',pk=pk,data={'n3':3},companion=comp('list')+[('PharmacyBig','عرض الصيدلية بنص مضاعف','big','light','pharmacy')])

# ---------------- 11 Health ----------------
pk=Pk()
HP=lambda k:pk.people(k,0,False)
def row(t,v,to,ic_): return li(t,v,'',icb(ic_),NEXT,to)
def edit(t,q,key,cur,extra='',**k): return scr(t,P(q),pk.opts(key,[('نعم',''),('لا يوجد',''),('لا أعرف','')],cur),extra,back='mine',foot=acts(btn('احفظ','mine')),**k)
def tagx(t): return f'<span class="pchp on">{t} <span aria-label="أزل">{ic("x","s")}</span></span>'
hh=[
 ('ما أكتبه عن صحتي',[
  ('mine','معلوماتي الصحية',scr('معلوماتي الصحية',HP('hw'),P('تكتبها مرة واحدة، وتختار أي عيادة تراها.','mut'),lst(row('الحساسية','بنسلين، فول سوداني','allergy','warning'),row('أمراض مزمنة','ربو','chronic','heart-organ'),row('أدوية حالية','لا يوجد','meds','medicines'),row('زمرة الدم',L('A+'),'blood','blood-drop')),stk(h2('من يراها'),lst(li('مجمع النجار الطبي','تراها منذ 16/12/2026','',icb('buildings'),NEXT,'sharing'),li('مركز النور','لا تراها','',icb('buildings'),NEXT,'sharing'))),back='A11bSettings')),
  ('blank','لم تُكتب بعد',scr('معلوماتي الصحية',HP('hw2'),P('معلومات قليلة تحميك: يراها الطبيب قبل أن يكتب دواء.'),lst(row('الحساسية','لم تُجب بعد','allergy','warning'),row('أمراض مزمنة','لم تُجب بعد','chronic','heart-organ'),row('أدوية حالية','لم تُجب بعد','meds','medicines'),row('زمرة الدم','لم تُجب بعد','blood','blood-drop')),back='A11bSettings')),
  ('allergy','الحساسية',edit('الحساسية','هل عند ريم حساسية من دواء أو طعام؟','al',0,stk('<div class="wrap">'+tagx('بنسلين')+tagx('فول سوداني')+'</div>',inp('أضف حساسية','',ph='مثال: أسبرين')))),
  ('chronic','أمراض مزمنة',edit('أمراض مزمنة','هل عند ريم مرض دائم يتابعه طبيب؟','ch',0,stk('<div class="wrap">'+tagx('ربو')+'</div>',inp('أضف مرضًا','',ph='مثال: سكري')))),
  ('meds','أدوية حالية',edit('أدوية حالية','هل تأخذ ريم دواء بانتظام الآن؟','me',1,P(f'«لا يوجد» غير «لا أعرف»، والطبيب يرى الفرق. {g(13)}','cap'))),
  ('blood','زمرة الدم',scr('زمرة الدم',pk.chips('bl',[L(x) for x in ['O+','O-','A+','A-','B+','B-','AB+','AB-']]+['لا أعرف'],2).replace('class="pbar"','class="wrap"'),back='mine',foot=acts(btn('احفظ','mine')))),
  ('saved','حُفظت',scr('معلوماتي الصحية',HP('hw3'),lst(row('الحساسية','بنسلين، فول سوداني، أسبرين','allergy','warning'),row('أمراض مزمنة','ربو','chronic','heart-organ')),back='A11bSettings',snack=snack('حُفظت، وأُرسلت إلى مجمع النجار الطبي'))),
  ('offline','حفظ بلا اتصال',scr('معلوماتي الصحية',HP('hw4'),lst(row('الحساسية','بنسلين، فول سوداني، أسبرين','allergy','warning'),row('أمراض مزمنة','ربو','chronic','heart-organ')),P('التعديل محفوظ على هاتفك ويُرسل حين يعود الاتصال.','mut'),back='A11bSettings',top=OFF)),
 ]),
 ('المشاركة مع كل عيادة',[
  ('sharing','المشاركة',scr('من يراها',P('المعلومات الصحية التي كتبتها عن ريم.','mut'),lst('<div class="li">'+sw('مجمع النجار الطبي',True)+'</div>','<div class="li">'+sw('مركز النور',False)+'</div>'),P('عند العيادة تظهر «ذكره المريض» حتى يؤكدها طبيب.','cap'),back='mine')),
  ('stopShare','إيقاف المشاركة',scr('من يراها',crd(P('مجمع النجار الطبي')),back='mine',sheet=h2('توقف المشاركة مع مجمع النجار الطبي؟')+P('لا تصلها تعديلاتك بعد الآن. ما وصلها من قبل يبقى في ملف ريم عندها.')+P(g(14))+acts(btn('أوقف المشاركة','sharing'),btn('تراجع','sharing','ghost')))),
 ]),
 ('من فتح ملفي',[
  ('opens','السجل',scr('من فتح ملفي في العيادة',HP('ow'),stk(h2('كانون الأول 2026'),lst(li('طبيب','مجمع النجار الطبي','الأربعاء 23/12',icb('stethoscope')),li('استقبال','مجمع النجار الطبي','الأربعاء 23/12',icb('user')),li('مساعد طبيب','مجمع النجار الطبي','الأربعاء 16/12',icb('user')))),stk(h2('تشرين الثاني 2026'),lst(li('دعم شفاء الفني','مجمع النجار الطبي','الأحد 22/11 · قراءة فقط بطلب من العيادة',icb('gear')))),P(f'آخر 12 شهرًا. نذكر الدور لا الاسم. اسأل العيادة إن استغربت فتحًا. {g(15)}','cap'),back='A11bFile')),
  ('opensEmpty','لا فتح بعد',scr('من فتح ملفي في العيادة',HP('ow2'),empty('eye','لم يفتح أحد هذا الملف بعد','يظهر هنا كل من فتحه في عياداتك.'),back='A11bFile')),
 ]),
]
board('A11bHealth','معلوماتي الصحية ومن فتح ملفي',hh,'mine','ما يكتبه المريض عن صحته وأين يصل، وسجل من فتح ملفه.',pk=pk,companion=comp('mine','Small','Big'))

# ---------------- 12 Inbox ----------------
pk=Pk()
def msg(t,x,w,icon,un=False,to='',c=''): return li(t,x,w,icb(icon,c),'<span class="newDot" role="img" aria-label="غير مقروءة"></span>' if un else '',to or 'A11bAppointments','top')
IN=[msg('اقترب دور ريم','بقي أمامها 3 مرضى · رقم 31 · مجمع النجار الطبي','اليوم '+L('11:14'),'bell-ring',True,'A11bLive'),msg('رقم ريم في الدور 31','الوقت المتوقع '+L('11:50')+' · مجمع النجار الطبي','اليوم '+L('09:05'),'clock',True,'A11bLive')]
IN2=[msg('ثُبّت موعد سلمى','الخميس 24/12 · '+L('10:15')+' · مجمع النجار الطبي','أمس '+L('18:00')+' · وصل أيضًا على واتساب','calendar'),msg('نُقل موعد أحمد','الأحد 27/12 · '+L('17:30')+' · مجمع النجار الطبي','أمس '+L('12:10'),'calendar'),msg('ورقة جديدة من العيادة','ريم · مجمع النجار الطبي','الأربعاء 16/12 '+L('12:20'),'file-text',to='A11bFile'),msg('دخل هاتف جديد إلى حسابك','إن لم تكن أنت، أنهِ دخوله.','الأحد 20/12 '+L('20:14'),'device',to='A11bSettings')]
ii=[('الصندوق',[
  ('list','رسائل',scr('الإشعارات',stk(h2('اليوم'),lst(*IN)),stk(h2('أقدم'),lst(*IN2)),P('نحفظ كل ما أُرسل إليك 12 شهرًا، أيًا كانت الطريقة.','cap'),back='A11bHome',end=sm('اقرأ الكل','read','ghost'))),
  ('read','قُرئت كلها',scr('الإشعارات',stk(h2('أقدم'),lst(*IN2)),back='A11bHome')),
  ('empty','فارغ',scr('الإشعارات',empty('bell','لا إشعارات بعد','يصلك هنا التذكير بالمواعيد واقتراب الدور والأوراق الجديدة.'),back='A11bHome')),
  ('offline','بلا اتصال',scr('الإشعارات',lst(*IN2),back='A11bHome',top=OFF)),
  ('off','الإذن مغلق',scr('الإشعارات',note('warning','bell','تصلك هنا فقط','الإشعارات مغلقة في هاتفك، فلن يرن حين يقترب دورك.'),acts(btn('شغّل الإشعارات','A11bSettings')),lst(*IN2),back='A11bHome')),
 ])]
board('A11bInbox','صندوق الإشعارات',ii,'list','يفتح من الجرس. الضغط على سطر يفتح موضوعه.',pk=pk,companion=comp('list','Big'))

# ---------------- 13 Settings ----------------
pk=Pk()
def go(t,i,to,sub='',end=NEXT): return li(t,sub,'',icb(i),end,to)
st_=[
 ('حسابي',[
  ('root','حسابي',scr('حسابي',crd('<div class="doc">'+av('ريم أحمد العلي','lg')+f'<span class="t"><b>ريم أحمد العلي</b><span class="mut num">{L("0930 000 345")}</span></span></div>'),lst(go('عائلتي','users','A11bFamily','3 أفراد'),go('معلوماتي الصحية','smile','A11bHealth')),stk(h2('من يرى بياناتي'),lst(go('من يرى ملفي من عائلتي','eye','A11bFamily','لا أحد'),go('من فتح ملفي في العيادة','list','A11bHealth','آخر 12 شهرًا'))),lst(go('الإشعارات','bell','notif','تعمل'),go('قفل ملفي الطبي','fingerprint','lock','مفعّل'),go('المظهر','sun','look','كالهاتف'),go('أجهزتي','device','devices','هاتفان')),lst(go('رقم هاتفي','phone','phone'),go('الخصوصية','shield','privacy'),go('عن التطبيق','info','about')),lst(go('تسجيل الخروج','sign-out','signout','','')),tab='me',end=BELL())),
  ('look','المظهر',scr('المظهر',pk.opts('lk',[('كالهاتف','يتبع إعداد هاتفك'),('فاتح',''),('داكن','')],0),P('حجم الخط يتبع هاتفك.','cap'),back='root')),
 ]),
 ('الإشعارات',[
  ('notif','تعمل',scr('الإشعارات',note('success','check-circle','الإشعارات تعمل','آخر إشعار وصل أمس '+L('18:00')+'.'),acts(btn('جرّب إشعارًا الآن','tested','secondary'))+f'<span>{m(5)}</span>',lst('<div class="li">'+sw('الدور المباشر على شاشة القفل',True,'يتقدم وحده دون صوت')+'</div>','<div class="li">'+sw('تنبيه «انطلق الآن»',True)+'</div>'),P('التذكير والنداء يصلانك دائمًا ما دام لك موعد.','cap'),lst(go('لا يصلك شيء؟','battery','battery','دليل البطارية حسب نوع هاتفك')),back='root')),
  ('tested','نتيجة التجربة',scr('الإشعارات',note('info','bell','أرسلنا إشعارًا تجريبيًا','هل ظهر على هاتفك؟'),acts(btn('نعم، ظهر','notif'),btn('لم يظهر','battery','secondary')),back='root')),
  ('notifOff','مغلقة في الهاتف',scr('الإشعارات',note('warning','bell','الإشعارات مغلقة','لن يرن هاتفك حين يقترب دورك.'),P('يفتحها إعداد هاتفك: الإشعارات، ثم السماح.'),back='root',foot=acts(btn('افتح إعدادات الهاتف','notif')))),
  ('battery','دليل البطارية',scr('دليل البطارية',P('بعض الهواتف توقف التطبيقات لتوفر البطارية فلا يصل النداء.'),pk.chips('br',['Samsung','Xiaomi','Tecno','Infinix','Huawei','غير ذلك'],1),'<ol class="steps3"><li><span>افتح إعدادات الهاتف، ثم التطبيقات، ثم شفاء.</span></li><li><span>اختر «توفير البطارية»، ثم «بلا قيود».</span></li><li><span>فعّل «التشغيل التلقائي».</span></li></ol>',P('قد تختلف الكلمات قليلًا حسب نسخة الهاتف.','cap'),back='notif',foot=acts(btn('افتح إعدادات التطبيق','notif'),btn('جرّب إشعارًا','tested','ghost')))),
 ]),
 ('الأمان',[
  ('devices','أجهزتي',scr('أجهزتي',lst(li('هذا الهاتف','Samsung A15','يعمل الآن',icb('device')),li('Xiaomi Redmi 12','','آخر استعمال 20/12/2026',icb('device'),sm('أخرجه','endDev','ghost'))),P('الهاتف الذي لا يُستعمل 90 يومًا يخرج وحده.','cap'),back='root')),
  ('endDev','إخراج هاتف',scr('أجهزتي',lst(li('Xiaomi Redmi 12','','آخر استعمال 20/12/2026',icb('device'))),back='root',sheet=h2('تُخرج Xiaomi Redmi 12؟')+P(f'لا يرى حسابك بعد الآن، وتُمحى أوراقك منه حين يتصل بالإنترنت. {g(8)}')+acts(btn('أخرجه','ended','danger'),btn('تراجع','devices','ghost')))),
  ('ended','خرج الهاتف',scr('أجهزتي',lst(li('هذا الهاتف','Samsung A15','يعمل الآن',icb('device'))),back='root',snack=snack('خرج Xiaomi Redmi 12 من حسابك'))),
  ('kicked','أُخرج هذا الهاتف',scr('',stk(icb('device','round mutd'),P('خرج هذا الهاتف من حسابك','h1'),P('أُنهي من هاتف آخر، ومُحيت أوراقك من هنا.','mut'),c='l'),nobar=True,mid=True,foot=acts(btn('ادخل مجددًا','A11bStart')))),
  ('lock','قفل ملفي',scr('قفل ملفي الطبي','<div class="crd">'+sw('اطلب بصمتي أو قفل هاتفي',True,'قبل فتح ملفك ومعلوماتك الصحية')+'</div>',P('المواعيد والدور يبقيان ظاهرين دون قفل. أوراقك لا تظهر في قائمة التطبيقات المفتوحة.','mut'),back='root')),
  ('lockNone','لا قفل على الهاتف',scr('قفل ملفي الطبي','<div class="crd">'+sw('اطلب بصمتي أو قفل هاتفي',False,'قبل فتح ملفك ومعلوماتك الصحية',True)+'</div>',note('info','info','هاتفك بلا قفل','ضع رمزًا أو بصمة لهاتفك أولًا، ثم فعّله هنا.'),back='root')),
  ('phoneUsed','على الرقم حساب آخر',scr('رقم هاتفي',note('warning','warning','على '+L('0930 000 012')+' حساب آخر','ربما كان الرقم لشخص قبلك. إن صار لك فانقل حسابك إليه.'),fct(('user','لن ترى شيئًا من الحساب الآخر',''),('lock','يُغلق الحساب الآخر عن هذا الرقم','يستعيده صاحبه من العيادة')),back='phone',foot=acts(btn('الرقم صار لي','root'),btn('ابقَ على رقمي','root','ghost')))),
  ('phone','تغيير الرقم',scr('رقم هاتفي',P('رقمك الآن '+L('0930 000 345')+'. ترسل لنا رمزًا من واتساب الرقم الجديد لنتأكد أنه لك.'),inp('الرقم الجديد','',ph='09xx xxx xxx',ltr=True,icon='phone'),note('info','buildings','العيادات تبقي رقمك القديم','أخبر الاستقبال ليغيّره في ملفك.'),back='root',foot=acts(btn('أعطني الرمز','A11bStart')))),
 ]),
 ('الخصوصية وحول',[
  ('privacy','الخصوصية',scr('الخصوصية',lst(go('نص الخصوصية','file-text','A11bStart','وافقت على نسخة 1/12/2026'),go('عيادات ترى معلوماتي الصحية','buildings','A11bHealth','عيادة واحدة')),lst(go('احذف حسابي','trash','delete')),back='root')),
  ('about','عن التطبيق',scr('عن التطبيق',stk('<div class="logo">شفاء</div>',P('نسخة '+L('1.0.0'),'mut')),lst(go('رخص البرامج','file-text','licences'),go('اتصل بنا','phone','')),back='root')),
  ('licences','الرخص',scr('رخص البرامج',lst(li('Solar Icons','480 Design · CC BY 4.0'),li('IBM Plex Sans Arabic','IBM · SIL OFL 1.1'),li('Flutter','Google · BSD 3-Clause')),P('القائمة الكاملة تُولَّد من مكونات التطبيق.','cap'),back='about')),
 ]),
 ('الخروج والحذف',[
  ('signout','تسجيل الخروج',scr('حسابي',crd(P('ريم أحمد العلي')),tab='me',sheet=h2('تخرج من حسابك؟')+P('تُمحى المواعيد والأوراق المحفوظة على هذا الهاتف، وتعود حين تدخل. لا تصلك الإشعارات حتى ذلك الحين.')+acts(btn('اخرج','A11bStart','danger'),btn('ابقَ','root','ghost')))),
  ('delete','حذف الحساب',scr('حذف حسابي',P('يُحذف بعد 14 يومًا، وتستعيده قبلها إن دخلت.'),fct(('trash','يُمحى حسابك وعائلتك ومعلوماتك الصحية وإشعاراتك',''),('buildings','يبقى ملفك عند عياداتك','هو ملكها بحكم القانون، ولا نستطيع حذفه')),back='privacy',foot=acts(btn('متابعة','deleteAppts','danger'),btn('تراجع','privacy','ghost')))),
  ('deleteAppts','والمواعيد القادمة؟',scr('حذف حسابي',P('لكم 4 مواعيد قادمة. ماذا نفعل بها؟','b'),pk.opts('da',[('أبقِها','تذهبون إليها كالمعتاد، دون إشعارات'),('ألغِ ما يمكن إلغاؤه','ما فاتت مهلته يبقى، وتتصل بعيادته')],0),P(g(16)),back='delete',foot=acts(btn('أكّد برمز واتساب واحذف','deleted','danger')))),
  ('deleted','بدأ الحذف',scr('',stk(icb('trash','round mutd'),P('يُحذف حسابك يوم 6/1/2027','h1'),P('خرجت من كل هواتفك. إن غيّرت رأيك فادخل برقمك قبل ذلك اليوم.','mut'),c='l'),nobar=True,mid=True,foot=acts(btn('حسنًا','A11bStart')))),
 ]),
]
board('A11bSettings','حسابي',st_,'root','الأجهزة والإشعارات والقفل والخصوصية وحذف الحساب.',pk=pk,companion=comp('root'))

# ---------------- 14 System ----------------
pk=Pk()
sy=[('الحالات',[
  ('update','تحديث لازم',scr('',stk(icb('download','round'),P('حدّث التطبيق','h1'),P('هذه النسخة قديمة ولم تعد تتصل بالعيادات.','mut'),c='l'),nobar=True,mid=True,foot=acts(btn('حدّث الآن','update'),btn('افتح مواعيدي المحفوظة','saved','ghost')))),
  ('saved','المواعيد المحفوظة',scr('مواعيدي المحفوظة',NEXTA,P(f'كما كانت يوم 20/12/2026. للتغيير حدّث التطبيق أو اتصل بالعيادة. {g(22)}','mut'),back='update')),
  ('maintenance','توقف مؤقت',scr('',stk(icb('gear','round mutd'),P('نعود بعد قليل','h1'),P('نعمل على صيانة حتى '+L('03:30')+'. مواعيدك في العيادة كما هي.','mut'),c='l'),nobar=True,mid=True,foot=acts(btn('أعد المحاولة','maintenance'),btn('افتح المحفوظ على هاتفي','saved','ghost')))),
  ('error','خطأ غير متوقع',scr('',stk(icb('warning','round warn'),P('حدث خطأ','h1'),P('جرّب مرة أخرى. إن تكرر، أعطِ هذا الرقم للدعم: '+L('7F3A-21'),'mut'),c='l'),nobar=True,mid=True,foot=acts(btn('أعد المحاولة','error'),btn('إلى الرئيسية','A11bHome','ghost')))),
  ('expired','انتهى الدخول',scr('',stk(icb('lock','round mutd'),P('ادخل من جديد','h1'),P('لم تفتح التطبيق منذ 90 يومًا، فأخرجناك حمايةً لأوراقك.','mut'),c='l'),nobar=True,mid=True,foot=acts(btn('ادخل برقم هاتفك','A11bStart')))),
  ('old','أندرويد قديم',scr('',stk(icb('device','round mutd'),P('هاتفك لا يشغّل هذه النسخة','h1'),P('تستطيع الحجز ومتابعة موعدك من موقع العيادة.','mut'),c='l'),nobar=True,mid=True,foot=acts(btn('افتح الموقع','old')))),
 ])]
board('A11bSystem','التحديث والأعطال',sy,'update','شاشات تظهر نادرًا، وكل واحدة تقول ما العمل.',pk=pk,companion=comp('update','Big'))
