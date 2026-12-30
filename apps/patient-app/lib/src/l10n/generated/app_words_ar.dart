// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_words.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppWordsAr extends AppWords {
  AppWordsAr([String locale = 'ar']) : super(locale);

  @override
  String get patientAppAboutTitle => 'عن التطبيق';

  @override
  String patientAppAboutVersion({required String version}) {
    return 'نسخة $version';
  }

  @override
  String get patientAppAdd => 'أضف';

  @override
  String get patientAppAddNoChart =>
      'تستطيع الحجز له حالًا، حتى بلا ملف في أي عيادة.';

  @override
  String get patientAppAddTitle => 'فرد جديد';

  @override
  String get patientAppAddToCalendar => 'أضف إلى تقويم الهاتف';

  @override
  String get patientAppAfternoon => 'بعد الظهر';

  @override
  String patientAppAge({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count سنة',
      many: '$count سنة',
      few: '$count سنوات',
      two: 'سنتان',
      one: 'سنة واحدة',
      zero: 'أقل من سنة',
    );
    return '$_temp0';
  }

  @override
  String get patientAppAllTimes => 'كل الأوقات';

  @override
  String get patientAppAllow => 'شغّل الإشعارات';

  @override
  String patientAppAllowText({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مريض',
      many: '$count مريضًا',
      few: '$count مرضى',
      two: 'مريضان',
      one: 'مريض واحد',
      zero: '$count مريض',
    );
    return 'يصلك تذكير قبل الموعد، وتنبيه حين يبقى أمامك $_temp0، ونداء إلى غرفة الطبيب. لا رسائل دعائية.';
  }

  @override
  String get patientAppAllowTitle => 'ننبّهك حين يقترب الدور؟';

  @override
  String get patientAppAppointmentAskConfirm => 'أكّد حضورك';

  @override
  String get patientAppAppointmentCancelled => 'ملغى';

  @override
  String get patientAppAppointmentConfirmed => 'أكّدت الحضور';

  @override
  String get patientAppAppointmentGoneText =>
      'ربما أُزيل ربط العيادة أو صاحب الموعد من عائلتك.';

  @override
  String get patientAppAppointmentGoneTitle => 'لم نجد هذا الموعد';

  @override
  String get patientAppAppointmentTitle => 'الموعد';

  @override
  String get patientAppAppointmentWaiting => 'بانتظار موافقة العيادة';

  @override
  String patientAppAppointmentWhen({
    required String date,
    required String day,
    required String time,
    required String weekday,
  }) {
    String _temp0 = intl.Intl.selectLogic(day, {
      'today': 'اليوم ',
      'tomorrow': 'غدًا ',
      'other': '',
    });
    String _temp1 = intl.Intl.selectLogic(weekday, {
      'mon': 'الاثنين',
      'tue': 'الثلاثاء',
      'wed': 'الأربعاء',
      'thu': 'الخميس',
      'fri': 'الجمعة',
      'sat': 'السبت',
      'other': 'الأحد',
    });
    return '$_temp0$_temp1 $date · $time';
  }

  @override
  String get patientAppAppointmentsEmptyText =>
      'تظهر هنا مواعيد عائلتك، حتى التي حجزها الاستقبال.';

  @override
  String get patientAppApprovalFirstText =>
      'اسأل الاستقبال، فهو يوافق عليه ويسجّل وصولك.';

  @override
  String get patientAppApprovalFirstTitle => 'لم توافق العيادة على الموعد بعد';

  @override
  String patientAppApprovalText({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'الوقت محجوز لك حتى ذلك الحين.',
      'f': 'الوقت محجوز لـ$name حتى ذلك الحين.',
      'other': 'الوقت محجوز لـ$name حتى ذلك الحين.',
    });
    return '$_temp0';
  }

  @override
  String patientAppApprovalTitle({required String when}) {
    return 'تردّ العيادة قبل $when';
  }

  @override
  String patientAppAround({required String time}) {
    return 'نحو $time';
  }

  @override
  String get patientAppArrived => 'وصلتُ إلى العيادة';

  @override
  String get patientAppArrivedAt => 'سُجّل وصولك';

  @override
  String get patientAppArrivedText =>
      'اجلس في قاعة الانتظار. يصلك النداء هنا وعلى الشاشة.';

  @override
  String patientAppAsOfDay({required String day, required String time}) {
    return 'كما كان يوم $day الساعة $time';
  }

  @override
  String patientAppAsOfTime({required String time}) {
    return 'كما كان الساعة $time';
  }

  @override
  String patientAppAskConsent({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'اطلب موافقتها',
      'other': 'اطلب موافقته',
    });
    return '$_temp0';
  }

  @override
  String get patientAppBack => 'رجوع';

  @override
  String get patientAppBackToFamily => 'عُد إلى العائلة';

  @override
  String get patientAppBatteryActivity =>
      'اختر «استخدام البطارية»، ثم «السماح بالنشاط في الخلفية».';

  @override
  String get patientAppBatteryApp =>
      'افتح إعدادات الهاتف، ثم التطبيقات، ثم شفاء.';

  @override
  String get patientAppBatteryAutostart => 'فعّل «التشغيل التلقائي».';

  @override
  String get patientAppBatteryBrand => 'نوع الهاتف';

  @override
  String get patientAppBatteryFree => 'اختر «البطارية»، ثم «غير مقيّد».';

  @override
  String get patientAppBatteryIntro =>
      'بعض الهواتف توقف التطبيقات لتوفر البطارية فلا يصل النداء.';

  @override
  String get patientAppBatteryKeep =>
      'في قائمة التطبيقات المفتوحة اضغط مطولًا على شفاء واقفله.';

  @override
  String get patientAppBatteryLab =>
      'افتح إعدادات الهاتف، ثم «البطارية»، وأطفئ توفير الطاقة لتطبيق شفاء.';

  @override
  String get patientAppBatteryLaunch =>
      'افتح إعدادات الهاتف، ثم «البطارية»، ثم «تشغيل التطبيقات».';

  @override
  String get patientAppBatteryLaunchManual =>
      'أطفئ «الإدارة التلقائية» لشفاء، وفعّل الخيارات الثلاثة.';

  @override
  String get patientAppBatteryManager =>
      'افتح تطبيق إدارة الهاتف، ثم «إدارة التشغيل التلقائي»، واسمح لشفاء.';

  @override
  String get patientAppBatteryMayDiffer =>
      'قد تختلف الكلمات قليلًا حسب نسخة الهاتف.';

  @override
  String get patientAppBatteryNeverSleep =>
      'افتح إعدادات الهاتف، ثم «العناية بالبطارية والجهاز»، ثم «البطارية».';

  @override
  String get patientAppBatteryNeverSleepAdd =>
      'أضف شفاء إلى «التطبيقات التي لا تدخل وضع السكون أبدًا».';

  @override
  String get patientAppBatteryNoGoogle =>
      'هواتف Huawei التي بلا خدمات Google لا تصلها إشعاراتنا. يصلك التذكير على واتساب.';

  @override
  String get patientAppBatteryOpen => 'افتح إعدادات التطبيق';

  @override
  String get patientAppBatteryOther => 'غير ذلك';

  @override
  String get patientAppBatterySaverFree =>
      'اختر «توفير البطارية»، ثم «بلا قيود».';

  @override
  String get patientAppBatteryStopsTitle => 'هاتفك يوقف التطبيق';

  @override
  String get patientAppBatteryTitle => 'دليل البطارية';

  @override
  String get patientAppBirthDate => 'تاريخ الميلاد';

  @override
  String get patientAppBirthDateExample => 'يوم/شهر/سنة';

  @override
  String get patientAppBirthDateMissing => 'اكتب تاريخ الميلاد';

  @override
  String get patientAppBirthDateWrong =>
      'هذا التاريخ غير موجود. اكتبه يوم/شهر/سنة';

  @override
  String get patientAppBirthIntro =>
      'على هذا الرقم حساب من هاتف آخر. لنتأكد أنك صاحبه، اكتب سنة ميلادك.';

  @override
  String get patientAppBirthIntroFamily =>
      'على هذا الرقم حساب من هاتف آخر. لنتأكد أنه لك، اكتب سنة ميلاد أي شخص حجزت له منه.';

  @override
  String get patientAppBirthNewNumber => 'هذا الرقم جديد لي';

  @override
  String get patientAppBirthTitle => 'خطوة حماية';

  @override
  String patientAppBirthWrong({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'بقيت لك $count محاولة',
      many: 'بقيت لك $count محاولة',
      few: 'بقيت لك $count محاولات',
      two: 'بقيت لك محاولتان',
      one: 'بقيت لك محاولة واحدة',
      zero: 'لم تبقَ لك محاولات',
    );
    return 'غير مطابقة. $_temp0';
  }

  @override
  String get patientAppBirthYear => 'سنة الميلاد';

  @override
  String patientAppBirthYearExample({required String year}) {
    return 'مثال: $year';
  }

  @override
  String get patientAppBook => 'احجز موعدًا';

  @override
  String get patientAppBookBusy =>
      'طلبات كثيرة على هذا اليوم الآن. جرّب بعد قليل أو اختر يومًا آخر.';

  @override
  String get patientAppBookByPhoneText =>
      'تطلب هذه العيادة أن تحجز معها مباشرة.';

  @override
  String get patientAppBookByPhoneTitle => 'احجز بالهاتف';

  @override
  String get patientAppBookConfirm => 'ثبّت الموعد';

  @override
  String get patientAppBookFailedText =>
      'المشكلة عندنا. الوقت ما زال محجوزًا لك، ولن يُحجز مرتين إن أعدت المحاولة.';

  @override
  String get patientAppBookFailedTitle => 'لم يُثبَّت الموعد';

  @override
  String patientAppBookFor({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'احجز موعدًا',
      'f': 'احجز لها',
      'other': 'احجز له',
    });
    return '$_temp0';
  }

  @override
  String get patientAppBookLost => 'ابدأ الحجز من جديد';

  @override
  String get patientAppBookLostText =>
      'مضى وقت على هذا الحجز فتحرّر. اختر الطبيب والوقت من جديد.';

  @override
  String get patientAppBookNeedsConnection => 'الحجز يحتاج اتصالًا';

  @override
  String get patientAppBookNumberAgain => 'احجز رقمًا جديدًا';

  @override
  String get patientAppBookNumberConfirm => 'ثبّت الرقم';

  @override
  String get patientAppBookNumberTitle => 'حجز رقم';

  @override
  String get patientAppBookOffText =>
      'أوقفت العيادة الحجز من التطبيق الآن. اتصل بها لتحجز.';

  @override
  String get patientAppBookOffline => 'لا اتصال. الحجز يحتاج إنترنت.';

  @override
  String get patientAppBookOfflineText => 'لم يُرسل الحجز بعد. ما كتبته محفوظ.';

  @override
  String get patientAppBookOther => 'احجز موعدًا آخر';

  @override
  String get patientAppBookOtherDay => 'احجز يومًا آخر';

  @override
  String patientAppBookPendingText({
    required String name,
    required String when,
    required String who,
  }) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'تردّ العيادة قبل $when. الوقت محجوز لك حتى ذلك الحين.',
      'other': 'تردّ العيادة قبل $when. الوقت محجوز لـ$name حتى ذلك الحين.',
    });
    return '$_temp0';
  }

  @override
  String get patientAppBookPendingTitle => 'أرسلنا الطلب إلى العيادة';

  @override
  String get patientAppBookSame => 'احجز مرة ثانية';

  @override
  String get patientAppBookSending => 'نثبّت الموعد. لا تغلق الصفحة.';

  @override
  String get patientAppBookSignIn =>
      'ادخل برقم هاتفك لنثبّت الموعد. نحفظ اختيارك حتى تعود.';

  @override
  String patientAppBookStep({required String of, required String step}) {
    return 'الخطوة $step من $of';
  }

  @override
  String get patientAppBookTimeAgain => 'احجز الوقت مجددًا';

  @override
  String get patientAppBookTitle => 'حجز موعد';

  @override
  String get patientAppBookTypeAsk => 'ما نوع الموعد؟';

  @override
  String get patientAppBookUnknownText =>
      'لا نعرف إن ثُبّت الموعد. أعد المحاولة: لن يُحجز مرتين.';

  @override
  String get patientAppBookUnknownTitle => 'لم يصل الرد';

  @override
  String patientAppBookedAt({required String doctor, required String place}) {
    return '$doctor · $place';
  }

  @override
  String patientAppBookedNumber({
    required String name,
    required String number,
    required String who,
  }) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'رقمك $number',
      'other': 'رقم $name: $number',
    });
    return '$_temp0';
  }

  @override
  String get patientAppBookedNumberLook =>
      'افتح التطبيق لتتابع دورك من بيتك، فالإشعارات لا تصل إلى هذا الهاتف.';

  @override
  String get patientAppBookedNumberText =>
      'ابقَ في بيتك، وننبّهك حين يقترب دورك.';

  @override
  String patientAppBookedTitle({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'ثُبّت موعدك',
      'other': 'ثُبّت موعد $name',
    });
    return '$_temp0';
  }

  @override
  String patientAppBorn({required String date}) {
    return 'تولد $date';
  }

  @override
  String patientAppBring({required String what}) {
    return 'أحضر معك: $what';
  }

  @override
  String get patientAppByClinicText => 'اختر وقتًا آخر أو اتصل بها.';

  @override
  String get patientAppByClinicTitle => 'اعتذرت العيادة عن هذا الموعد';

  @override
  String patientAppCalendarEvent({required String doctor}) {
    return 'موعد $doctor';
  }

  @override
  String get patientAppCall => 'اتصل';

  @override
  String get patientAppCallClinic => 'اتصل بالعيادة';

  @override
  String get patientAppCameraAllow => 'اسمح بالكاميرا';

  @override
  String get patientAppCameraNoneTitle => 'لا تعمل الكاميرا الآن';

  @override
  String get patientAppCameraText =>
      'لا نحفظ أي صورة. أو اكتب الرمز الظاهر تحته على الشاشة.';

  @override
  String get patientAppCameraTitle => 'نحتاج الكاميرا لمسح الرمز';

  @override
  String get patientAppCancel => 'ألغِ الموعد';

  @override
  String patientAppCancelAsk({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'تلغي موعدك؟',
      'f': 'تلغي موعد $name؟',
      'other': 'تلغي موعد $name؟',
    });
    return '$_temp0';
  }

  @override
  String patientAppCancelAskText({
    required String doctor,
    required String when,
  }) {
    return '$when مع $doctor. يذهب الوقت لمريض آخر.';
  }

  @override
  String get patientAppCancelNumber => 'ألغِ الرقم';

  @override
  String patientAppCancelNumberAsk({
    required String name,
    required String who,
  }) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'تلغي رقمك في الدور؟',
      'f': 'تلغي رقم $name في الدور؟',
      'other': 'تلغي رقم $name في الدور؟',
    });
    return '$_temp0';
  }

  @override
  String get patientAppCancelNumberRefused => 'لم يُلغَ الرقم';

  @override
  String get patientAppCancelNumberRefusedCalled =>
      'نودي على الرقم قبل أن يصل الإلغاء. إن لم تستطع الحضور فاتصل بالعيادة.';

  @override
  String patientAppCancelNumberText({
    required String doctor,
    required String number,
  }) {
    return 'رقم $number عند $doctor اليوم. إن حجزت بعدها تأخذ رقمًا جديدًا في آخر الدور.';
  }

  @override
  String get patientAppCancelQueuedText =>
      'نرسله حين يعود الاتصال، ونخبرك إن لم يُقبل.';

  @override
  String get patientAppCancelQueuedTitle => 'لم يصل الإلغاء إلى العيادة بعد';

  @override
  String patientAppCancelQueuedUntil({required String when}) {
    return 'نرسله حين يعود الاتصال. إن عاد بعد $when لا يُقبل، ونخبرك.';
  }

  @override
  String get patientAppCancelRefusedLate =>
      'وصل الإلغاء بعد انتهاء المهلة. الموعد قائم.';

  @override
  String get patientAppCancelRefusedStale =>
      'تغيّر الموعد قبل أن يصل الإلغاء. راجعه ثم قرّر.';

  @override
  String get patientAppCancelRefusedTitle => 'لم يُلغَ الموعد';

  @override
  String get patientAppCancelTakeBack => 'تراجع عن الإلغاء';

  @override
  String patientAppCancelUntil({required String when}) {
    return 'تلغي حتى $when';
  }

  @override
  String get patientAppCancelUntilCalled => 'تلغي حتى يُنادى رقمك';

  @override
  String get patientAppCancelWaits => 'إلغاء بانتظار الاتصال';

  @override
  String patientAppCancelledAt({required String when}) {
    return 'أُلغي $when.';
  }

  @override
  String get patientAppChangeTime => 'غيّر الوقت';

  @override
  String patientAppChangeUntil({required String when}) {
    return 'تلغي أو تنقل حتى $when';
  }

  @override
  String get patientAppChartGone => 'لم يعد هذا الملف معروضًا على رقمك.';

  @override
  String get patientAppChartLinked => 'مرتبط';

  @override
  String patientAppChartsIntro({required String phone}) {
    return 'مسجّلة برقم $phone. لا يرتبط شيء قبل أن تختار.';
  }

  @override
  String get patientAppChartsNone => 'لا ملف على هذا الرقم';

  @override
  String get patientAppChartsNoneHere =>
      'لا ملف على رقمك في العيادة التي سجّلته';

  @override
  String get patientAppChartsNoneHereText =>
      'نبحث فيها وحدها، لأننا لم نتأكد بعد أن الرقم معك. أثبته لنبحث في كل العيادات.';

  @override
  String get patientAppChartsNoneText =>
      'ربما سجّلت العيادة رقمًا آخر لك. يصححه الاستقبال، وتستطيع الحجز الآن دون ملف.';

  @override
  String get patientAppChartsOther =>
      'ملفك برقم آخر؟ اطلب من الاستقبال تصحيح رقمك في العيادة.';

  @override
  String get patientAppChartsTitle => 'ملفات على رقمك';

  @override
  String get patientAppCheckInAim =>
      'وجّه الهاتف إلى الرمز على شاشة قاعة الانتظار.';

  @override
  String get patientAppCheckInCannot => 'لا أستطيع المسح';

  @override
  String get patientAppCheckInCode => 'رمز الوصول';

  @override
  String patientAppCheckInCodeShort({required String count}) {
    return 'الرمز $count أحرف وأرقام';
  }

  @override
  String get patientAppCheckInDo => 'سجّل الوصول';

  @override
  String get patientAppCheckInDone => 'سُجّل الوصول';

  @override
  String get patientAppCheckInOffText =>
      'أوقفت العيادة تسجيل الوصول من التطبيق.';

  @override
  String get patientAppCheckInOffTitle => 'سجّل وصولك عند الاستقبال';

  @override
  String get patientAppCheckInReception => 'يلزم أن يراك الاستقبال هذه المرة.';

  @override
  String get patientAppCheckInScanner => 'كاميرا مسح الرمز';

  @override
  String get patientAppCheckInTitle => 'سجّل وصولك';

  @override
  String get patientAppCheckInTypeText =>
      'اكتب الرمز المكتوب على شاشة قاعة الانتظار.';

  @override
  String patientAppCheckInWho({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count موعد',
      many: '$count موعدًا',
      few: '$count مواعيد',
      two: 'موعدان',
      one: 'موعد واحد',
      zero: 'مواعيد',
    );
    return 'لعائلتك $_temp0 اليوم في هذه العيادة. من وصل؟';
  }

  @override
  String get patientAppClaimElsewhere =>
      'خارج العيادة؟ اقصد أي عيادة تعمل مع شفاء ومعك هاتفك.';

  @override
  String patientAppClaimMinutes({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count دقيقة',
      many: '$count دقيقة',
      few: '$count دقائق',
      two: 'دقيقتين',
      one: 'دقيقة واحدة',
      zero: '$count دقيقة',
    );
    return 'يصلح $_temp0 ومرة واحدة.';
  }

  @override
  String get patientAppClaimQr => 'رمز الدخول من الاستقبال';

  @override
  String get patientAppClaimScan =>
      'يمسحه موظف الاستقبال فتدخل حالًا. وإن كان على رقمك حساب من قبل فقد يُفتح بعد يوم.';

  @override
  String get patientAppClaimTitle => 'أرِ هذا الرمز للاستقبال';

  @override
  String patientAppClaimTyped({required String code}) {
    return 'أو يكتبه: $code';
  }

  @override
  String patientAppClaimedText({required String phone}) {
    return 'ثبّت الاستقبال رقمك $phone.';
  }

  @override
  String get patientAppClaimedTitle => 'تم. أهلًا بك';

  @override
  String get patientAppClinicBranches => 'الفروع';

  @override
  String get patientAppClinicClosedNow => 'مغلق الآن';

  @override
  String get patientAppClinicDoctors => 'الأطباء';

  @override
  String get patientAppClinicGoneText =>
      'تأكد من الرابط، أو امسح رمز العيادة مرة أخرى.';

  @override
  String get patientAppClinicGoneTitle => 'لا عيادة بهذا العنوان';

  @override
  String get patientAppClinicNoDoctors =>
      'لا أطباء معروضين الآن. اتصل بالعيادة لتسأل عن المواعيد.';

  @override
  String patientAppClinicOpenUntil({required String time}) {
    return 'مفتوح حتى $time';
  }

  @override
  String get patientAppClinicReason => 'سبب العيادة';

  @override
  String get patientAppClinicStoppedText =>
      'المواعيد المحجوزة باقية. للحجز أو السؤال اتصل بالعيادة.';

  @override
  String get patientAppClinicStoppedTitle => 'صفحة العيادة متوقفة الآن';

  @override
  String get patientAppClinicTitle => 'العيادة';

  @override
  String patientAppClinics({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count عيادة',
      many: '$count عيادة',
      few: '$count عيادات',
      two: 'عيادتين',
      one: 'عيادة واحدة',
      zero: '$count عيادات',
    );
    return '$_temp0';
  }

  @override
  String patientAppClinicsCount({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count عيادة',
      many: '$count عيادة',
      few: '$count عيادات',
      two: 'عيادتان',
      one: 'عيادة واحدة',
      zero: 'لا عيادات',
    );
    return '$_temp0';
  }

  @override
  String get patientAppClose => 'إغلاق';

  @override
  String patientAppCodeByHand({required String phone}) {
    return 'أو أرسل بنفسك إلى $phone:';
  }

  @override
  String get patientAppCodeChangePhone => 'غيّر الرقم';

  @override
  String get patientAppCodeDownAlone => 'المشكلة عندنا. جرّب بعد قليل.';

  @override
  String get patientAppCodeDownText =>
      'المشكلة عندنا. جرّب بعد قليل، أو ادخل من استقبال العيادة.';

  @override
  String get patientAppCodeDownTitle => 'التحقق بواتساب متوقف الآن';

  @override
  String patientAppCodeExpiredText({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count دقيقة',
      many: '$count دقيقة',
      few: '$count دقائق',
      two: 'دقيقتين',
      one: 'دقيقة واحدة',
      zero: '$count دقيقة',
    );
    return 'يصلح الرمز $_temp0.';
  }

  @override
  String get patientAppCodeExpiredTitle => 'انتهت مدة الرمز';

  @override
  String get patientAppCodeHiddenAlone =>
      'رقمك مخفي في واتساب، فلم نستطع أن نتأكد منه. إن أظهرته هناك فاطلب رمزًا جديدًا.';

  @override
  String get patientAppCodeHiddenText =>
      'واتساب يخفي رقمك خلف اسم مستخدم. يثبته لك موظف الاستقبال في أي عيادة تعمل مع شفاء.';

  @override
  String get patientAppCodeHiddenTitle => 'لم يصلنا رقمك من واتساب';

  @override
  String get patientAppCodeHow =>
      'اضغط الزر، ثم اضغط إرسال في واتساب دون تغيير النص، وارجع إلى هنا.';

  @override
  String get patientAppCodeInvalidText =>
      'ربما هو لعيادة أخرى أو من يوم سابق. امسح الرمز الظاهر الآن على الشاشة، أو أخبر الاستقبال.';

  @override
  String get patientAppCodeInvalidTitle => 'هذا الرمز لا يصلح';

  @override
  String get patientAppCodeLabel => 'الرمز';

  @override
  String get patientAppCodeLateText =>
      'تأكد أنك ضغطت إرسال في واتساب وأن النص لم يتغير.';

  @override
  String get patientAppCodeLateTitle => 'لم تصلنا رسالتك بعد';

  @override
  String get patientAppCodeNew => 'رمز جديد';

  @override
  String get patientAppCodeOpenAgain => 'افتح واتساب من جديد';

  @override
  String get patientAppCodeOpenWhatsApp => 'افتح واتساب وأرسل';

  @override
  String patientAppCodeOtherOwnText({required String phone}) {
    return 'أرسلها من واتساب الرقم $phone.';
  }

  @override
  String patientAppCodeOtherText({required String phone}) {
    return 'أرسلها من واتساب الرقم $phone، أو غيّر الرقم هنا.';
  }

  @override
  String get patientAppCodeOtherTitle => 'وصلت الرسالة من رقم آخر';

  @override
  String get patientAppCodeSendAgain => 'أرسل من جديد';

  @override
  String get patientAppCodeStopAlone => 'طُلبت رموز كثيرة من هذا الهاتف.';

  @override
  String get patientAppCodeStopLater => 'جرّب بعد قليل';

  @override
  String get patientAppCodeStopText =>
      'طُلبت رموز كثيرة من هذا الهاتف. تستطيع الدخول من استقبال العيادة الآن.';

  @override
  String patientAppCodeStopUntil({required String time}) {
    return 'جرّب بعد $time';
  }

  @override
  String get patientAppCodeTitle => 'أثبت رقم هاتفك';

  @override
  String patientAppCodeUntil({required String time}) {
    return 'رمزك، صالح حتى $time';
  }

  @override
  String get patientAppCodeWaiting => 'ننتظر رسالتك. نتابع وحدنا حين تصل.';

  @override
  String get patientAppConfirmAttend => 'أكّد الحضور';

  @override
  String get patientAppConfirmQueuedText => 'نرسله حين يعود الاتصال.';

  @override
  String get patientAppConfirmQueuedTitle => 'لم يصل تأكيدك إلى العيادة بعد';

  @override
  String get patientAppConfirmRefusedStale =>
      'تغيّر الموعد قبل أن يصل التأكيد. راجع وقته ثم أكّد.';

  @override
  String get patientAppConfirmRefusedTitle => 'لم يصل تأكيد الحضور';

  @override
  String get patientAppConfirmWaits => 'التأكيد بانتظار الاتصال';

  @override
  String patientAppConfirmedSay({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'أكّدت حضورك',
      'f': 'أكّدت حضور $name',
      'other': 'أكّدت حضور $name',
    });
    return '$_temp0';
  }

  @override
  String get patientAppConsentAtClinic => 'في العيادة';

  @override
  String patientAppConsentAtClinicText({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'تحضر معك وتقول للاستقبال إنها موافقة',
      'other': 'يحضر معك ويقول للاستقبال إنه موافق',
    });
    return '$_temp0';
  }

  @override
  String patientAppConsentByPhone({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'من هاتفها',
      'other': 'من هاتفه',
    });
    return '$_temp0';
  }

  @override
  String patientAppConsentByPhoneText({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'تعطيك رمزًا من تطبيق شفاء عندها',
      'other': 'يعطيك رمزًا من تطبيق شفاء عنده',
    });
    return '$_temp0';
  }

  @override
  String get patientAppConsentCodeClear => 'امسح الرمز';

  @override
  String patientAppConsentCodeHow({required String name, required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f':
          'تفتح $name التطبيق على هاتفها، ثم حسابي، ثم «من يرى ملفي من عائلتي»، وتعطيك الرمز الظاهر.',
      'other':
          'يفتح $name التطبيق على هاتفه، ثم حسابي، ثم «من يرى ملفي من عائلتي»، ويعطيك الرمز الظاهر.',
    });
    return '$_temp0';
  }

  @override
  String get patientAppConsentCodeOpen => 'افتح الملف';

  @override
  String patientAppConsentCodeTitle({required String name}) {
    return 'رمز من هاتف $name';
  }

  @override
  String get patientAppConsentCodeWrong => 'الرمز غير صحيح أو انتهى';

  @override
  String patientAppConsentCodeWrongText({
    required num count,
    required String name,
  }) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count دقيقة',
      many: '$count دقيقة',
      few: '$count دقائق',
      two: 'دقيقتين',
      one: 'دقيقة واحدة',
      zero: '$count دقيقة',
    );
    return 'يصلح $_temp0. اطلب من $name رمزًا جديدًا.';
  }

  @override
  String patientAppConsentEnds({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'تستطيع إنهاء ذلك في أي وقت.',
      'other': 'يستطيع إنهاء ذلك في أي وقت.',
    });
    return '$_temp0';
  }

  @override
  String patientAppConsentIntro({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'هي صاحبة الملف، والموافقة منها وحدها.',
      'other': 'هو صاحب الملف، والموافقة منه وحده.',
    });
    return '$_temp0';
  }

  @override
  String patientAppConsentOpened({required String name}) {
    return 'انفتح ملف $name';
  }

  @override
  String patientAppConsentOpenedText({
    required String date,
    required String sex,
  }) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'وافقت من هاتفها يوم $date.',
      'other': 'وافق من هاتفه يوم $date.',
    });
    return '$_temp0';
  }

  @override
  String get patientAppConsentOtherWay => 'اختر طريقة أخرى';

  @override
  String patientAppConsentTitle({required String name}) {
    return 'موافقة $name';
  }

  @override
  String patientAppConsentWaitsText({
    required String holder,
    required String sex,
  }) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f':
          'عند زيارتها القادمة تقول لموظف الاستقبال إنها توافق أن يُفتح ملفها في حساب $holder.',
      'other':
          'عند زيارته القادمة يقول لموظف الاستقبال إنه يوافق أن يُفتح ملفه في حساب $holder.',
    });
    return '$_temp0';
  }

  @override
  String patientAppConsentWaitsTitle({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'بانتظار موافقتها في الاستقبال',
      'other': 'بانتظار موافقته في الاستقبال',
    });
    return '$_temp0';
  }

  @override
  String get patientAppContactUs => 'اتصل بنا';

  @override
  String get patientAppContinue => 'متابعة';

  @override
  String get patientAppCountrySyria => 'سوريا';

  @override
  String get patientAppCountryTurkiye => 'تركيا';

  @override
  String get patientAppDayClosed => 'عطلة';

  @override
  String get patientAppDayFull => 'اكتمل';

  @override
  String patientAppDayNumber({required String number}) {
    return 'رقم $number';
  }

  @override
  String get patientAppDayOffText =>
      'اعتذرت العيادة عن مواعيد اليوم. احجز يومًا آخر أو اتصل بها.';

  @override
  String patientAppDayOffTitle({required String doctor}) {
    return 'أُلغي دوام $doctor اليوم';
  }

  @override
  String patientAppDayTimes({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count وقت',
      many: '$count وقتًا',
      few: '$count أوقات',
      two: 'وقتان',
      one: 'وقت واحد',
      zero: '$count وقت',
    );
    return '$_temp0';
  }

  @override
  String patientAppDays({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count يوم',
      many: '$count يومًا',
      few: '$count أيام',
      two: 'يومين',
      one: 'يومًا واحدًا',
      zero: '$count يوم',
    );
    return '$_temp0';
  }

  @override
  String patientAppDeclineReason({required String reason}) {
    String _temp0 = intl.Intl.selectLogic(reason, {
      'doctorAway': 'الطبيب غير موجود.',
      'otherDoctor': 'طبيب آخر أنسب لهذه الحالة.',
      'callUs': 'تطلب العيادة أن تتصل بها.',
      'other': 'اكتمل هذا اليوم.',
    });
    return '$_temp0';
  }

  @override
  String get patientAppDeclinedText =>
      'لم تذكر العيادة سببًا. اختر وقتًا آخر أو اتصل بها.';

  @override
  String get patientAppDeleteCancel => 'ألغِ ما يمكن إلغاؤه';

  @override
  String get patientAppDeleteCancelText => 'ما فاتت مهلته يبقى، وتتصل بعيادته';

  @override
  String get patientAppDeleteConfirm => 'أكّد برمز واتساب واحذف';

  @override
  String get patientAppDeleteGoes =>
      'يُمحى حسابك وعائلتك ومعلوماتك الصحية وإشعاراتك';

  @override
  String patientAppDeleteIntro({required String days}) {
    return 'يُحذف بعد $days، وتستعيده قبلها إن دخلت.';
  }

  @override
  String get patientAppDeleteKeep => 'أبقِها';

  @override
  String get patientAppDeleteKeepText => 'تذهبون إليها كالمعتاد، دون إشعارات';

  @override
  String get patientAppDeleteLast => 'تأكدنا من رقمك';

  @override
  String get patientAppDeleteLastText => 'يبدأ حذف حسابك حين تضغط الزر.';

  @override
  String get patientAppDeleteNow => 'احذف حسابي الآن';

  @override
  String get patientAppDeleteOneClinic =>
      'أكدت عيادة رقمك، فلا نعرض هنا إلا مواعيدها. مواعيدكم في غيرها تبقى محجوزة، وتلغونها بالاتصال بها.';

  @override
  String get patientAppDeleteOpen => 'احذف حسابي';

  @override
  String get patientAppDeleteStays => 'يبقى ملفك عند عياداتك';

  @override
  String get patientAppDeleteStaysText =>
      'هو ملكها بحكم القانون، ولا نستطيع حذفه';

  @override
  String get patientAppDeleteTitle => 'حذف حسابي';

  @override
  String patientAppDeleteUpcoming({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count موعد قادم',
      many: '$count موعدًا قادمًا',
      few: '$count مواعيد قادمة',
      two: 'موعدان قادمان',
      one: 'موعد قادم واحد',
      zero: '$count مواعيد قادمة',
    );
    return 'لكم $_temp0. ماذا نفعل بها؟';
  }

  @override
  String get patientAppDeletedText =>
      'خرجت من كل هواتفك. إن غيّرت رأيك فادخل برقمك قبل ذلك اليوم.';

  @override
  String patientAppDeletedTitle({required String date}) {
    return 'يُحذف حسابك يوم $date';
  }

  @override
  String patientAppDevicesAfter({required String days}) {
    return 'الهاتف الذي لا يُستعمل $days يخرج وحده.';
  }

  @override
  String get patientAppDevicesEnd => 'أخرجه';

  @override
  String patientAppDevicesEndAsk({required String name}) {
    return 'تُخرج $name؟';
  }

  @override
  String get patientAppDevicesEndText =>
      'لا يرى حسابك بعد الآن، وتُمحى أوراقك منه حين يتصل بالإنترنت.';

  @override
  String patientAppDevicesEnded({required String name}) {
    return 'خرج $name من حسابك';
  }

  @override
  String patientAppDevicesLast({required String date}) {
    return 'آخر استعمال $date';
  }

  @override
  String get patientAppDevicesNow => 'يعمل الآن';

  @override
  String get patientAppDevicesThis => 'هذا الهاتف';

  @override
  String get patientAppDevicesUnknown => 'هاتف أو متصفح آخر';

  @override
  String get patientAppDirections => 'الاتجاهات';

  @override
  String get patientAppDoctorAbout => 'عن الطبيب';

  @override
  String get patientAppDoctorBook => 'احجز';

  @override
  String get patientAppDoctorBranches => 'أين تريد الموعد؟';

  @override
  String get patientAppDoctorErrorText => 'المشكلة عندنا. جرّب بعد قليل.';

  @override
  String get patientAppDoctorErrorTitle => 'لم نستطع فتح هذه الصفحة';

  @override
  String get patientAppDoctorFullText =>
      'جرّب طبيبًا آخر في العيادة نفسها، أو اتصل بها.';

  @override
  String patientAppDoctorFullTitle({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'لا وقت متاح خلال $count يوم',
      many: 'لا وقت متاح خلال $count يومًا',
      few: 'لا وقت متاح خلال $count أيام',
      two: 'لا وقت متاح خلال يومين',
      one: 'لا وقت متاح خلال يوم',
      zero: 'لا وقت متاح الآن',
    );
    return '$_temp0';
  }

  @override
  String get patientAppDoctorGoneText =>
      'ربما انتقل أو أوقفت عيادته الحجز من التطبيق.';

  @override
  String get patientAppDoctorGoneTitle => 'لم يعد هذا الطبيب متاحًا للحجز';

  @override
  String get patientAppDoctorNearest => 'أقرب الأوقات';

  @override
  String get patientAppDoctorNearestHint => 'اضغط وقتًا لتحجزه.';

  @override
  String get patientAppDoctorOther => 'ابحث عن طبيب آخر';

  @override
  String get patientAppDoctorQueueHint =>
      'الحجز هنا بالدور. تأخذ رقمك من بيتك.';

  @override
  String get patientAppDoctorSameClinic => 'في العيادة نفسها';

  @override
  String get patientAppDoctorTimes => 'الأوقات';

  @override
  String get patientAppDoctorTitle => 'الطبيب';

  @override
  String get patientAppDone => 'تم';

  @override
  String patientAppEarlyText({required String time}) {
    return 'يبدأ التسجيل من التطبيق $time. إن أردت الانتظار هنا أخبر الاستقبال.';
  }

  @override
  String get patientAppEarlyTextPlain =>
      'لم يبدأ التسجيل من التطبيق بعد. إن أردت الانتظار هنا أخبر الاستقبال.';

  @override
  String get patientAppEarlyTitle => 'وصلت مبكرًا';

  @override
  String get patientAppEditCloses =>
      'إن تغيّر الجنس أو سنة الميلاد قد يُغلق الملف الطبي حتى تتأكد العيادة.';

  @override
  String get patientAppEditTitle => 'عدّل البيانات';

  @override
  String get patientAppEndedSignIn => 'ادخل مجددًا';

  @override
  String get patientAppEndedText => 'أُنهي من هاتف آخر، ومُحيت أوراقك من هنا.';

  @override
  String get patientAppEndedTitle => 'خرج هذا الهاتف من حسابك';

  @override
  String get patientAppErrorOffline => 'لا اتصال بالإنترنت. جرّب حين يعود.';

  @override
  String get patientAppErrorStale =>
      'تغيّر هذا من مكان آخر. راجعه ثم أعد المحاولة.';

  @override
  String patientAppErrorSupport({required String code}) {
    return 'إن تكرر، أعطِ هذا الرقم للدعم: $code';
  }

  @override
  String get patientAppErrorText => 'جرّب مرة أخرى.';

  @override
  String get patientAppErrorTitle => 'حدث خطأ';

  @override
  String get patientAppErrorTooMany => 'محاولات كثيرة. جرّب بعد قليل.';

  @override
  String get patientAppErrorUnproven =>
      'يحتاج هذا أن تثبت أولًا أن رقمك معك: افتح «حسابي» ثم «رقم هاتفي».';

  @override
  String get patientAppEveryone => 'الكل';

  @override
  String patientAppExpiredText({required String days}) {
    return 'لم تفتح التطبيق منذ $days يومًا، فأخرجناك حمايةً لأوراقك.';
  }

  @override
  String get patientAppExpiredTitle => 'ادخل من جديد';

  @override
  String get patientAppFamilyAdd => 'أضف فردًا';

  @override
  String get patientAppFamilyAlone =>
      'أضف أطفالك أو والديك لتحجز لهم وتتابع دورهم.';

  @override
  String patientAppFamilyCount({required String count, required String limit}) {
    return '$count من $limit أفراد معك';
  }

  @override
  String patientAppFamilyFile({required String clinics, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'ملفك',
      'f': 'ملفها',
      'other': 'ملفه',
    });
    return '$_temp0 في $clinics';
  }

  @override
  String patientAppFamilyFileClosed({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'ترى مواعيدها. ملفها الطبي مغلق',
      'other': 'ترى مواعيده. ملفه الطبي مغلق',
    });
    return '$_temp0';
  }

  @override
  String patientAppFamilyFull({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'وصلت إلى $count فرد',
      many: 'وصلت إلى $count فردًا',
      few: 'وصلت إلى $count أفراد',
      two: 'وصلت إلى فردين',
      one: 'وصلت إلى فرد واحد',
      zero: 'اكتمل العدد',
    );
    return '$_temp0';
  }

  @override
  String get patientAppFamilyFullText =>
      'أزل فردًا لتضيف غيره، أو ينشئ البالغ حسابه برقمه.';

  @override
  String get patientAppFamilyIntro => 'تحجز لهم وتتابع دورهم من هاتفك.';

  @override
  String get patientAppFamilyNoFile => 'لا ملف مرتبط بعد';

  @override
  String get patientAppFamilyTitle => 'عائلتي';

  @override
  String patientAppFavouriteAdded({required String name}) {
    return 'أُضيف $name إلى المفضلة';
  }

  @override
  String get patientAppFavouriteGone => 'لم يعد يستقبل الحجز هنا';

  @override
  String get patientAppFavouriteLimit =>
      'امتلأت المفضلة. أزل طبيبًا منها أولًا.';

  @override
  String patientAppFavouriteRemoved({required String name}) {
    return 'أُزيل $name من المفضلة';
  }

  @override
  String get patientAppFavourites => 'المفضلة';

  @override
  String get patientAppFavouritesAll => 'كل المفضلة';

  @override
  String get patientAppFavouritesNone => 'لا أطباء في المفضلة';

  @override
  String get patientAppFavouritesNoneText =>
      'اضغط القلب في صفحة طبيب لتجده هنا.';

  @override
  String get patientAppFeeAsk => 'اسأل الاستقبال عن أجر المعاينة';

  @override
  String get patientAppFeeAtClinic => 'السعر في العيادة';

  @override
  String get patientAppFeeFree => 'مجانية';

  @override
  String get patientAppFeePaidThere => 'تُدفع في العيادة';

  @override
  String get patientAppFemale => 'أنثى';

  @override
  String patientAppFileClosedGrown({
    required String age,
    required String name,
    required String sex,
  }) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f':
          'بلغت $name $age، والموافقة صارت لها. ما زلت ترى مواعيدها وتحجز لها.',
      'other':
          'بلغ $name $age، والموافقة صارت له. ما زلت ترى مواعيده وتحجز له.',
    });
    return '$_temp0';
  }

  @override
  String patientAppFileClosedText({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'ترى مواعيدها وتحجز لها. أوراقها تُفتح حين توافق هي.',
      'other': 'ترى مواعيده وتحجز له. أوراقه تُفتح حين يوافق هو.',
    });
    return '$_temp0';
  }

  @override
  String patientAppFileClosedTitle({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'ملفها الطبي مغلق',
      'other': 'ملفه الطبي مغلق',
    });
    return '$_temp0';
  }

  @override
  String get patientAppFindChart => 'اعثر على ملف في عيادة';

  @override
  String patientAppFindFile({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'اعثر على ملفي',
      'f': 'اعثر على ملفها',
      'other': 'اعثر على ملفه',
    });
    return '$_temp0';
  }

  @override
  String get patientAppFine => 'حسنًا';

  @override
  String get patientAppFollowTurn => 'تابع الدور';

  @override
  String get patientAppFoundFirstName =>
      'نعرض الاسم الأول فقط حتى تثبت أن الملف لعائلتك.';

  @override
  String get patientAppFoundText => 'اختر صاحب كل ملف لتظهر مواعيده.';

  @override
  String patientAppFoundTitle({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'وجدنا $count ملف على رقمك',
      many: 'وجدنا $count ملفًا على رقمك',
      few: 'وجدنا $count ملفات على رقمك',
      two: 'وجدنا ملفين على رقمك',
      one: 'وجدنا ملفًا على رقمك',
      zero: 'ملفات على رقمك',
    );
    return '$_temp0';
  }

  @override
  String get patientAppFullName => 'الاسم الكامل';

  @override
  String get patientAppFullNameWrong => 'اكتب الاسم مع اسم الأب والعائلة';

  @override
  String get patientAppGiveAgree => 'أوافق، أظهر الرمز';

  @override
  String get patientAppGiveCodeStop => 'أوقف الرمز';

  @override
  String get patientAppGiveCodeText =>
      'يكتبه في تطبيقه عند اسمك. لا ترسله لمن لا تثق به.';

  @override
  String get patientAppGiveCodeTitle => 'أعطِه هذا الرمز';

  @override
  String get patientAppGiveEnds => 'تنهي ذلك متى شئت، ولا نخبره بالسبب.';

  @override
  String get patientAppGiveHealth => 'ما كتبته عن حساسيتك وأدويتك';

  @override
  String get patientAppGiveIntro => 'من تعطيه الرمز يرى ملفك الطبي من هاتفه.';

  @override
  String get patientAppGiveNoChart =>
      'لا ملف طبي مرتبط بك بعد. اربط ملفك أولًا من «عائلتي».';

  @override
  String get patientAppGivePapers => 'وصفاتك وتقاريرك وملخصات زياراتك';

  @override
  String get patientAppGiveSees => 'ماذا يرى';

  @override
  String get patientAppGiveTitle => 'افتح ملفك لشخص من عائلتك';

  @override
  String get patientAppGoHome => 'إلى الرئيسية';

  @override
  String patientAppHoldNumber({required String time}) {
    return 'الرقم محجوز لك $time دقيقة';
  }

  @override
  String get patientAppHoldOverNumber => 'تحرّر الرقم. ما كتبته محفوظ.';

  @override
  String patientAppHoldOverStillFree({required String time}) {
    return 'تحرّر الوقت $time. ما زال متاحًا، وما كتبته محفوظ.';
  }

  @override
  String patientAppHoldOverText({required String time}) {
    return 'تحرّر الوقت $time. ما كتبته محفوظ.';
  }

  @override
  String get patientAppHoldOverTitle => 'انتهى حجز الوقت';

  @override
  String patientAppHoldTime({required String time}) {
    return 'الوقت محجوز لك $time دقيقة';
  }

  @override
  String patientAppHomeAll({required String count}) {
    return 'الكل ($count)';
  }

  @override
  String get patientAppHomeDetails => 'التفاصيل';

  @override
  String get patientAppHomeFindChart => 'اعثر على ملف في عيادتي';

  @override
  String get patientAppHomeFindDoctor => 'ابحث عن طبيب';

  @override
  String patientAppHomeHello({required String name}) {
    return 'مرحبًا $name';
  }

  @override
  String get patientAppHomeLoadFailed => 'لم نستطع تحميل مواعيدك';

  @override
  String get patientAppHomeNext => 'الموعد القادم';

  @override
  String get patientAppHomeNextMany => 'المواعيد القادمة';

  @override
  String get patientAppHomeNothingText =>
      'ابحث عن طبيب واختر وقتًا، أو اعثر على ملفك في عيادتك.';

  @override
  String get patientAppHomeNothingTitle => 'لا مواعيد قادمة';

  @override
  String get patientAppHomeOffText => 'لن يصلك تنبيه حين يقترب دورك.';

  @override
  String get patientAppHomeOffTitle => 'الإشعارات متوقفة';

  @override
  String get patientAppHomeOffTurnOn => 'شغّل الإشعارات';

  @override
  String get patientAppHomeOneClinic =>
      'ترى هنا عيادة واحدة فقط، لأننا لم نتأكد بعد أن الرقم معك. أثبته لترى كل عياداتك.';

  @override
  String patientAppHomePapers({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ورقة جديدة من العيادة',
      many: '$count ورقة جديدة من العيادة',
      few: '$count أوراق جديدة من العيادة',
      two: 'ورقتان جديدتان من العيادة',
      one: 'ورقة جديدة من العيادة',
      zero: '$count ورقة جديدة من العيادة',
    );
    return '$_temp0';
  }

  @override
  String get patientAppHomeThen => 'بعد ذلك';

  @override
  String get patientAppHour => 'ساعة';

  @override
  String patientAppIdentityMinutes({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count دقيقة',
      many: '$count دقيقة',
      few: '$count دقائق',
      two: 'دقيقتين',
      one: 'دقيقة واحدة',
      zero: '$count دقيقة',
    );
    return 'يصلح $_temp0. لا يرى الموظف حسابك ولا سبب طلبك.';
  }

  @override
  String get patientAppIdentityQr => 'رمز إثبات صاحب الحساب';

  @override
  String get patientAppIdentityStopped =>
      'تكررت المحاولات دون تطابق. تستطيع إعادتها غدًا في أي عيادة تعمل مع شفاء.';

  @override
  String get patientAppIdentityStoppedTitle => 'لم يتطابق الاسم والسنة';

  @override
  String get patientAppIdentityText =>
      'يكتب الموظف اسمك وسنة ميلادك من الهوية. إن طابقا الحساب يُفتح هنا حالًا، أو بعد يوم إن أكد الاستقبال رقمك أيضًا.';

  @override
  String get patientAppIdentityTitle => 'أرِ الاستقبال هويتك وهذا الرمز';

  @override
  String get patientAppInboxAlsoWhatsApp => 'وصل أيضًا على واتساب';

  @override
  String get patientAppInboxEmpty => 'لا إشعارات بعد';

  @override
  String get patientAppInboxEmptyText =>
      'يصلك هنا التذكير بالمواعيد واقتراب الدور والأوراق الجديدة.';

  @override
  String patientAppInboxKept({required String months}) {
    return 'نحفظ كل ما أُرسل إليك $months، أيًا كانت الطريقة.';
  }

  @override
  String get patientAppInboxMore => 'اعرض الأقدم';

  @override
  String get patientAppInboxOffText =>
      'الإشعارات مغلقة في هاتفك، فلن يرن حين يقترب دورك.';

  @override
  String get patientAppInboxOffTitle => 'تصلك هنا فقط';

  @override
  String get patientAppInboxOlder => 'أقدم';

  @override
  String get patientAppInboxOpen => 'افتح الإشعارات';

  @override
  String get patientAppInboxReadAll => 'اقرأ الكل';

  @override
  String get patientAppInboxTitle => 'الإشعارات';

  @override
  String get patientAppInboxToday => 'اليوم';

  @override
  String patientAppInboxTodayAt({required String time}) {
    return 'اليوم $time';
  }

  @override
  String get patientAppInboxTurnOn => 'شغّل الإشعارات';

  @override
  String get patientAppInboxUnread => 'غير مقروءة';

  @override
  String patientAppInboxYesterday({required String time}) {
    return 'أمس $time';
  }

  @override
  String get patientAppInsideText =>
      'تصلك أوراق الزيارة هنا حين تصدرها العيادة.';

  @override
  String patientAppInsideTitle({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'أنت الآن عند الطبيب',
      'f': '$name الآن عند الطبيب',
      'other': '$name الآن عند الطبيب',
    });
    return '$_temp0';
  }

  @override
  String get patientAppKeepIt => 'أبقِه';

  @override
  String patientAppLandmark({required String place}) {
    return 'قرب $place';
  }

  @override
  String patientAppLateText({required String when}) {
    return 'انتهت مهلة الإلغاء والنقل من التطبيق عند $when.';
  }

  @override
  String get patientAppLateTitle => 'للتغيير اتصل بالعيادة';

  @override
  String get patientAppLeaveAsk => 'قل لنا كم يستغرق الطريق، ننبّهك حين تنطلق.';

  @override
  String patientAppLeaveAt({required String minutes, required String time}) {
    return 'الطريق $minutes. انطلق نحو $time لتصل قبل الدور بقليل.';
  }

  @override
  String patientAppLeaveKnown({required String minutes}) {
    return 'الطريق $minutes. نحسب وقت الانطلاق حين يبدأ الدور.';
  }

  @override
  String get patientAppLeaveNot => 'لا أريد هذا التنبيه';

  @override
  String get patientAppLeaveText =>
      'ننبّهك لتنطلق بحيث تصل قبل دورك بقليل. لا نعرف موقعك ولا نطلبه.';

  @override
  String get patientAppLeaveTitle => 'كم يستغرق الطريق؟';

  @override
  String get patientAppLeaveWhen => 'متى أنطلق؟';

  @override
  String get patientAppLicencesAll => 'كل المكونات';

  @override
  String get patientAppLicencesTitle => 'رخص البرامج';

  @override
  String patientAppLimitAccountTitle({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count موعد قادم',
      many: '$count موعدًا قادمًا',
      few: '$count مواعيد قادمة',
      two: 'موعدان قادمان',
      one: 'موعد قادم',
      zero: 'مواعيد قادمة',
    );
    return 'في حسابك $_temp0';
  }

  @override
  String patientAppLimitClinicTitle({
    required num count,
    required String name,
    required String who,
  }) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'لك',
      'other': 'لـ$name',
    });
    String _temp1 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count موعد قادم',
      many: '$count موعدًا قادمًا',
      few: '$count مواعيد قادمة',
      two: 'موعدان قادمان',
      one: 'موعد قادم',
      zero: 'مواعيد قادمة',
    );
    return '$_temp0 $_temp1 في هذه العيادة';
  }

  @override
  String patientAppLimitOpen({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'افتح مواعيدي',
      'f': 'افتح مواعيدها',
      'other': 'افتح مواعيده',
    });
    return '$_temp0';
  }

  @override
  String get patientAppLimitText =>
      'هذا أقصى ما يُحجز من التطبيق. ألغِ واحدًا أو اتصل بالعيادة.';

  @override
  String get patientAppLinkAppointments => 'المواعيد فقط';

  @override
  String get patientAppLinkFile => 'المواعيد والملف الطبي';

  @override
  String patientAppLinkSince({required String date}) {
    return 'منذ $date';
  }

  @override
  String get patientAppLoading => 'جارٍ التحميل';

  @override
  String get patientAppLockNoneText =>
      'ضع رمزًا أو بصمة لهاتفك أولًا، ثم فعّله هنا.';

  @override
  String get patientAppLockNoneTitle => 'هاتفك بلا قفل';

  @override
  String get patientAppLockOfferOn => 'فعّل القفل';

  @override
  String get patientAppLockOfferText =>
      'يُطلب قفل هاتفك قبل فتح أوراقك، وتبقى مواعيدك ظاهرة دونه. تغيّره متى شئت من حسابي.';

  @override
  String get patientAppLockOfferTitle => 'تقفل ملفك الطبي ببصمتك؟';

  @override
  String get patientAppLockProve => 'أثبت أن الهاتف لك';

  @override
  String get patientAppLockSwitch => 'اطلب بصمتي أو قفل هاتفي';

  @override
  String get patientAppLockSwitchText => 'قبل فتح ملفك ومعلوماتك الصحية';

  @override
  String get patientAppLockText =>
      'المواعيد والدور يبقيان ظاهرين دون قفل. أوراقك لا تظهر في قائمة التطبيقات المفتوحة.';

  @override
  String get patientAppLookDark => 'داكن';

  @override
  String get patientAppLookLight => 'فاتح';

  @override
  String get patientAppLookPhone => 'كالهاتف';

  @override
  String get patientAppLookPhoneText => 'يتبع إعداد هاتفك';

  @override
  String get patientAppLookSize => 'حجم الخط يتبع هاتفك.';

  @override
  String patientAppMaintenanceText({required String time}) {
    return 'نعمل على صيانة حتى $time. مواعيدك في العيادة كما هي.';
  }

  @override
  String get patientAppMaintenanceTitle => 'نعود بعد قليل';

  @override
  String get patientAppMale => 'ذكر';

  @override
  String patientAppMatchIntro({required String clinic, required String name}) {
    return 'ملف باسم «$name» في $clinic.';
  }

  @override
  String get patientAppMatchLink => 'اربط الملف';

  @override
  String patientAppMatchNo({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'بقيت لك $count محاولة',
      many: 'بقيت لك $count محاولة',
      few: 'بقيت لك $count محاولات',
      two: 'بقيت لك محاولتان',
      one: 'بقيت لك محاولة واحدة',
      zero: 'لم تبقَ لك محاولات',
    );
    return 'لم نستطع المطابقة. $_temp0';
  }

  @override
  String get patientAppMatchOther => 'شخص آخر من العائلة';

  @override
  String get patientAppMatchOtherText => 'أضيفه الآن';

  @override
  String get patientAppMatchReception => 'يلزم الاستقبال';

  @override
  String patientAppMatchReceptionText({required String clinic}) {
    return 'لم نستطع مطابقة الملف. اطلب من استقبال $clinic أن يربطه بك.';
  }

  @override
  String get patientAppMatchTitle => 'من صاحب هذا الملف؟';

  @override
  String patientAppMatchYear({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'سنة ميلادك',
      'none': 'سنة الميلاد',
      'other': 'سنة ميلاد $name',
    });
    return '$_temp0';
  }

  @override
  String get patientAppMatchYearHelp => 'كما سجّلتها العيادة';

  @override
  String patientAppMatchedClosed({required String clinic}) {
    return 'ترى المواعيد في $clinic. الملف الطبي يُفتح حين يوافق صاحبه.';
  }

  @override
  String patientAppMatchedOpen({required String clinic}) {
    return 'ترى المواعيد والأوراق من $clinic.';
  }

  @override
  String patientAppMatchedTitle({required String name}) {
    return 'ارتبط ملف $name';
  }

  @override
  String get patientAppMeDateHelp => 'يحميك إذا دخل أحد من هاتف آخر';

  @override
  String get patientAppMeHadAccount => 'كان لي حساب برقم آخر';

  @override
  String get patientAppMeTitle => 'عرّفنا بنفسك';

  @override
  String patientAppMinutes({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count دقيقة',
      many: '$count دقيقة',
      few: '$count دقائق',
      two: 'دقيقتان',
      one: 'دقيقة واحدة',
      zero: '$count دقيقة',
    );
    return '$_temp0';
  }

  @override
  String patientAppMissingClinics({required String clinics}) {
    return 'تعذّر الوصول إلى $clinics الآن';
  }

  @override
  String get patientAppMissingClinicsText =>
      'نعرض الباقي، ونعيد المحاولة وحدنا.';

  @override
  String patientAppMoney({required String amount, required String currency}) {
    String _temp0 = intl.Intl.selectLogic(currency, {
      'SYP': 'ل.س',
      'TRY': 'ل.ت',
      'other': 'دولار',
    });
    return '$amount $_temp0';
  }

  @override
  String patientAppMonths({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count شهر',
      many: '$count شهرًا',
      few: '$count أشهر',
      two: 'شهرين',
      one: 'شهرًا واحدًا',
      zero: '$count شهر',
    );
    return '$_temp0';
  }

  @override
  String get patientAppMoreTime => 'أحتاج وقتًا أكثر';

  @override
  String get patientAppMorning => 'صباحًا';

  @override
  String get patientAppMove => 'انقل الموعد';

  @override
  String patientAppMoveAsked({required String when}) {
    return 'طلبت نقله إلى $when';
  }

  @override
  String patientAppMoveAskedText({required String until}) {
    return 'تردّ العيادة قبل $until. موعدك الحالي لك حتى ذلك الحين.';
  }

  @override
  String get patientAppMoveByPhone => 'النقل عند هذه العيادة بالهاتف.';

  @override
  String get patientAppMoveHandled => 'ردّت العيادة على الطلب قبل قليل.';

  @override
  String get patientAppMoveInstead => 'انقله بدل ذلك';

  @override
  String patientAppMoveIntro({required String when}) {
    return 'الموعد الآن: $when. يبقى لك حتى تثبّت الجديد.';
  }

  @override
  String get patientAppMoveLate =>
      'انتهت مهلة النقل من التطبيق. اتصل بالعيادة.';

  @override
  String patientAppMoveNoText({required String when}) {
    return 'موعدك $when كما هو.';
  }

  @override
  String get patientAppMoveNoTitle => 'لم تقبل العيادة النقل';

  @override
  String get patientAppMoveNone =>
      'لا وقت متاح للنقل إليه الآن. جرّب لاحقًا أو اتصل بالعيادة.';

  @override
  String get patientAppMoveOverlaps => 'لهذا الشخص موعد آخر في الوقت نفسه.';

  @override
  String get patientAppMovePick => 'اختر الوقت الجديد';

  @override
  String get patientAppMoveTaken =>
      'حُجز هذا الوقت قبلك بلحظات. اختر وقتًا آخر.';

  @override
  String get patientAppMoveTitle => 'نقل الموعد';

  @override
  String patientAppMoveTo({required String when}) {
    return 'انقله إلى $when';
  }

  @override
  String get patientAppMoveUnansweredTitle => 'لم تردّ العيادة على النقل';

  @override
  String get patientAppMoveWaits => 'ينتظر طلب نقل سابق ردّ العيادة.';

  @override
  String patientAppMovedSay({
    required String name,
    required String when,
    required String who,
  }) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'نُقل موعدك إلى $when',
      'f': 'نُقل موعد $name إلى $when',
      'other': 'نُقل موعد $name إلى $when',
    });
    return '$_temp0';
  }

  @override
  String patientAppMovedText({required String from, required String to}) {
    return 'كان $from وصار $to.';
  }

  @override
  String get patientAppMovedTitle => 'نقلت العيادة الموعد';

  @override
  String get patientAppMovesUsedText =>
      'للنقل مرة أخرى اتصل بالعيادة. الإلغاء ما زال متاحًا.';

  @override
  String get patientAppMovesUsedTitle => 'لا نقل آخر من التطبيق';

  @override
  String get patientAppName => 'شفاء';

  @override
  String patientAppNearWhen({
    required String date,
    required String day,
    required String time,
    required String weekday,
  }) {
    String _temp0 = intl.Intl.selectLogic(day, {
      'today': 'اليوم $time',
      'tomorrow': 'غدًا $time',
      'other': '$weekday $date',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNearestTimes => 'أقرب الأوقات';

  @override
  String get patientAppNewNumberCloses => 'يُغلق الحساب القديم عن هذا الرقم';

  @override
  String get patientAppNewNumberClosesText => 'يستعيده صاحبه من العيادة';

  @override
  String get patientAppNewNumberIntro => 'نبدأ لك حسابًا فارغًا على هذا الرقم.';

  @override
  String get patientAppNewNumberNothing => 'لن ترى شيئًا من الحساب القديم';

  @override
  String get patientAppNewNumberStart => 'ابدأ حسابًا جديدًا';

  @override
  String get patientAppNewNumberTitle => 'رقم جديد لك؟';

  @override
  String get patientAppNextFull => 'اكتملت أرقام اليوم';

  @override
  String get patientAppNextNone => 'لا وقت متاح قريبًا';

  @override
  String patientAppNextNumber({required String number, required String when}) {
    return 'رقم $number في الدور، نحو $when';
  }

  @override
  String patientAppNextSlot({required String when}) {
    return 'أقرب وقت: $when';
  }

  @override
  String get patientAppNextUnread => 'الأوقات في صفحة الطبيب';

  @override
  String get patientAppNoCalendarHere => 'لا تطبيق تقويم على هذا الهاتف.';

  @override
  String patientAppNoFileText({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'تستطيع الحجز الآن. تنشئ العيادة ملفك عند أول زيارة.',
      'f': 'تستطيع الحجز لها الآن. تنشئ العيادة ملفها عند أول زيارة.',
      'other': 'تستطيع الحجز له الآن. تنشئ العيادة ملفه عند أول زيارة.',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoMapHere =>
      'لا تطبيق خرائط على هذا الهاتف. العنوان مكتوب هنا.';

  @override
  String patientAppNoWhatsAppAlone({
    required String message,
    required String phone,
  }) {
    return 'لم نستطع فتح واتساب. أرسل من واتساب رقمك إلى $phone هذا النص كاملًا: $message';
  }

  @override
  String get patientAppNoWhatsAppHere =>
      'لم نستطع فتح واتساب. أرسل الرمز بنفسك أو ادخل من الاستقبال.';

  @override
  String get patientAppNotFoundText => 'ربما تغيّر مكانها. ابدأ من الرئيسية.';

  @override
  String get patientAppNotFoundTitle => 'لم نجد هذه الصفحة';

  @override
  String get patientAppNotNow => 'ليس الآن';

  @override
  String get patientAppNotTodayPlain => 'تتابعه من هنا يوم الموعد.';

  @override
  String patientAppNotTodayText({required String when}) {
    return 'تتابعه من هنا يوم $when.';
  }

  @override
  String get patientAppNotTodayTitle => 'الدور يُفتح يوم الموعد';

  @override
  String get patientAppNothingTodayText =>
      'ربما موعدكم في فرع آخر أو يوم آخر. راجع مواعيدك أو اسأل الاستقبال.';

  @override
  String get patientAppNothingTodayTitle => 'لا موعد لكم اليوم هنا';

  @override
  String patientAppNoticeAccepted({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'قُبل طلب موعد $name',
      'other': 'قُبل طلب الموعد',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeAccess => 'تغيّر من يرى أوراقك';

  @override
  String get patientAppNoticeAccessText => 'افتح التطبيق لتراه.';

  @override
  String patientAppNoticeBack({required String name, required String named}) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': '$name: عاد الدور بعد توقفه',
      'other': 'عاد الدور بعد توقفه',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeBookAgain => 'احجز موعدًا آخر';

  @override
  String patientAppNoticeBooked({required String name, required String named}) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'ثُبّت موعد $name',
      'other': 'ثُبّت موعد',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeCalled({
    required String name,
    required String named,
    required String room,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': '$name: تفضّل إلى $room',
      'other': 'تفضّل إلى $room',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeCancel => 'إلغاء';

  @override
  String patientAppNoticeCancelWaits({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'يُلغى موعد $name حين يعود الاتصال',
      'other': 'يُلغى الموعد حين يعود الاتصال',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeCancelled({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'أُلغي موعد $name',
      'other': 'أُلغي موعد',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeCancelling({
    required String name,
    required String named,
    required String seconds,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'يُلغى موعد $name بعد $seconds',
      'other': 'يُلغى الموعد بعد $seconds',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeChannel => 'مواعيد';

  @override
  String patientAppNoticeChartPhone({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'تغيّر رقم ملف $name في العيادة',
      'other': 'تغيّر رقم ملف في العيادة',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeConfirm => 'تأكيد';

  @override
  String patientAppNoticeConfirmWaits({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'يُرسل تأكيد حضور $name حين يعود الاتصال',
      'other': 'يُرسل التأكيد حين يعود الاتصال',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeConfirmed({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'أكّدت حضور $name',
      'other': 'أكّدت الحضور',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeDeclined({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'لم يُقبل طلب موعد $name',
      'other': 'لم يُقبل طلب الموعد',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeDelay({
    required String minutes,
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'تأخر دور $name نحو $minutes',
      'other': 'تأخر الدور نحو $minutes',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeDelayOver({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'موعد $name في وقته',
      'other': 'الموعد في وقته',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeDelayOverText => 'انتهى التأخير';

  @override
  String patientAppNoticeDelaySome({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'تأخر دور $name',
      'other': 'تأخر الدور',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeDeletion => 'طُلب حذف حسابك';

  @override
  String get patientAppNoticeDeletionOn => 'بدأ حذف حسابك';

  @override
  String get patientAppNoticeDeletionOnText =>
      'إن لم تطلب ذلك فسجّل الدخول من جديد لتسترجعه.';

  @override
  String patientAppNoticeDeletionRead({required String when}) {
    return 'يمكن أن يبدأ الحذف $when، إلا إن فُتح التطبيق هنا قبل تأكيده: فتحه يوقف الطلب. إن كان الطلب منك فاحذف الحساب من «حسابي».';
  }

  @override
  String patientAppNoticeDeletionText({required String when}) {
    return 'يمكن أن يبدأ الحذف $when. إن لم يكن الطلب منك فافتح التطبيق ليتوقف. وإن كان الطلب منك فلا تفتح التطبيق على هذا الهاتف قبل أن تؤكد الحذف.';
  }

  @override
  String get patientAppNoticeDevice => 'دخل هاتف جديد إلى حسابك';

  @override
  String get patientAppNoticeDeviceText => 'إن لم تكن أنت، أنهِ دخوله الآن.';

  @override
  String patientAppNoticeExpected({required String time}) {
    return 'المتوقع $time';
  }

  @override
  String patientAppNoticeFollowUp({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'حان وقت مراجعة $name',
      'other': 'حان وقت المراجعة',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeInstallment => 'تذكير بقسط';

  @override
  String get patientAppNoticeInstallmentText =>
      'اسأل الاستقبال عن المبلغ والموعد';

  @override
  String patientAppNoticeLeave({required String name, required String named}) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'انطلق الآن لموعد $name',
      'other': 'انطلق الآن',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeMoved({required String name, required String named}) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'نُقل موعد $name',
      'other': 'نُقل موعد',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeMovedPush({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'تغيّر وقت موعد $name',
      'other': 'تغيّر وقت الموعد',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeMovedTo({required String when}) {
    return 'صار $when';
  }

  @override
  String patientAppNoticeNear({required String name, required String named}) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'اقترب دور $name',
      'other': 'اقترب الدور',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeNearText({required num count, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'f': 'بقي أمامها',
      'other': 'بقي أمامه',
    });
    String _temp1 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مريض',
      many: '$count مريضًا',
      few: '$count مرضى',
      two: 'مريضان',
      one: 'مريض واحد',
      zero: 'لا أحد',
    );
    return '$_temp0 $_temp1';
  }

  @override
  String patientAppNoticeNumber({
    required String name,
    required String named,
    required String number,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'رقم $name في الدور $number',
      'other': 'الرقم في الدور $number',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeOpenDevices => 'راجع أجهزتي';

  @override
  String get patientAppNoticeOpenPaper => 'افتحها';

  @override
  String get patientAppNoticeOpening => 'هاتف جديد يطلب فتح حسابك';

  @override
  String patientAppNoticeOpeningRead({required String when}) {
    return 'يُفتح له $when، إلا إن فُتح التطبيق هنا قبل ذلك: فتحه يوقف الطلب. إن كان الطلب منك فادخل من الهاتف الجديد برسالة واتساب، أو أرِ هويتك في عيادة أخرى.';
  }

  @override
  String patientAppNoticeOpeningText({required String when}) {
    return 'يُفتح له $when. إن لم يكن الطلب منك فافتح التطبيق ليتوقف. وإن كان الطلب منك فلا تفتح التطبيق على هذا الهاتف قبل ذلك.';
  }

  @override
  String get patientAppNoticePaper => 'ورقة جديدة من العيادة';

  @override
  String patientAppNoticeReminder({
    required String day,
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'موعد $name اليوم',
      'other': 'موعد اليوم',
    });
    String _temp1 = intl.Intl.selectLogic(named, {
      'yes': 'موعد $name غدًا',
      'other': 'موعد غدًا',
    });
    String _temp2 = intl.Intl.selectLogic(named, {
      'yes': 'تذكير بموعد $name',
      'other': 'تذكير بموعد',
    });
    String _temp3 = intl.Intl.selectLogic(day, {
      'today': '$_temp0',
      'tomorrow': '$_temp1',
      'other': '$_temp2',
    });
    return '$_temp3';
  }

  @override
  String patientAppNoticeSoon({required String name, required String named}) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'اقترب موعد $name',
      'other': 'اقترب الموعد',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeTurnAt({required String time}) {
    return 'الدور نحو $time';
  }

  @override
  String patientAppNoticeTurnInside({required String number}) {
    return 'الآن $number';
  }

  @override
  String get patientAppNoticeTurnNone => 'لم يبدأ الدور بعد';

  @override
  String patientAppNoticeTurnNow({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'دور $name',
      'other': 'الدور',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeTurnNumber({
    required String number,
    required String who,
  }) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'f': 'رقمها $number',
      'other': 'رقمه $number',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeTurnRead({required String time}) {
    return 'حُدّث $time';
  }

  @override
  String patientAppNoticeTurnRunning({
    required String ahead,
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'أمام $name $ahead',
      'other': 'أمامك $ahead',
    });
    return '$_temp0';
  }

  @override
  String patientAppNoticeUnanswered({
    required String name,
    required String named,
  }) {
    String _temp0 = intl.Intl.selectLogic(named, {
      'yes': 'لم تجب العيادة على طلب $name',
      'other': 'لم تجب العيادة على الطلب',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNoticeUnansweredText => 'ولم يبقَ الوقت محجوزًا';

  @override
  String patientAppNoticeWhen({
    required String date,
    required String time,
    required String weekday,
  }) {
    return 'يوم $weekday $date الساعة $time';
  }

  @override
  String get patientAppNoticesAlways =>
      'التذكير والنداء يصلانك دائمًا ما دام لك موعد.';

  @override
  String get patientAppNoticesLeaveSwitch => 'تنبيه «انطلق الآن»';

  @override
  String get patientAppNoticesNoneText =>
      'ليس فيه خدمات Google. يصلك التذكير على واتساب. تابع دورك من شاشة الدور في التطبيق، فلن يرن الهاتف.';

  @override
  String get patientAppNoticesNoneTitle => 'لا تصل الإشعارات إلى هذا الهاتف';

  @override
  String get patientAppNoticesNothing => 'لا يصلك شيء؟';

  @override
  String get patientAppNoticesNothingText => 'دليل البطارية حسب نوع هاتفك';

  @override
  String get patientAppNoticesOffHow =>
      'يفتحها إعداد هاتفك: الإشعارات، ثم السماح.';

  @override
  String get patientAppNoticesOffText => 'لن يرن هاتفك حين يقترب دورك.';

  @override
  String get patientAppNoticesOffTitle => 'الإشعارات مغلقة';

  @override
  String patientAppNoticesOnLast({required String when}) {
    return 'آخر إشعار وصل $when.';
  }

  @override
  String get patientAppNoticesOnNone => 'لم يصل إشعار إلى هذا الهاتف بعد.';

  @override
  String get patientAppNoticesOnTitle => 'الإشعارات تعمل';

  @override
  String get patientAppNoticesOpenSettings => 'افتح إعدادات الهاتف';

  @override
  String get patientAppNoticesQuietHow =>
      'يغيّرها إعداد هاتفك: الإشعارات، ثم «مواعيد»، ثم التنبيه بصوت.';

  @override
  String get patientAppNoticesQuietTitle => 'إشعارات «مواعيد» صامتة';

  @override
  String get patientAppNoticesTestedFailed =>
      'لم نستطع إرسال إشعار الآن. جرّب بعد قليل.';

  @override
  String get patientAppNoticesTestedGood => 'الإشعارات تعمل على هاتفك';

  @override
  String get patientAppNoticesTestedNo => 'لم يظهر';

  @override
  String get patientAppNoticesTestedText => 'هل ظهر على هاتفك؟';

  @override
  String get patientAppNoticesTestedTitle => 'أرسلنا إشعارًا تجريبيًا';

  @override
  String get patientAppNoticesTestedYes => 'نعم، ظهر';

  @override
  String get patientAppNoticesTry => 'جرّب إشعارًا الآن';

  @override
  String get patientAppNoticesTryAgain => 'جرّب إشعارًا';

  @override
  String get patientAppNoticesTurnSwitch => 'الدور المباشر على شاشة القفل';

  @override
  String get patientAppNoticesTurnSwitchText => 'يتقدم وحده دون صوت';

  @override
  String patientAppNumberAround({
    required String date,
    required String day,
    required String time,
    required String weekday,
  }) {
    String _temp0 = intl.Intl.selectLogic(day, {
      'today': 'اليوم',
      'tomorrow': 'غدًا',
      'other': '$weekday $date',
    });
    return '$_temp0 · نحو $time';
  }

  @override
  String patientAppNumberCancelled({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'أُلغي رقمك',
      'f': 'أُلغي رقمها',
      'other': 'أُلغي رقمه',
    });
    return '$_temp0';
  }

  @override
  String patientAppNumberCancelledText({
    required String doctor,
    required String name,
    required String who,
  }) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'خرجت من دور $doctor اليوم.',
      'f': 'خرجت $name من دور $doctor اليوم.',
      'other': 'خرج $name من دور $doctor اليوم.',
    });
    return '$_temp0';
  }

  @override
  String get patientAppNumberEstimate => 'الرقم تقدير حتى تثبّته.';

  @override
  String patientAppNumberExpected({required String time}) {
    return 'الوقت المتوقع نحو $time.';
  }

  @override
  String patientAppNumberExpectedNow({
    required String now,
    required String time,
  }) {
    return 'الوقت المتوقع نحو $time. الآن رقم $now.';
  }

  @override
  String get patientAppNumberFromHome => 'تأخذه من بيتك وتتابعه من هنا.';

  @override
  String get patientAppNumberTake => 'احجز هذا الرقم';

  @override
  String patientAppNumberToday({
    required String date,
    required String day,
    required String number,
    required String weekday,
  }) {
    String _temp0 = intl.Intl.selectLogic(day, {
      'today': 'اليوم',
      'tomorrow': 'غدًا',
      'other': '$weekday $date',
    });
    return '$_temp0 · رقم $number';
  }

  @override
  String get patientAppNumberYours => 'رقمك';

  @override
  String get patientAppNumbersFull => 'اكتملت أرقام هذا الدوام';

  @override
  String get patientAppNumbersFullCall => 'للضرورة اتصل بالعيادة.';

  @override
  String patientAppNumbersFullOpens({required String when}) {
    return 'يفتح الدور القادم $when.';
  }

  @override
  String get patientAppOfflineBand => 'لا اتصال بالإنترنت.';

  @override
  String get patientAppOfflineText => 'نعرض هذا حين يعود الإنترنت.';

  @override
  String get patientAppOfflineTitle => 'لا اتصال';

  @override
  String get patientAppOk => 'حسنًا';

  @override
  String get patientAppOpenAppointment => 'افتح الموعد';

  @override
  String get patientAppOpenAppointments => 'افتح مواعيدي';

  @override
  String patientAppOpenFile({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'افتح ملفي',
      'f': 'افتح ملفها',
      'other': 'افتح ملفه',
    });
    return '$_temp0';
  }

  @override
  String get patientAppOpenMyFile => 'افتح ملفي الطبي';

  @override
  String get patientAppOpenSaved => 'افتح المحفوظ على هاتفي';

  @override
  String get patientAppOpenSavedAppointments => 'افتح مواعيدي المحفوظة';

  @override
  String get patientAppOpenSite => 'افتح الموقع';

  @override
  String get patientAppOpenTurn => 'افتح الدور';

  @override
  String get patientAppOpeningLabel => 'يفتح التطبيق';

  @override
  String get patientAppOpensLateText =>
      'لم يُفتح الحساب هنا في موعده. مرّ بالاستقبال مرة أخرى.';

  @override
  String get patientAppOpensLateTitle => 'انتهت المدة';

  @override
  String get patientAppOpensNow => 'افتحه الآن برسالة واتساب';

  @override
  String get patientAppOpensProve => 'أثبت رقمك من واتساب';

  @override
  String get patientAppOpensText =>
      'أكد الاستقبال رقمك، لكن على هذا الرقم حسابًا من قبل. ننتظر يومًا حمايةً لصاحبه، فلا تستعمله على الهاتف القديم قبل ذلك: استعماله يوقف فتحه هنا. ثم ترى ما يخص هذه العيادة وحدها، إلى أن تثبت رقمك من واتساب. وإن كان واتساب يعمل على رقمك فلا داعي للانتظار.';

  @override
  String patientAppOpensTitle({required String when}) {
    return 'يُفتح الحساب هنا $when';
  }

  @override
  String get patientAppOpensUsedText =>
      'استُعمل الحساب على هاتف آخر، فتوقف فتحه هنا. إن كان حسابك فأثبت رقمك من واتساب، أو أرِ الاستقبال هويتك. وإن أريتها في عيادة من قبل وتوقف الفتح، فأرها في عيادة أخرى. أما تأكيد الاستقبال لرقمك وحده فلا يفتحه قبل أربعة أسابيع.';

  @override
  String get patientAppOpensUsedTitle => 'توقف فتح الحساب';

  @override
  String patientAppOpensWhen({
    required String date,
    required String day,
    required String time,
    required String weekday,
  }) {
    String _temp0 = intl.Intl.selectLogic(day, {
      'today': 'اليوم',
      'tomorrow': 'غدًا',
      'other': 'يوم $weekday $date',
    });
    return '$_temp0 الساعة $time';
  }

  @override
  String get patientAppOtherDay => 'اختر يومًا آخر';

  @override
  String get patientAppOtherTime => 'اختر وقتًا آخر';

  @override
  String patientAppPapersCount({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ورقة',
      many: '$count ورقة',
      few: '$count أوراق',
      two: 'ورقتان',
      one: 'ورقة واحدة',
      zero: '$count ورقة',
    );
    return '$_temp0';
  }

  @override
  String patientAppPassedNow({required String number}) {
    return 'الآن رقم $number';
  }

  @override
  String patientAppPassedText({required String times}) {
    return 'نودي $times. راجع الاستقبال ليعيد الرقم إلى الدور.';
  }

  @override
  String get patientAppPassedTextNoTime =>
      'راجع الاستقبال ليعيد الرقم إلى الدور.';

  @override
  String get patientAppPastEmpty => 'لا مواعيد سابقة';

  @override
  String get patientAppPastEmptyText => 'تظهر هنا المواعيد بعد انتهائها.';

  @override
  String get patientAppPastMore => 'أظهر الأقدم';

  @override
  String patientAppPatients({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مريض',
      many: '$count مريضًا',
      few: '$count مرضى',
      two: 'مريضان',
      one: 'مريض واحد',
      zero: 'لا أحد',
    );
    return '$_temp0';
  }

  @override
  String get patientAppPeopleLabel => 'صاحب الموعد';

  @override
  String patientAppPersonClinics({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'عياداتك',
      'f': 'عياداتها',
      'other': 'عياداته',
    });
    return '$_temp0';
  }

  @override
  String patientAppPersonEdit({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'عدّل بياناتي',
      'f': 'عدّل بياناتها',
      'other': 'عدّل بياناته',
    });
    return '$_temp0';
  }

  @override
  String get patientAppPersonGone => 'لم يعد في عائلتك';

  @override
  String get patientAppPersonGoneText => 'أُزيل من هذا الهاتف أو من هاتف آخر.';

  @override
  String patientAppPersonHealth({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'معلوماتي الصحية',
      'f': 'معلوماتها الصحية',
      'other': 'معلوماته الصحية',
    });
    return '$_temp0';
  }

  @override
  String patientAppPersonRemove({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'أزلها من عائلتي',
      'other': 'أزله من عائلتي',
    });
    return '$_temp0';
  }

  @override
  String patientAppPhoneBadSyria({
    required String count,
    required String start,
  }) {
    return 'الرقم غير صحيح. رقم الجوال السوري $count أرقام يبدأ بـ $start';
  }

  @override
  String patientAppPhoneBadTurkiye({
    required String count,
    required String start,
  }) {
    return 'الرقم غير صحيح. رقم الجوال التركي $count أرقام بعد الصفر، ويبدأ بـ $start';
  }

  @override
  String get patientAppPhoneClinicsText => 'أخبر الاستقبال ليغيّره في ملفك.';

  @override
  String get patientAppPhoneClinicsTitle => 'العيادات تبقي رقمك القديم';

  @override
  String get patientAppPhoneCountry => 'البلد';

  @override
  String get patientAppPhoneGetCode => 'أعطني الرمز';

  @override
  String get patientAppPhoneIntro =>
      'نعطيك رمزًا ترسله لنا من واتساب هذا الرقم، فنتأكد أنه لك.';

  @override
  String get patientAppPhoneLabel => 'رقم الهاتف';

  @override
  String patientAppPhoneMoved({required String phone}) {
    return 'صار حسابك على $phone';
  }

  @override
  String get patientAppPhoneNew => 'الرقم الجديد';

  @override
  String get patientAppPhoneNoWhatsApp => 'ليس عندي واتساب';

  @override
  String patientAppPhoneNow({required String phone}) {
    return 'رقمك الآن $phone. ترسل لنا رمزًا من واتساب الرقم الجديد لنتأكد أنه لك.';
  }

  @override
  String get patientAppPhoneOldText =>
      'تستطيع الحجز ومتابعة موعدك من موقع العيادة.';

  @override
  String get patientAppPhoneOldTitle => 'هاتفك لا يشغّل هذه النسخة';

  @override
  String get patientAppPhoneOnly => 'الحجز بالهاتف فقط';

  @override
  String patientAppPhoneOnlyHours({required String from, required String to}) {
    return 'بين $from و$to.';
  }

  @override
  String patientAppPhoneOnlyHoursBut({
    required String days,
    required String from,
    required String to,
  }) {
    return 'بين $from و$to، عدا $days.';
  }

  @override
  String get patientAppPhoneOnlyText => 'اتصل بها في أوقات الدوام.';

  @override
  String get patientAppPhoneOnlyTitle => 'هذه العيادة تحجز بالهاتف';

  @override
  String get patientAppPhoneSame => 'هذا رقمك الآن.';

  @override
  String get patientAppPhoneTitle => 'رقم هاتفك';

  @override
  String get patientAppPhoneUsedClosed => 'يُغلق الحساب الآخر عن هذا الرقم';

  @override
  String get patientAppPhoneUsedKeep => 'ابقَ على رقمي';

  @override
  String get patientAppPhoneUsedSee => 'لن ترى شيئًا من الحساب الآخر';

  @override
  String get patientAppPhoneUsedTake => 'الرقم صار لي';

  @override
  String get patientAppPhoneUsedText =>
      'ربما كان الرقم لشخص قبلك. إن صار لك فانقل حسابك إليه.';

  @override
  String patientAppPhoneUsedTitle({required String phone}) {
    return 'على $phone حساب آخر';
  }

  @override
  String get patientAppPrivacyAgree => 'أوافق وأتابع';

  @override
  String patientAppPrivacyAgreed({required String version}) {
    return 'وافقت على نسخة $version';
  }

  @override
  String get patientAppPrivacyChangedMeanwhile =>
      'تغيّر نص الخصوصية قبل قليل. اقرأه ووافق عليه من جديد.';

  @override
  String get patientAppPrivacyClinic => 'ملفك الطبي يبقى عند عيادتك';

  @override
  String get patientAppPrivacyClinicText => 'ترى منه ما أظهرته لك فقط';

  @override
  String get patientAppPrivacyClinics => 'عيادات ترى معلوماتي الصحية';

  @override
  String get patientAppPrivacyDelete => 'تستطيع حذف حسابك في أي وقت';

  @override
  String get patientAppPrivacyDeleteText => 'من حسابي أو من موقعنا';

  @override
  String get patientAppPrivacyIntro => 'قبل أن تبدأ، هذا ما يحدث لبياناتك.';

  @override
  String get patientAppPrivacyKept => 'نحفظ رقمك واسمك وأفراد عائلتك';

  @override
  String get patientAppPrivacyKeptText => 'لنربطك بمواعيدك';

  @override
  String get patientAppPrivacyMustAgree => 'تغيّر النص، ولم توافق عليه بعد';

  @override
  String get patientAppPrivacyNoAds => 'لا إعلانات ولا بيع بيانات';

  @override
  String get patientAppPrivacyReadAll => 'اقرأ النص الكامل';

  @override
  String get patientAppPrivacyTextTitle => 'نص الخصوصية';

  @override
  String get patientAppPrivacyTitle => 'خصوصيتك';

  @override
  String patientAppPrivacyVersion({
    required String date,
    required String version,
  }) {
    return 'نسخة $version · $date';
  }

  @override
  String get patientAppProveAfter => 'بعد أن تثبته:';

  @override
  String get patientAppProveAll => 'ترى هنا كل عياداتك';

  @override
  String get patientAppProveAnswer => 'ترد على خطط علاجك من التطبيق';

  @override
  String get patientAppProveDone =>
      'تأكدنا أن الرقم معك. ترى الآن كل عياداتك، وترد على خططك من هنا.';

  @override
  String get patientAppProveFirstText =>
      'لم نتأكد بعد أن هذا الرقم معك. أثبته، ثم تستطيع تغييره.';

  @override
  String get patientAppProveFirstTitle => 'أثبت رقمك الحالي أولًا';

  @override
  String get patientAppProveGo => 'أثبت رقمي';

  @override
  String get patientAppProveIntro =>
      'رقمك مسجّل في العيادة، ولم نتأكد بعد أنه معك. نعطيك رمزًا ترسله لنا من واتساب هذا الرقم.';

  @override
  String get patientAppProveNoWhatsApp =>
      'إن لم يكن على هذا الرقم واتساب، يبقى حسابك كما هو وترد على خططك في العيادة.';

  @override
  String get patientAppProveOthers =>
      'إن فتح الاستقبال حسابك على هاتف آخر، يُغلق هناك';

  @override
  String get patientAppProveOthersText => 'ويبقى مفتوحًا على هذا الهاتف.';

  @override
  String get patientAppProveStuck =>
      'حسابك باقٍ كما هو، وتستطيع الرد على خطتك في العيادة.';

  @override
  String get patientAppReceptionText =>
      'حماية لصاحب الحساب، لا يُفتح بعد الآن إلا في عيادة. خذ معك هويتك وهاتفك.';

  @override
  String get patientAppReceptionTitle => 'يلزم أن تمرّ بالاستقبال';

  @override
  String patientAppReconsentIntro({required String date}) {
    return 'هذا ما تغيّر في نسخة $date:';
  }

  @override
  String get patientAppReconsentTitle => 'تغيّر نص الخصوصية';

  @override
  String get patientAppReconsentWithout =>
      'إن لم توافق تستطيع قراءة أوراقك وحذف حسابك، ولا تستطيع الحجز.';

  @override
  String get patientAppRecoverAgain => 'ابدأ من جديد';

  @override
  String get patientAppRecoverIntro =>
      'إن ذهب رقمك القديم فحسابك ما زال محفوظًا. ننقله إلى هذا الرقم بعد أن يتأكد الاستقبال من هويتك.';

  @override
  String get patientAppRecoverLateText =>
      'مضى الموعد ولم يُفتح الحساب هنا. مرّ بالاستقبال مرة أخرى.';

  @override
  String get patientAppRecoverLateTitle => 'انتهت مدة النقل';

  @override
  String get patientAppRecoverNotEmpty =>
      'في هذا الحساب مواعيد أو عائلة، فلا ينتقل إليه حساب آخر.';

  @override
  String patientAppRecoverOpens({required String when}) {
    return 'يُفتح حسابك هنا $when';
  }

  @override
  String patientAppRecoverOpensStay({required String when}) {
    return 'افتح التطبيق على هذا الهاتف بعد ذلك الموعد، وقبل $when.';
  }

  @override
  String get patientAppRecoverOpensText =>
      'تأكد الاستقبال من هويتك. ننتظر يومًا حمايةً لصاحب الحساب، فلا تستعمله على الهاتف القديم قبل ذلك: استعماله يوقف النقل. ثم تُفتح أوراق هذه العيادة، ويفتح لك استقبال كل عيادة أخرى أوراقها.';

  @override
  String get patientAppRecoverPhone => 'رقمك القديم';

  @override
  String get patientAppRecoverScan =>
      'يكتب الموظف اسمك وسنة ميلادك من الهوية. إن طابقا حسابك القديم ينتقل إلى هنا بعد يوم، أو حالًا إن لم يبقَ مرتبطًا برقم.';

  @override
  String get patientAppRecoverText =>
      'تعود عائلتك ومواعيدك وأوراق العيادة التي ترى هويتك، ويُغلق الحساب عن الرقم القديم. أوراق العيادات الأخرى يفتحها استقبال كل منها.';

  @override
  String get patientAppRecoverTitle => 'استعد حسابك القديم';

  @override
  String get patientAppRecoverUsedText =>
      'استُعمل حسابك القديم على هاتف آخر. إن لم تكن أنت من استعمله فأرِ هويتك في عيادة أخرى، فالعيادة نفسها لا تنقله بها قبل أربعة أسابيع.';

  @override
  String get patientAppRecoverUsedTitle => 'توقف النقل';

  @override
  String patientAppRelation({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'أنت',
      'childF': 'ابنة',
      'childM': 'ابن',
      'parentF': 'أم',
      'parentM': 'أب',
      'spouseF': 'زوجة',
      'spouseM': 'زوج',
      'siblingF': 'أخت',
      'siblingM': 'أخ',
      'otherF': 'قريبة',
      'other': 'قريب',
    });
    return '$_temp0';
  }

  @override
  String patientAppRelationEither({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'child': 'ابن أو ابنة',
      'parent': 'أب أو أم',
      'spouse': 'زوج أو زوجة',
      'sibling': 'أخ أو أخت',
      'other': 'قرابة أخرى',
    });
    return '$_temp0';
  }

  @override
  String get patientAppRelationLabel => 'صلته بك';

  @override
  String patientAppRelationYours({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'أنت',
      'childF': 'ابنتك',
      'childM': 'ابنك',
      'parentF': 'أمك',
      'parentM': 'أبوك',
      'spouseF': 'زوجتك',
      'spouseM': 'زوجك',
      'siblingF': 'أختك',
      'siblingM': 'أخوك',
      'otherF': 'قريبتك',
      'other': 'قريبك',
    });
    return '$_temp0';
  }

  @override
  String patientAppRemoveAppointment({
    required String name,
    required String when,
  }) {
    return 'لـ$name موعد $when';
  }

  @override
  String get patientAppRemoveAppointmentText =>
      'يبقى محجوزًا في العيادة، ولا تراه هنا. ألغه أولًا إن لم تكن تريده.';

  @override
  String patientAppRemoveAppointments({
    required num count,
    required String name,
  }) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count موعد قادم',
      many: '$count موعدًا قادمًا',
      few: '$count مواعيد قادمة',
      two: 'موعدان قادمان',
      one: 'موعد قادم',
      zero: 'مواعيد قادمة',
    );
    return 'لـ$name $_temp0';
  }

  @override
  String get patientAppRemoveAppointmentsText =>
      'تبقى محجوزة في العيادة، ولا تراها هنا. ألغها أولًا إن لم تكن تريدها.';

  @override
  String patientAppRemoveConfirm({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {'f': 'أزلها', 'other': 'أزله'});
    return '$_temp0';
  }

  @override
  String get patientAppRemoveOpenAppointments => 'افتح المواعيد';

  @override
  String patientAppRemoveText({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'يبقى ملفها عند العيادة، وتُمحى معلوماتها من هذا الحساب.',
      'other': 'يبقى ملفه عند العيادة، وتُمحى معلوماته من هذا الحساب.',
    });
    return '$_temp0';
  }

  @override
  String patientAppRemoveTitle({required String name}) {
    return 'تزيل $name من عائلتك؟';
  }

  @override
  String get patientAppRestore => 'استعد حسابي';

  @override
  String get patientAppRestoreNot => 'أبقِ الحذف';

  @override
  String get patientAppRestoreSoon =>
      'طلبت حذف هذا الحساب، ويُحذف نهائيًا بعد أيام.';

  @override
  String get patientAppRestoreText =>
      'إن استعدته يعود كل شيء كما كان، ما عدا المواعيد التي أُلغيت.';

  @override
  String get patientAppRestoreTitle => 'حسابك قيد الحذف';

  @override
  String patientAppRestoreWhen({required String date}) {
    return 'يُحذف نهائيًا يوم $date.';
  }

  @override
  String get patientAppRetry => 'أعد المحاولة';

  @override
  String get patientAppReviewApproval => 'يحتاج موافقة العيادة';

  @override
  String patientAppReviewApprovalText({required String when}) {
    return 'تردّ العيادة قبل $when';
  }

  @override
  String patientAppReviewArrive({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count دقيقة',
      many: '$count دقيقة',
      few: '$count دقائق',
      two: 'دقيقتين',
      one: 'دقيقة واحدة',
      zero: '$count دقيقة',
    );
    return 'احضر قبل $_temp0';
  }

  @override
  String patientAppReviewChange({required String when}) {
    return 'تلغي أو تنقل حتى $when';
  }

  @override
  String get patientAppReviewChangeText => 'بعدها تتصل بالعيادة';

  @override
  String get patientAppReviewNumberChange => 'تلغي حتى يُنادى رقمك';

  @override
  String patientAppSameDayText({required String when}) {
    return '$when. تستطيع نقله بدل حجز ثانٍ.';
  }

  @override
  String get patientAppSameDayTextNone =>
      'لا يُحجز للشخص موعدان عند الطبيب نفسه في يوم واحد.';

  @override
  String patientAppSameDayTitle({
    required String doctor,
    required String name,
    required String who,
  }) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'لك موعد مع $doctor هذا اليوم',
      'other': 'لـ$name موعد مع $doctor هذا اليوم',
    });
    return '$_temp0';
  }

  @override
  String get patientAppSave => 'احفظ';

  @override
  String patientAppSavedAsOf({required String date}) {
    return 'كما كانت يوم $date. للتغيير اتصل بالعيادة.';
  }

  @override
  String patientAppSavedAsOfUpdate({required String date}) {
    return 'كما كانت يوم $date. للتغيير حدّث التطبيق أو اتصل بالعيادة.';
  }

  @override
  String get patientAppSavedEmptyText =>
      'تظهر هنا المواعيد التي رأيتها على هذا الهاتف.';

  @override
  String get patientAppSavedEmptyTitle => 'لا مواعيد محفوظة';

  @override
  String get patientAppSavedTitle => 'مواعيدي المحفوظة';

  @override
  String get patientAppScanAgain => 'امسح مجددًا';

  @override
  String get patientAppSearchAllAreas => 'كل المناطق';

  @override
  String get patientAppSearchAllCities => 'كل المدن';

  @override
  String get patientAppSearchAllSpecialties => 'كل الاختصاصات';

  @override
  String patientAppSearchAreaIn({required String city}) {
    return 'المنطقة في $city';
  }

  @override
  String get patientAppSearchCity => 'المدينة';

  @override
  String get patientAppSearchClear => 'امسح البحث';

  @override
  String get patientAppSearchClinic => 'عيادة';

  @override
  String patientAppSearchCount({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count طبيب',
      many: '$count طبيبًا',
      few: '$count أطباء',
      two: 'طبيبان',
      one: 'طبيب واحد',
      zero: 'لا أطباء',
    );
    return '$_temp0';
  }

  @override
  String get patientAppSearchEverywhere => 'ابحث في كل المدن';

  @override
  String get patientAppSearchGuest =>
      'تتصفح دون حساب. نطلب رقمك عند الحجز فقط.';

  @override
  String get patientAppSearchHint => 'اسم طبيب أو عيادة';

  @override
  String get patientAppSearchLabel => 'ابحث';

  @override
  String get patientAppSearchMore => 'أظهر المزيد';

  @override
  String get patientAppSearchNone => 'لا طبيب بهذا الاسم';

  @override
  String get patientAppSearchNoneChoice => 'لا طبيب بهذا الاختيار';

  @override
  String patientAppSearchNoneIn({required String city}) {
    return 'لا طبيب بهذا الاسم في $city';
  }

  @override
  String get patientAppSearchNoneText =>
      'ربما لا تعمل عيادته مع شفاء بعد، أو يعمل في مدينة أخرى.';

  @override
  String get patientAppSearchOfflineText =>
      'مواعيدك وأوراقك المفتوحة ما زالت معك.';

  @override
  String get patientAppSearchOfflineTitle => 'البحث يحتاج اتصالًا';

  @override
  String get patientAppSearchOrder =>
      'الأقرب إلى الاسم أولًا، ثم أقرب وقت متاح.';

  @override
  String get patientAppSearchShow => 'أظهر النتائج';

  @override
  String get patientAppSearchSpecialties => 'الاختصاصات';

  @override
  String get patientAppSearchSpecialty => 'الاختصاص';

  @override
  String patientAppSeconds({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ثانية',
      many: '$count ثانية',
      few: '$count ثوانٍ',
      two: 'ثانيتين',
      one: 'ثانية واحدة',
      zero: '$count ثانية',
    );
    return '$_temp0';
  }

  @override
  String get patientAppSegmentComing => 'القادمة';

  @override
  String get patientAppSegmentLabel => 'المواعيد';

  @override
  String get patientAppSegmentPast => 'السابقة';

  @override
  String get patientAppSettingsDevices => 'أجهزتي';

  @override
  String patientAppSettingsDevicesCount({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count جهاز',
      many: '$count جهازًا',
      few: '$count أجهزة',
      two: 'جهازان',
      one: 'جهاز واحد',
      zero: 'لا أجهزة',
    );
    return '$_temp0';
  }

  @override
  String get patientAppSettingsHealth => 'معلوماتي الصحية';

  @override
  String patientAppSettingsLastMonths({required String months}) {
    return 'آخر $months';
  }

  @override
  String get patientAppSettingsLock => 'قفل ملفي الطبي';

  @override
  String get patientAppSettingsLook => 'المظهر';

  @override
  String get patientAppSettingsNotices => 'الإشعارات';

  @override
  String get patientAppSettingsNoticesInApp => 'في التطبيق فقط';

  @override
  String get patientAppSettingsNoticesOff => 'مغلقة';

  @override
  String get patientAppSettingsNoticesOn => 'تعمل';

  @override
  String get patientAppSettingsOff => 'غير مفعّل';

  @override
  String get patientAppSettingsOn => 'مفعّل';

  @override
  String get patientAppSettingsOpenings => 'من فتح ملفي في العيادة';

  @override
  String patientAppSettingsPeople({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count فرد',
      many: '$count فردًا',
      few: '$count أفراد',
      two: 'فردان',
      one: 'فرد واحد',
      zero: 'لا أحد',
    );
    return '$_temp0';
  }

  @override
  String get patientAppSettingsPhone => 'رقم هاتفي';

  @override
  String get patientAppSettingsPrivacy => 'الخصوصية';

  @override
  String get patientAppSettingsSee => 'من يرى بياناتي';

  @override
  String patientAppSettingsViewers({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count شخص',
      many: '$count شخصًا',
      few: '$count أشخاص',
      two: 'شخصان',
      one: 'شخص واحد',
      zero: 'لا أحد',
    );
    return '$_temp0';
  }

  @override
  String get patientAppSex => 'الجنس';

  @override
  String get patientAppSexMissing => 'اختر أنثى أو ذكر';

  @override
  String patientAppShareAllergies({required String items}) {
    return 'حساسية: $items';
  }

  @override
  String patientAppShareAsk({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self':
          'تشارك العيادة ما كتبته عن صحتك؟ يساعد الطبيب على تجنب دواء يؤذيك.',
      'f':
          'تشارك العيادة ما كتبته عن صحة $name؟ يساعد الطبيب على تجنب دواء يؤذيها.',
      'other':
          'تشارك العيادة ما كتبته عن صحة $name؟ يساعد الطبيب على تجنب دواء يؤذيه.',
    });
    return '$_temp0';
  }

  @override
  String patientAppShareBlood({required String group}) {
    return 'زمرة الدم: $group';
  }

  @override
  String patientAppShareChronic({required String items}) {
    return 'أمراض مزمنة: $items';
  }

  @override
  String get patientAppShareIt => 'شارك';

  @override
  String get patientAppShareLocked => 'ما كتبته عن الصحة مقفل بقفل هاتفك.';

  @override
  String patientAppShareMedicines({required String items}) {
    return 'أدوية: $items';
  }

  @override
  String get patientAppShareNo => 'ثبّت دون مشاركة';

  @override
  String patientAppShareNote({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'يظهر في ملفك «ذكره المريض» حتى يؤكده طبيب. تغيّر رأيك متى شئت.',
      'f': 'يظهر في ملفها «ذكره المريض» حتى يؤكده طبيب. تغيّر رأيك متى شئت.',
      'other': 'يظهر في ملفه «ذكره المريض» حتى يؤكده طبيب. تغيّر رأيك متى شئت.',
    });
    return '$_temp0';
  }

  @override
  String get patientAppShareNothing => 'لا شيء';

  @override
  String get patientAppShareShow => 'أظهره';

  @override
  String patientAppShareTitle({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'أول حجز لك من التطبيق هنا',
      'other': 'أول حجز لـ$name من التطبيق هنا',
    });
    return '$_temp0';
  }

  @override
  String get patientAppShareYes => 'شارك وثبّت الموعد';

  @override
  String get patientAppShowReceptionCode => 'أظهر رمز الاستقبال';

  @override
  String get patientAppSignInAtReception => 'الدخول من الاستقبال';

  @override
  String get patientAppSignInOffline => 'لا اتصال. الدخول الأول يحتاج إنترنت.';

  @override
  String get patientAppSignInWithPhone => 'ادخل برقم هاتفك';

  @override
  String get patientAppSignOut => 'تسجيل الخروج';

  @override
  String get patientAppSignOutAsk => 'تخرج من حسابك؟';

  @override
  String get patientAppSignOutConfirm => 'اخرج';

  @override
  String get patientAppSignOutStay => 'ابقَ';

  @override
  String get patientAppSignOutText =>
      'تُمحى المواعيد والأوراق المحفوظة على هذا الهاتف، وتعود حين تدخل. لا تصلك الإشعارات حتى ذلك الحين.';

  @override
  String get patientAppSignOutUnsentText =>
      'طلبته دون اتصال، ولن يُرسل إن خرجت الآن.';

  @override
  String get patientAppSignOutUnsentTitle => 'عندك ما لم يُرسل بعد';

  @override
  String patientAppSoonAdultHow({required String name, required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'كيف توافق $name؟',
      'other': 'كيف يوافق $name؟',
    });
    return '$_temp0';
  }

  @override
  String patientAppSoonAdultText({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'بعدها يُغلق ملفها الطبي عندك حتى توافق هي. تبقى مواعيدها ظاهرة.',
      'other': 'بعدها يُغلق ملفه الطبي عندك حتى يوافق هو. تبقى مواعيده ظاهرة.',
    });
    return '$_temp0';
  }

  @override
  String patientAppSoonAdultTitle({
    required String age,
    required String date,
    required String name,
    required String sex,
  }) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'تبلغ $name $age يوم $date',
      'other': 'يبلغ $name $age يوم $date',
    });
    return '$_temp0';
  }

  @override
  String get patientAppSoonText => 'ثم يعود الوقت متاحًا لغيرك.';

  @override
  String patientAppSoonTitle({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'بقيت $count ثانية',
      many: 'بقيت $count ثانية',
      few: 'بقيت $count ثوانٍ',
      two: 'بقيت ثانيتان',
      one: 'بقيت ثانية واحدة',
      zero: 'انتهى الوقت',
    );
    return '$_temp0';
  }

  @override
  String patientAppSpecialty({required String key}) {
    String _temp0 = intl.Intl.selectLogic(key, {
      'general': 'طب عام',
      'dental': 'أسنان',
      'other': 'عظمية',
    });
    return '$_temp0';
  }

  @override
  String get patientAppStateByClinic => 'ألغته العيادة';

  @override
  String get patientAppStateByYou => 'ألغيته أنت';

  @override
  String get patientAppStateDeclined => 'لم توافق العيادة';

  @override
  String get patientAppStateToday => 'دور اليوم';

  @override
  String get patientAppStateUnanswered => 'لم تؤكده العيادة';

  @override
  String get patientAppStateUnavailable => 'العيادة غير متاحة';

  @override
  String get patientAppStateVisited => 'انتهت الزيارة';

  @override
  String get patientAppStoppedText =>
      'أوقفت العيادة الدور الآن. ننبّهك حين يعود.';

  @override
  String get patientAppStoppedTitle => 'توقف الدور مؤقتًا';

  @override
  String get patientAppSuitsMe => 'يناسبني';

  @override
  String get patientAppTabAccount => 'حسابي';

  @override
  String get patientAppTabAppointments => 'مواعيدي';

  @override
  String get patientAppTabFile => 'ملفي';

  @override
  String get patientAppTabHome => 'الرئيسية';

  @override
  String get patientAppTabSearch => 'بحث';

  @override
  String get patientAppTabsLabel => 'أقسام التطبيق';

  @override
  String get patientAppTakeBackLate => 'وصل الطلب إلى العيادة قبل أن تتراجع.';

  @override
  String patientAppTakenNearest({required String when}) {
    return 'اختر وقتًا آخر. أقرب وقت بعده $when.';
  }

  @override
  String get patientAppTakenNumberTitle => 'أُخذ هذا الرقم قبلك بلحظات';

  @override
  String get patientAppTakenText => 'اختر وقتًا آخر.';

  @override
  String patientAppTakenTitle({required String time}) {
    return 'حُجز $time قبلك بلحظات';
  }

  @override
  String get patientAppTellMe => 'نبّهني';

  @override
  String patientAppTellMeAt({required num count, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'حين يبقى أمامك',
      'f': 'حين يبقى أمامها',
      'other': 'حين يبقى أمامه',
    });
    String _temp1 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مريض',
      many: '$count مريضًا',
      few: '$count مرضى',
      two: 'مريضان',
      one: 'مريض واحد',
      zero: 'لا أحد',
    );
    return '$_temp0 $_temp1';
  }

  @override
  String get patientAppTellMeCall => 'عند النداء فقط';

  @override
  String get patientAppTellMeKept => 'نتذكر اختيارك في المرة القادمة.';

  @override
  String get patientAppTellMeNot => 'لا تنبّهني';

  @override
  String get patientAppTellMeNotText => 'يصلك النداء فقط';

  @override
  String patientAppTellMeTitle({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'نبّهني حين يبقى أمامي',
      'f': 'نبّهني حين يبقى أمامها',
      'other': 'نبّهني حين يبقى أمامه',
    });
    return '$_temp0';
  }

  @override
  String get patientAppTimesUnreadText =>
      'أعد المحاولة بعد قليل، أو اتصل بالعيادة.';

  @override
  String get patientAppTimesUnreadTitle => 'تعذّرت قراءة الأوقات الآن';

  @override
  String get patientAppToAppointments => 'إلى مواعيدي';

  @override
  String get patientAppToCalendar => 'أضف إلى التقويم';

  @override
  String get patientAppTurnAgain => 'نداء ثانٍ';

  @override
  String patientAppTurnAhead({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'أمامك',
      'f': 'أمامها',
      'other': 'أمامه',
    });
    return '$_temp0';
  }

  @override
  String get patientAppTurnAheadLater => 'يظهر عدد من ينتظر قبلك بعد وصولك.';

  @override
  String patientAppTurnBegins({required String doctor, required String time}) {
    return 'يبدأ $doctor $time. يتحرك الدور بعدها.';
  }

  @override
  String get patientAppTurnCalled => 'نودي عليك';

  @override
  String patientAppTurnCalledAt({required String times}) {
    return 'نودي $times';
  }

  @override
  String get patientAppTurnExpected => 'الوقت المتوقع';

  @override
  String get patientAppTurnFresh => 'حُدّث الآن · الوقت تقدير وقد يتغير';

  @override
  String patientAppTurnGo({required String room}) {
    return 'تفضّل إلى $room';
  }

  @override
  String get patientAppTurnInside => 'عند الطبيب';

  @override
  String patientAppTurnLate({required String doctor, required String minutes}) {
    return 'تأخر $doctor $minutes';
  }

  @override
  String patientAppTurnLateReason({required String reason}) {
    String _temp0 = intl.Intl.selectLogic(reason, {
      'lateStart': 'بدأ الدوام متأخرًا.',
      'emergency': 'الطبيب في حالة طارئة.',
      'longVisit': 'زيارة تطول أكثر من المعتاد.',
      'other': '',
    });
    return '$_temp0';
  }

  @override
  String patientAppTurnLateSome({required String doctor}) {
    return 'تأخر $doctor';
  }

  @override
  String get patientAppTurnLateText => 'عدّلنا الوقت المتوقع ووقت انطلاقك.';

  @override
  String patientAppTurnLeaveBy({
    required String minutes,
    required String time,
  }) {
    return 'انطلق نحو $time إن كان الطريق $minutes';
  }

  @override
  String patientAppTurnMine({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'رقمك',
      'f': 'رقمها',
      'other': 'رقمه',
    });
    return '$_temp0';
  }

  @override
  String get patientAppTurnMoving => 'الدور يتحرك';

  @override
  String patientAppTurnNearNone({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'لم يبقَ أحد أمامك.',
      'f': 'لم يبقَ أحد أمامها.',
      'other': 'لم يبقَ أحد أمامه.',
    });
    return '$_temp0';
  }

  @override
  String patientAppTurnNearText({required num count, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'بقي أمامك',
      'f': 'بقي أمامها',
      'other': 'بقي أمامه',
    });
    String _temp1 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مريض',
      many: '$count مريضًا',
      few: '$count مرضى',
      two: 'مريضان',
      one: 'مريض واحد',
      zero: 'لا أحد',
    );
    return '$_temp0 $_temp1.';
  }

  @override
  String patientAppTurnNearTitle({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'اقترب دورك',
      'f': 'اقترب دورها',
      'other': 'اقترب دوره',
    });
    return '$_temp0';
  }

  @override
  String get patientAppTurnNotStarted => 'لم يبدأ';

  @override
  String get patientAppTurnNotStartedYet => 'لم يبدأ الدور';

  @override
  String get patientAppTurnNow => 'الآن';

  @override
  String patientAppTurnNumber({required String number}) {
    return 'رقم $number';
  }

  @override
  String patientAppTurnOf({required String name}) {
    return 'دور $name';
  }

  @override
  String get patientAppTurnOffTitle => 'أُلغي الموعد';

  @override
  String patientAppTurnPassed({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'مرّ دورك',
      'f': 'مرّ دورها',
      'other': 'مرّ دوره',
    });
    return '$_temp0';
  }

  @override
  String patientAppTurnReadAt({required String time}) {
    return 'آخر تحديث $time · الوقت تقدير وقد يتغير';
  }

  @override
  String get patientAppTurnSilentText =>
      'أبقِ هذه الشاشة أمامك، أو عد إليها كل قليل.';

  @override
  String get patientAppTurnSilentTitle => 'هذا الهاتف لا يرن حين يقترب الدور';

  @override
  String get patientAppTurnStaleBand =>
      'لا اتصال. قد يكون الدور تقدّم. اتصل بالعيادة إن كنت قريبًا من موعدك.';

  @override
  String get patientAppTurnStopped => 'متوقف مؤقتًا';

  @override
  String patientAppTurnThen({required String first, required String next}) {
    return '$first ثم $next';
  }

  @override
  String patientAppTurnTime({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'موعدك',
      'f': 'موعدها',
      'other': 'موعده',
    });
    return '$_temp0';
  }

  @override
  String get patientAppTurnTitle => 'الدور';

  @override
  String patientAppTurnToday({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'دورك اليوم',
      'f': 'دور $name',
      'other': 'دور $name',
    });
    return '$_temp0';
  }

  @override
  String get patientAppTypeCode => 'اكتب الرمز';

  @override
  String get patientAppTypeNoFit => 'لا يتسع لها هذا الوقت، فنعرض أوقاتًا أخرى';

  @override
  String get patientAppTypesNone =>
      'لا حجز من التطبيق عند هذا الطبيب الآن. اتصل بالعيادة.';

  @override
  String get patientAppUnansweredText =>
      'لم يُحجز الموعد. اختر وقتًا آخر أو اتصل بها.';

  @override
  String get patientAppUnansweredTitle => 'لم تردّ العيادة في الوقت';

  @override
  String get patientAppUnavailableText =>
      'لا نستطيع تأكيد هذا الموعد من التطبيق الآن.';

  @override
  String get patientAppUnavailableTitle => 'اتصل بالعيادة قبل أن تذهب';

  @override
  String get patientAppUnderstood => 'فهمت';

  @override
  String get patientAppUndo => 'تراجع';

  @override
  String patientAppUndoneText({required String number}) {
    return 'أُلغي تسجيل وصولك وبقي رقمك $number. إن كنت هنا فأخبر الاستقبال، فهو يسجّلك.';
  }

  @override
  String get patientAppUndoneTextTime =>
      'أُلغي تسجيل وصولك. إن كنت هنا فأخبر الاستقبال، فهو يسجّلك.';

  @override
  String get patientAppUndoneTitle => 'لم يجدك الاستقبال في القاعة';

  @override
  String get patientAppUnlink => 'أزل الربط';

  @override
  String get patientAppUnlinkShort => 'إزالة';

  @override
  String patientAppUnlinkText({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'تختفي أوراقك من هذا الهاتف، ويبقى ملفك عند العيادة كما هو.',
      'f': 'تختفي أوراق $name من هذا الهاتف، ويبقى ملفها عند العيادة كما هو.',
      'other':
          'تختفي أوراق $name من هذا الهاتف، ويبقى ملفه عند العيادة كما هو.',
    });
    return '$_temp0';
  }

  @override
  String patientAppUnlinkTitle({required String clinic}) {
    return 'تزيل ربط $clinic؟';
  }

  @override
  String patientAppUntilWhen({
    required String date,
    required String day,
    required String time,
    required String weekday,
  }) {
    String _temp0 = intl.Intl.selectLogic(day, {
      'today': '$time اليوم',
      'tomorrow': '$time غدًا',
      'other': '$time يوم $weekday $date',
    });
    return '$_temp0';
  }

  @override
  String get patientAppUpdateNow => 'حدّث الآن';

  @override
  String get patientAppUpdateText => 'هذه النسخة قديمة ولم تعد تتصل بالعيادات.';

  @override
  String get patientAppUpdateTitle => 'حدّث التطبيق';

  @override
  String get patientAppVerified => 'طبيب موثّق';

  @override
  String patientAppViewerAtClinic({required String date}) {
    return 'وافقت في العيادة يوم $date';
  }

  @override
  String patientAppViewerByPhone({required String date}) {
    return 'وافقت من هاتفك يوم $date';
  }

  @override
  String get patientAppViewerEnd => 'أنهِ';

  @override
  String get patientAppViewerEndConfirm => 'أغلقه الآن';

  @override
  String get patientAppViewerEndText =>
      'يُغلق حالًا. يظهر في الحساب الآخر أن الملف مغلق، ولا يُذكر أنك أغلقته ولا متى.';

  @override
  String patientAppViewerEndTitle({required String name}) {
    return 'تغلق ملفك عن $name؟';
  }

  @override
  String patientAppViewerUnnamed({required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'child': 'من جعلك من أولاده',
      'parent': 'من جعلك من والديه',
      'spouse': 'من جعلك شريك حياته',
      'sibling': 'من جعلك من إخوته',
      'other': 'من جعلك من أقاربه',
    });
    return '$_temp0';
  }

  @override
  String get patientAppViewersAdd => 'أضف شخصًا';

  @override
  String get patientAppViewersGive => 'أعطِ رمزًا';

  @override
  String get patientAppViewersNone => 'لا أحد غيرك يرى ملفك';

  @override
  String get patientAppViewersNoneText =>
      'إن أردت أن يتابع أحد من عائلتك أوراقك، أعطه رمزًا.';

  @override
  String get patientAppViewersOnly => 'لا يرى ملفك أحد غيرهم من عائلتك.';

  @override
  String get patientAppViewersTitle => 'من يرى ملفي من عائلتي';

  @override
  String patientAppVisitOver({required String name, required String who}) {
    String _temp0 = intl.Intl.selectLogic(who, {
      'self': 'انتهت زيارتك',
      'f': 'انتهت زيارة $name',
      'other': 'انتهت زيارة $name',
    });
    return '$_temp0';
  }

  @override
  String get patientAppVisitOverPapers =>
      'أصدرت العيادة أوراقًا من هذه الزيارة.';

  @override
  String get patientAppVisitOverText =>
      'إن أصدرت العيادة أوراقًا تجدها في «ملفي».';

  @override
  String patientAppVisitPapers({required num count}) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ورقة من هذه الزيارة',
      many: '$count ورقة من هذه الزيارة',
      few: '$count أوراق من هذه الزيارة',
      two: 'ورقتان من هذه الزيارة',
      one: 'ورقة واحدة من هذه الزيارة',
      zero: '$count ورقة من هذه الزيارة',
    );
    return '$_temp0';
  }

  @override
  String get patientAppVisitPapersTitle => 'أوراق هذه الزيارة';

  @override
  String patientAppWeekday({required String day}) {
    String _temp0 = intl.Intl.selectLogic(day, {
      'mon': 'الاثنين',
      'tue': 'الثلاثاء',
      'wed': 'الأربعاء',
      'thu': 'الخميس',
      'fri': 'الجمعة',
      'sat': 'السبت',
      'other': 'الأحد',
    });
    return '$_temp0';
  }

  @override
  String get patientAppWelcomeBook => 'احجز لك ولعائلتك';

  @override
  String get patientAppWelcomeBookText => 'من هاتف واحد';

  @override
  String get patientAppWelcomeBrowse => 'تصفّح الأطباء دون حساب';

  @override
  String get patientAppWelcomePapers => 'وصفاتك وتقاريرك معك';

  @override
  String get patientAppWelcomePapersText => 'تصل حين تصدرها العيادة';

  @override
  String get patientAppWelcomeStart => 'ابدأ برقم هاتفك';

  @override
  String get patientAppWelcomeTitle => 'دورك وأوراقك الطبية على هاتفك';

  @override
  String get patientAppWelcomeTurn => 'انتظر في بيتك';

  @override
  String get patientAppWelcomeTurnText => 'يصلك تنبيه حين يقترب دورك';

  @override
  String get patientAppWhoTitle => 'لمن الموعد؟';

  @override
  String get patientAppWithdrawAsk => 'تسحب طلب الموعد؟';

  @override
  String patientAppWithdrawAskText({
    required String doctor,
    required String when,
  }) {
    return '$when مع $doctor. يعود الوقت متاحًا لغيرك.';
  }

  @override
  String get patientAppWithdrawMove => 'اسحب طلب النقل';

  @override
  String get patientAppWithdrawRequest => 'اسحب الطلب';

  @override
  String get patientAppYearNone => 'اكتب السنة من أربع خانات';

  @override
  String get patientFileAdd => 'أضف';

  @override
  String get patientFileAddAllergy => 'أضف حساسية';

  @override
  String get patientFileAddChronic => 'أضف مرضًا';

  @override
  String get patientFileAddMedicine => 'أضف دواء';

  @override
  String get patientFileAll => 'الكل';

  @override
  String patientFileAskAllergies({required String name}) {
    return 'هل عند $name حساسية من دواء أو طعام؟';
  }

  @override
  String patientFileAskBlood({required String name}) {
    return 'ما زمرة دم $name؟';
  }

  @override
  String patientFileAskChronic({required String name}) {
    return 'هل عند $name مرض دائم يتابعه طبيب؟';
  }

  @override
  String patientFileAskMedicines({required String name, required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'هل تأخذ $name دواء بانتظام الآن؟',
      'other': 'هل يأخذ $name دواء بانتظام الآن؟',
    });
    return '$_temp0';
  }

  @override
  String get patientFileBookFollowUp => 'احجز المراجعة';

  @override
  String get patientFileBrokenText => 'وصلت ناقصة فلم نعرضها. جرّب مرة أخرى.';

  @override
  String get patientFileBrokenTitle => 'لم تُفتح الورقة';

  @override
  String get patientFileCallClinic => 'اتصل بالعيادة';

  @override
  String get patientFileCancelledReplacedText =>
      'لا تستعملها. حلّت محلها ورقة أحدث.';

  @override
  String get patientFileCancelledText => 'لا تستعملها.';

  @override
  String get patientFileCancelledTitle => 'ألغت العيادة هذه الورقة';

  @override
  String patientFileClosedAsk({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'اطلب موافقتها',
      'other': 'اطلب موافقته',
    });
    return '$_temp0';
  }

  @override
  String get patientFileClosedOwnText => 'اسأل الاستقبال في عيادتك ليفتحه لك.';

  @override
  String get patientFileClosedOwnTitle => 'ملفك الطبي مغلق';

  @override
  String patientFileClosedText({required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'ترى مواعيدها. أوراقها تُفتح حين توافق هي.',
      'other': 'ترى مواعيده. أوراقه تُفتح حين يوافق هو.',
    });
    return '$_temp0';
  }

  @override
  String patientFileClosedTitle({required String name}) {
    return 'ملف $name الطبي مغلق';
  }

  @override
  String patientFileDay({required String date, required String weekday}) {
    String _temp0 = intl.Intl.selectLogic(weekday, {
      'mon': 'الاثنين',
      'tue': 'الثلاثاء',
      'wed': 'الأربعاء',
      'thu': 'الخميس',
      'fri': 'الجمعة',
      'sat': 'السبت',
      'other': 'الأحد',
    });
    return '$_temp0 $date';
  }

  @override
  String get patientFileDownloadAgain => 'أعد التنزيل';

  @override
  String patientFileEditedBefore({
    required String before,
    required String field,
  }) {
    String _temp0 = intl.Intl.selectLogic(field, {
      'found': 'تغيّر ما وجده الطبيب.',
      'todo': 'تغيّر ما عليك فعله.',
      'other': 'تغيّرت المراجعة.',
    });
    return '$_temp0 كان المكتوب: $before';
  }

  @override
  String patientFileEditedChanged({required String field}) {
    String _temp0 = intl.Intl.selectLogic(field, {
      'found': 'تغيّر ما وجده الطبيب.',
      'todo': 'تغيّر ما عليك فعله.',
      'other': 'تغيّرت المراجعة.',
    });
    return '$_temp0';
  }

  @override
  String patientFileEditedTitle({required String date}) {
    return 'عُدّل يوم $date';
  }

  @override
  String get patientFileEmptyKindText => 'اختر «الكل» لترى بقية الأوراق.';

  @override
  String get patientFileEmptyKindTitle => 'لا أوراق من هذا النوع';

  @override
  String get patientFileEmptyText =>
      'تظهر هنا الوصفات والتقارير حين تصدرها العيادة. ما سبق استعمال العيادة للتطبيق يظهر إن أظهره الطبيب.';

  @override
  String get patientFileEmptyTitle => 'لا أوراق بعد';

  @override
  String get patientFileExampleAllergy => 'مثال: أسبرين';

  @override
  String get patientFileExampleChronic => 'مثال: سكري';

  @override
  String get patientFileExampleMedicine => 'مثال: دواء الضغط';

  @override
  String get patientFileFetching =>
      'ننزّل الورقة ونتأكد أنها كما أصدرتها العيادة.';

  @override
  String get patientFileFindChart => 'اعثر على ملف';

  @override
  String get patientFileGoBack => 'تراجع';

  @override
  String get patientFileGoneText =>
      'لم تعد متاحة على هذا الحساب. اسأل العيادة إن كنت تحتاجها.';

  @override
  String get patientFileGoneTitle => 'لم تعد هذه الورقة ظاهرة';

  @override
  String get patientFileHealthAllergies => 'الحساسية';

  @override
  String get patientFileHealthBlankIntro =>
      'معلومات قليلة تحميك: يراها الطبيب قبل أن يكتب دواء.';

  @override
  String get patientFileHealthBlood => 'زمرة الدم';

  @override
  String get patientFileHealthChronic => 'أمراض مزمنة';

  @override
  String get patientFileHealthDifference =>
      '«لا يوجد» غير «لا أعرف»، والطبيب يرى الفرق.';

  @override
  String get patientFileHealthFull =>
      'لا تتسع القائمة لأكثر من هذا. الباقي يُقال للطبيب.';

  @override
  String get patientFileHealthIntro =>
      'تكتبها مرة واحدة، وتختار أي عيادة تراها.';

  @override
  String get patientFileHealthMedicines => 'أدوية حالية';

  @override
  String get patientFileHealthNeedItem => 'اكتب ما هو، أو اختر جوابًا آخر.';

  @override
  String patientFileHealthNoClinics({required String name}) {
    return 'تظهر هنا عيادات $name بعد أول زيارة.';
  }

  @override
  String get patientFileHealthNone => 'لا يوجد';

  @override
  String get patientFileHealthNotSeen => 'لا تراها';

  @override
  String get patientFileHealthPending =>
      'التعديل محفوظ على هاتفك ويُرسل حين يعود الاتصال.';

  @override
  String get patientFileHealthReadOnly =>
      'كتبها صاحب الملف من حسابه، فتُقرأ هنا ولا تُعدّل.';

  @override
  String get patientFileHealthRefusedText =>
      'لم تقبله العيادات. راجع المعلومات واكتبه من جديد.';

  @override
  String get patientFileHealthRefusedTitle => 'لم يُحفظ آخر تعديل';

  @override
  String get patientFileHealthSeen => 'تراها';

  @override
  String get patientFileHealthTitle => 'معلوماتي الصحية';

  @override
  String get patientFileHealthUnanswered => 'لم تُجب بعد';

  @override
  String get patientFileHealthUnknown => 'لا أعرف';

  @override
  String get patientFileHealthWhoSees => 'من يراها';

  @override
  String get patientFileHealthYes => 'نعم';

  @override
  String get patientFileKindAttachments => 'صور';

  @override
  String get patientFileKindLeaves => 'إجازات';

  @override
  String get patientFileKindPrescriptions => 'وصفات';

  @override
  String get patientFileKindReferrals => 'إحالات';

  @override
  String get patientFileKindReports => 'تقارير';

  @override
  String get patientFileKindSummaries => 'ملخصات';

  @override
  String get patientFileKindTeeth => 'الأسنان';

  @override
  String get patientFileKindsLabel => 'نوع الورقة';

  @override
  String get patientFileListNote =>
      'أوراق كل العيادات في قائمة واحدة، الأحدث أولًا.';

  @override
  String get patientFileLockedText => 'يُقفل بعد خمس دقائق من الخروج.';

  @override
  String get patientFileLockedTitle => 'ملفك مقفل';

  @override
  String patientFileMouthBy({
    required String clinic,
    required String date,
    required String doctor,
  }) {
    return 'كما سجّله الطبيب يوم $date · $doctor · $clinic';
  }

  @override
  String get patientFileMouthFailedText => 'لم يصل الرد من الخادم. ملفك محفوظ.';

  @override
  String get patientFileMouthFailedTitle => 'تعذّر فتح المخطط';

  @override
  String get patientFileMouthFetching => 'يُفتح مخطط الأسنان';

  @override
  String get patientFileMouthGoneTitle => 'لم يعد هذا المخطط متاحًا';

  @override
  String get patientFileMouthHas => 'ما في الفم من قبل';

  @override
  String get patientFileMouthHint => 'اضغط أي سن لتعرف ما فيه وما هو مخطط له.';

  @override
  String patientFileMouthKind({required String kind}) {
    String _temp0 = intl.Intl.selectLogic(kind, {
      'found': 'يحتاج علاجًا',
      'watch': 'نراقبه',
      'has': 'عولج',
      'gone': 'سن غير موجود',
      'plan': 'علاج مخطط له',
      'other': 'قلع مخطط له',
    });
    return '$_temp0';
  }

  @override
  String patientFileMouthLeft({required String to}) {
    String _temp0 = intl.Intl.selectLogic(to, {
      'son': 'يسار ابنك',
      'daughter': 'يسار ابنتك',
      'other': 'يسارك',
    });
    return '$_temp0';
  }

  @override
  String get patientFileMouthNeeds => 'يحتاج متابعة أو علاجًا';

  @override
  String get patientFileMouthNewer => 'أرسل طبيبك نسخة أحدث من هذا المخطط.';

  @override
  String get patientFileMouthNewerOffline =>
      'أرسل طبيبك نسخة أحدث من هذا المخطط. اتصل بالإنترنت لتراها.';

  @override
  String get patientFileMouthNoPlan => 'لا علاج مخطط له الآن.';

  @override
  String get patientFileMouthNote =>
      'هذا ما سُجّل حتى ذلك اليوم. إن كان عندك سؤال فاسأل طبيبك في موعدك القادم.';

  @override
  String get patientFileMouthNothing => 'لا شيء مسجّل على الأسنان.';

  @override
  String get patientFileMouthNothingOn => 'لا شيء مسجّل على هذا السن.';

  @override
  String get patientFileMouthOfflineText =>
      'لم تفتح هذا المخطط من قبل على هذا الهاتف. افتحه مرة مع اتصال، فيبقى محفوظًا عندك.';

  @override
  String get patientFileMouthOfflineTitle => 'يحتاج المخطط اتصالًا';

  @override
  String patientFileMouthPlan({required String what}) {
    return 'مخطط له: $what';
  }

  @override
  String patientFileMouthRight({required String to}) {
    String _temp0 = intl.Intl.selectLogic(to, {
      'son': 'يمين ابنك',
      'daughter': 'يمين ابنتك',
      'other': 'يمينك',
    });
    return '$_temp0';
  }

  @override
  String get patientFileMouthShowNewer => 'اعرض الأحدث';

  @override
  String patientFileMouthTooth({required String number}) {
    return 'السن $number';
  }

  @override
  String get patientFileMouthWhole => 'الفم كله';

  @override
  String get patientFileMouthWithdrawnText =>
      'سحبته العيادة. إن أردت أن تعرف السبب فاسأل طبيبك.';

  @override
  String get patientFileNeedsConnection => 'تحتاج اتصالًا';

  @override
  String get patientFileNoLinkText =>
      'يُنشأ عند أول زيارة، أو اعثر على ملف سابق.';

  @override
  String patientFileNoLinkTitle({required String name}) {
    return 'لا ملف ل$name في أي عيادة';
  }

  @override
  String get patientFileOfflineNote =>
      'الأوراق التي فتحتها من قبل تُقرأ دون اتصال.';

  @override
  String get patientFileOfflinePaperText =>
      'لم تفتحها على هذا الهاتف من قبل. اتصل بالإنترنت لتنزيلها.';

  @override
  String get patientFileOfflinePaperTitle => 'تحتاج الورقة اتصالًا';

  @override
  String patientFileOfflineSaved({required String day, required String when}) {
    String _temp0 = intl.Intl.selectLogic(day, {
      'today': 'اليوم',
      'other': 'يوم',
    });
    return 'لا اتصال. ترى ما حُفظ على هاتفك $_temp0 $when.';
  }

  @override
  String patientFileOpenReplacement({required String kind}) {
    String _temp0 = intl.Intl.selectLogic(kind, {
      'prescription': 'افتح الوصفة الصالحة',
      'other': 'افتح الورقة الصالحة',
    });
    return '$_temp0';
  }

  @override
  String get patientFileOpeningsEmptyText => 'يظهر هنا كل من فتحه في عياداتك.';

  @override
  String get patientFileOpeningsEmptyTitle => 'لم يفتح أحد هذا الملف بعد';

  @override
  String patientFileOpeningsMissing({required String clinics}) {
    return 'لم نصل إلى $clinics، فسجلها ناقص هنا.';
  }

  @override
  String patientFileOpeningsMonth({
    required String month,
    required String year,
  }) {
    String _temp0 = intl.Intl.selectLogic(month, {
      'm1': 'كانون الثاني',
      'm2': 'شباط',
      'm3': 'آذار',
      'm4': 'نيسان',
      'm5': 'أيار',
      'm6': 'حزيران',
      'm7': 'تموز',
      'm8': 'آب',
      'm9': 'أيلول',
      'm10': 'تشرين الأول',
      'm11': 'تشرين الثاني',
      'other': 'كانون الأول',
    });
    return '$_temp0 $year';
  }

  @override
  String get patientFileOpeningsNote =>
      'آخر اثني عشر شهرًا. نذكر الدور لا الاسم. اسأل العيادة إن استغربت فتحًا.';

  @override
  String get patientFileOpeningsOlder => 'اعرض الأقدم';

  @override
  String get patientFileOpeningsTitle => 'من فتح ملفي في العيادة';

  @override
  String patientFilePageLabel({required String page, required String pages}) {
    return 'صورة الورقة، الصفحة $page من $pages';
  }

  @override
  String get patientFilePaperAttachment => 'مرفق من العيادة';

  @override
  String get patientFilePaperLeave => 'إجازة مرضية';

  @override
  String get patientFilePaperPrescription => 'وصفة طبية';

  @override
  String get patientFilePaperReferral => 'إحالة إلى طبيب';

  @override
  String get patientFilePaperReport => 'تقرير طبي';

  @override
  String get patientFilePaperSummary => 'ملخص الزيارة';

  @override
  String patientFilePaperTeeth({required String name, required String to}) {
    String _temp0 = intl.Intl.selectLogic(to, {
      'self': 'مخطط أسناني',
      'unknown': 'مخطط الأسنان',
      'other': 'مخطط أسنان $name',
    });
    return '$_temp0';
  }

  @override
  String get patientFilePaperUnknown => 'حدّث التطبيق لترى هذه الورقة';

  @override
  String patientFilePartClosed({required String clinics}) {
    return 'أوراق $clinics تُفتح بعد موافقة صاحب الملف.';
  }

  @override
  String get patientFilePeopleLabel => 'الأشخاص';

  @override
  String patientFilePharmacyNumber({required String number}) {
    return 'رقم $number';
  }

  @override
  String patientFilePharmacyQuantity({required String quantity}) {
    return 'الكمية $quantity';
  }

  @override
  String patientFilePharmacyTitle({required String name}) {
    return 'وصفة $name';
  }

  @override
  String get patientFilePictureLabel => 'صورة أضافتها العيادة';

  @override
  String patientFileRemoveItem({required String item}) {
    return 'أزل $item';
  }

  @override
  String get patientFileRoleAccountant => 'محاسب';

  @override
  String get patientFileRoleAssistant => 'مساعد طبيب';

  @override
  String get patientFileRoleDoctor => 'طبيب';

  @override
  String get patientFileRoleOwner => 'صاحب العيادة';

  @override
  String get patientFileRoleReception => 'استقبال';

  @override
  String get patientFileRoleSupport => 'دعم شفاء الفني';

  @override
  String get patientFileSave => 'احفظ';

  @override
  String get patientFileSaved => 'حُفظت';

  @override
  String patientFileSavedSent({required String clinics}) {
    return 'حُفظت، وأُرسلت إلى $clinics';
  }

  @override
  String get patientFileShare => 'مشاركة';

  @override
  String get patientFileShareGo => 'اختر أين ترسلها';

  @override
  String get patientFileShareText =>
      'بعد الإرسال لا نستطيع السحب، ويقرأ الورقة كل من تصله.';

  @override
  String patientFileShareTitle({required String kind}) {
    String _temp0 = intl.Intl.selectLogic(kind, {
      'prescription': 'الوصفة',
      'leave': 'الإجازة',
      'report': 'التقرير',
      'referral': 'الإحالة',
      'summary': 'الملخص',
      'other': 'المرفق',
    });
    return 'مشاركة $_temp0 خارج التطبيق؟';
  }

  @override
  String patientFileSharingIntro({required String name}) {
    return 'المعلومات الصحية التي كتبتها عن $name.';
  }

  @override
  String get patientFileSharingNeedsConnection =>
      'تغيير المشاركة يحتاج اتصالًا.';

  @override
  String get patientFileSharingNote =>
      'عند العيادة تظهر «ذكره المريض» حتى يؤكدها طبيب.';

  @override
  String get patientFileSharingTitle => 'من يراها';

  @override
  String get patientFileShowPharmacy => 'أظهرها للصيدلي';

  @override
  String get patientFileSlowText => 'ما زالت العيادة تجهّزها. جرّب بعد قليل.';

  @override
  String get patientFileStayLitNote => 'تبقى الشاشة مضاءة هنا';

  @override
  String get patientFileStopGo => 'أوقف المشاركة';

  @override
  String patientFileStopText({required String name}) {
    return 'لا تصلها تعديلاتك بعد الآن. ما وصلها من قبل يبقى في ملف $name عندها.';
  }

  @override
  String patientFileStopTitle({required String clinic}) {
    return 'توقف المشاركة مع $clinic؟';
  }

  @override
  String get patientFileSummaryFollowUp => 'المراجعة';

  @override
  String get patientFileSummaryFound => 'ما وجده الطبيب';

  @override
  String get patientFileSummaryTodo => 'ما عليك فعله';

  @override
  String get patientFileSupportNote => 'قراءة فقط بطلب من العيادة';

  @override
  String get patientFileTitle => 'ملفي الطبي';

  @override
  String get patientFileUnavailableText =>
      'ترى من أوراقها ما حُفظ على هاتفك فقط.';

  @override
  String get patientFileUnderstood => 'فهمت';

  @override
  String get patientFileUnlock => 'افتح ببصمتك أو قفل هاتفك';

  @override
  String get patientFileUnlockFailed => 'لم يُفتح القفل. جرّب مرة أخرى.';

  @override
  String get patientFileUnlockReason => 'افتح ملفك الطبي';

  @override
  String get patientFileUpdateGo => 'حدّث التطبيق';

  @override
  String get patientFileUpdateText =>
      'نسخة التطبيق على هاتفك أقدم من أن تعرض هذا النوع من الأوراق. بقية ملفك تعمل كالمعتاد.';

  @override
  String get patientFileWhoOpened => 'من فتحه؟';

  @override
  String get patientFileWithdrawnText =>
      'سحبتها العيادة. اسألها إن كنت تحتاجها.';

  @override
  String get patientFileZoomHint => 'قرّب بإصبعين.';

  @override
  String get patientPlanAccepted => 'قبلته';

  @override
  String patientPlanAnswerFor({required String treatment}) {
    return 'ردك على $treatment';
  }

  @override
  String get patientPlanArrivedOver =>
      'ما غيّرته بعده لم يصل إلى العيادة، ولم يعد تغييره ممكنًا من هنا. اتصل بها.';

  @override
  String get patientPlanArrivedText =>
      'ما غيّرته بعده لم يصل إلى العيادة. راجعه ثم أرسله.';

  @override
  String get patientPlanArrivedTitle => 'وصل ردك الأول دون تعديلك';

  @override
  String get patientPlanAskNote =>
      'الأسعار بعملتها كما كتبتها العيادة. عندك سؤال؟ اسأل طبيبك قبل أن ترد.';

  @override
  String get patientPlanBackToEdit => 'ارجع وعدّل';

  @override
  String get patientPlanBandAgain => 'هذا أحدث عرض من طبيبك.';

  @override
  String get patientPlanBandAgainAccepted =>
      'هذا أحدث عرض من طبيبك. ما قبلته من قبل باقٍ بسعره، ونسألك عن الباقي فقط.';

  @override
  String get patientPlanBandCallClinic =>
      'لا يصل الرد إلى العيادة من التطبيق الآن. اتصل بها لترد على الخطة.';

  @override
  String get patientPlanBandChanging =>
      'غيّر ما تريد ثم أرسل. لا يتغير شيء قبل أن ترسل.';

  @override
  String patientPlanBandChild({
    required String age,
    required String name,
    required String sex,
  }) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'أنت ترد عن $name لأنها دون $age سنة.',
      'other': 'أنت ترد عن $name لأنه دون $age سنة.',
    });
    return '$_temp0';
  }

  @override
  String get patientPlanBandCompleted => 'انتهى العمل في هذه الخطة.';

  @override
  String patientPlanBandExpired({required String date}) {
    return 'انتهى هذا العرض يوم $date، فلم يعد يمكن قبوله. اطلب من العيادة عرضًا جديدًا إن كنت تريد العلاج.';
  }

  @override
  String patientPlanBandGuardianChild({
    required String name,
    required String sex,
  }) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f':
          'تقرأ خطة $name هنا. الرد عليها لأحد والديها: من هاتفه، أو في العيادة.',
      'other':
          'تقرأ خطة $name هنا. الرد عليها لأحد والديه: من هاتفه، أو في العيادة.',
    });
    return '$_temp0';
  }

  @override
  String patientPlanBandGuardianSelf({required String age}) {
    return 'تقرأ خطتك هنا، ويرد عليها ولي أمرك: في العيادة، أو من هاتفه إن كان يرى ملفك. إن أتممت $age سنة فأعطِ العيادة تاريخ ميلادك لترد بنفسك.';
  }

  @override
  String get patientPlanBandKept =>
      'هذا أحدث ما في خطتك. اختياراتك باقية لما لم يتغيّر، لكنها لم تُرسل. راجع ما تغيّر.';

  @override
  String get patientPlanBandKeptUnsure =>
      'هذا أحدث ما في خطتك. اختياراتك باقية لما لم يتغيّر. راجع ما تغيّر ثم أرسلها.';

  @override
  String get patientPlanBandNewer =>
      'غيّرت العيادة هذا العرض، فلم يعد يمكن الرد عليه. اطلب العرض الجديد من العيادة.';

  @override
  String patientPlanBandOther({required String name, required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'f': 'هذه خطة $name. تقرؤها، والرد عليها لها وحدها من هاتفها.',
      'other': 'هذه خطة $name. تقرؤها، والرد عليها له وحده من هاتفه.',
    });
    return '$_temp0';
  }

  @override
  String patientPlanBandPartExpired({required String date}) {
    return 'انتهى عرض ما لم تقبله يوم $date. اطلب من العيادة عرضًا جديدًا إن كنت تريده.';
  }

  @override
  String get patientPlanBandSent =>
      'وصل ردك إلى العيادة. يمكنك تغييره ما دام العلاج لم يُنجز ولم يدخل في فاتورة.';

  @override
  String get patientPlanBandSentOver =>
      'وصل ردك إلى العيادة. لتغييره الآن اتصل بها.';

  @override
  String get patientPlanBandStopped => 'أوقفت العيادة هذه الخطة.';

  @override
  String get patientPlanBandStoppedDone =>
      'أوقفت العيادة هذه الخطة. ما أُنجز منها باقٍ هنا.';

  @override
  String get patientPlanBandUnproven =>
      'تقرأ الخطة الآن. لترد عليها أثبت أن هذا الرقم معك برمز ترسله من واتساب.';

  @override
  String patientPlanBeforeDiscount({required String price}) {
    return 'قبل الحسم $price';
  }

  @override
  String patientPlanBookedAt({required String date, required String time}) {
    return 'موعده يوم $date الساعة $time';
  }

  @override
  String get patientPlanCallClinic => 'اتصل بالعيادة';

  @override
  String get patientPlanCancelled => 'أُلغي';

  @override
  String get patientPlanChange => 'غيّر ردي';

  @override
  String patientPlanChangeFor({required String treatment}) {
    return 'غيّر ردك على $treatment';
  }

  @override
  String get patientPlanCharged => 'حُسب في فاتورة';

  @override
  String get patientPlanChoice => 'لهذا المكان أكثر من حل.';

  @override
  String get patientPlanChoiceAsk =>
      'لهذا المكان أكثر من حل. اختر واحدًا، أو اسأل طبيبك.';

  @override
  String patientPlanChosen({required String answer}) {
    return 'اخترت: $answer';
  }

  @override
  String get patientPlanConsentKind => 'موافقات';

  @override
  String get patientPlanConsentPaper => 'موافقة على علاج';

  @override
  String get patientPlanDeclined => 'لم تقبله';

  @override
  String get patientPlanDone => 'أُنجز';

  @override
  String patientPlanDoneOn({required String date}) {
    return 'أُنجز $date';
  }

  @override
  String get patientPlanExpiredItem => 'انتهى عرضه';

  @override
  String get patientPlanFailed =>
      'لم يؤكد الخادم وصول ردك. أعد الإرسال، ولن يصل مرتين.';

  @override
  String get patientPlanFailedText => 'لم نستطع فتحها الآن. ملفك محفوظ.';

  @override
  String get patientPlanFailedTitle => 'تعذّر فتح الخطة';

  @override
  String get patientPlanFetching => 'تُفتح خطة العلاج';

  @override
  String get patientPlanFootHint =>
      'رد على ما تريد. ما تتركه يبقى معروضًا عليك.';

  @override
  String patientPlanFootTold({required String all, required String told}) {
    return 'رددت على $told من $all، ولم تُرسل بعد';
  }

  @override
  String get patientPlanFootUnsure => 'لم نتأكد أن ردك وصل. راجعه وأعد إرساله.';

  @override
  String get patientPlanFootUnsureOffline =>
      'لم نتأكد أن ردك وصل. أعد إرساله حين يعود الاتصال.';

  @override
  String get patientPlanGoneTitle => 'لم تعد هذه الخطة متاحة';

  @override
  String get patientPlanKind => 'خطط العلاج';

  @override
  String patientPlanLastBooked({required String date, required String time}) {
    return 'موعدك $date الساعة $time يبقى محجوزًا. اتصل بالعيادة إن أردت إلغاءه.';
  }

  @override
  String patientPlanLastBookedFor({
    required String date,
    required String time,
  }) {
    return 'الموعد يوم $date الساعة $time يبقى محجوزًا. اتصل بالعيادة إن أردت إلغاءه.';
  }

  @override
  String patientPlanLastFor({required String name}) {
    return 'ترد عن $name.';
  }

  @override
  String get patientPlanLastLater => 'لم تقرر بعد';

  @override
  String patientPlanLastLaterUntil({required String date}) {
    return 'يبقى معروضًا عليك حتى $date.';
  }

  @override
  String get patientPlanLastNo => 'لا تريد';

  @override
  String get patientPlanLastNoConsent =>
      'ليس هذا موافقة على إجراء العلاج. تسألك العيادة عنها قبل البدء.';

  @override
  String get patientPlanLastNothingBooked => 'لا يُحجز موعد.';

  @override
  String get patientPlanLastNothingNewBooked => 'لا يُحجز موعد جديد.';

  @override
  String get patientPlanLastNothingPaid => 'لا يُدفع شيء الآن.';

  @override
  String get patientPlanLastTitle => 'راجع ردك';

  @override
  String get patientPlanLastYes => 'تقبل';

  @override
  String get patientPlanLastYesFor => 'تقبل له';

  @override
  String get patientPlanLastYesForHer => 'تقبل لها';

  @override
  String get patientPlanLeaveAsIs => 'اترك ردي كما كان';

  @override
  String get patientPlanLockFailed =>
      'لم يُفتح القفل، فلم يُرسل ردك. اختياراتك باقية.';

  @override
  String get patientPlanLockGo => 'أكّد ببصمتك أو قفل هاتفك';

  @override
  String get patientPlanLockHead => 'نتأكد أنك أنت';

  @override
  String get patientPlanLockReason => 'أكّد ردك على خطة العلاج';

  @override
  String get patientPlanLockText =>
      'طلبتَ قفل ملفك الطبي، فنسألك مرة أخرى قبل إرسال ردك. لم يُرسل شيء بعد.';

  @override
  String get patientPlanLockTitle => 'تأكيد ردك';

  @override
  String get patientPlanLost =>
      'انقطع الاتصال، ولم نتأكد أن ردك وصل. أعد الإرسال، ولن يصل مرتين.';

  @override
  String get patientPlanMarkExpired => 'انتهى العرض';

  @override
  String get patientPlanMarkNew => 'جديد';

  @override
  String patientPlanMarkPrice({required String now, required String was}) {
    return 'كان $was، صار $now';
  }

  @override
  String get patientPlanMarkWaits => 'تنتظر ردك';

  @override
  String get patientPlanNo => 'لا أريده';

  @override
  String get patientPlanNoneOfMany => 'لا أريد أيًّا منها';

  @override
  String get patientPlanNoneOfTwo => 'لا أريد أيًّا منهما';

  @override
  String get patientPlanOfflineKept => 'اختياراتك باقية هنا ولم تُرسل.';

  @override
  String get patientPlanOfflineSuffix => 'الرد يحتاج اتصالًا.';

  @override
  String get patientPlanOfflineText =>
      'لم تفتح هذه الخطة من قبل على هذا الهاتف. افتحها مرة مع اتصال، فتبقى محفوظة عندك.';

  @override
  String get patientPlanOfflineTitle => 'تحتاج الخطة اتصالًا';

  @override
  String patientPlanPhaseNamed({required String name, required String phase}) {
    return '$phase: $name';
  }

  @override
  String patientPlanPhaseNth({required String nth, required String number}) {
    String _temp0 = intl.Intl.selectLogic(nth, {
      'p1': 'الأولى',
      'p2': 'الثانية',
      'p3': 'الثالثة',
      'p4': 'الرابعة',
      'p5': 'الخامسة',
      'p6': 'السادسة',
      'p7': 'السابعة',
      'p8': 'الثامنة',
      'p9': 'التاسعة',
      'p10': 'العاشرة',
      'other': '$number',
    });
    return 'المرحلة $_temp0';
  }

  @override
  String get patientPlanPricesNote => 'الأسعار بعملتها كما كتبتها العيادة.';

  @override
  String get patientPlanRecommended => 'يقترحه الطبيب';

  @override
  String get patientPlanRefusedChanged =>
      'أرسل طبيبك عرضًا أحدث وأنت تقرأ هذا. نُبقي اختياراتك لما لم يتغيّر، فراجعها ثم أرسلها.';

  @override
  String get patientPlanRefusedCharged =>
      'حُسب علاج مما رددت عليه في فاتورة، فلم يعد يمكن تغيير الرد عليه هنا. نُبقي بقية اختياراتك، فراجعها ثم أرسلها.';

  @override
  String get patientPlanRefusedClinic =>
      'لا تستطيع العيادة أن تأخذ ردك من التطبيق الآن. اتصل بها لترد على الخطة.';

  @override
  String get patientPlanRefusedDone =>
      'أُنجز علاج مما رددت عليه وأنت تقرأ. نُبقي اختياراتك لما لم يتغيّر، فراجعها ثم أرسلها.';

  @override
  String patientPlanRefusedExpired({required String date}) {
    return 'انتهى هذا العرض يوم $date قبل أن ترسل ردك. اطلب من العيادة عرضًا جديدًا إن كنت تريد العلاج.';
  }

  @override
  String get patientPlanRefusedNewer =>
      'غيّرت العيادة هذا العرض وأنت تقرأ، فلم يعد يمكن الرد عليه. اطلب العرض الجديد من العيادة.';

  @override
  String get patientPlanRefusedReader =>
      'لم يعد الرد على هذه الخطة ممكنًا من هذا الحساب. افتح الخطة لترى السبب.';

  @override
  String get patientPlanRefusedStale =>
      'سُجّل رد آخر على هذه الخطة وأنت تقرأ. نُبقي اختياراتك لما لم يتغيّر، فراجعها ثم أرسلها.';

  @override
  String get patientPlanRefusedStopped => 'أوقفت العيادة هذه الخطة وأنت تقرأ.';

  @override
  String get patientPlanRefusedTitle => 'لم يُرسل ردك';

  @override
  String patientPlanRestValidUntil({required String date}) {
    return 'ما لم تقبله بعد صالح حتى $date';
  }

  @override
  String get patientPlanReview => 'راجع ردك وأرسله';

  @override
  String get patientPlanSend => 'أؤكد ردي';

  @override
  String get patientPlanSendAgain => 'أعد الإرسال';

  @override
  String patientPlanSentBooked({required String date, required String time}) {
    return 'الموعد يوم $date الساعة $time ما زال محجوزًا. اتصل بالعيادة إن أردت إلغاءه.';
  }

  @override
  String get patientPlanSentNone =>
      'لم تقبل أي علاج، فلن يبدأ شيء. يمكنك أن تغيّر ردك قبل آخر يوم في العرض.';

  @override
  String patientPlanSentOpen({required String date}) {
    return 'لم تقبل شيئًا بعد. ما لم تقرره يبقى معروضًا عليك حتى $date.';
  }

  @override
  String get patientPlanSentRest =>
      'ما لم تقبله لن يبدأ. يمكنك أن تغيّر ردك قبل آخر يوم في العرض.';

  @override
  String patientPlanSentRestOpen({required String date}) {
    return 'ما لم تقرره يبقى معروضًا عليك حتى $date.';
  }

  @override
  String get patientPlanSentSome =>
      'ردك لا يحجز موعدًا ولا يدفع شيئًا. لتحجز اتصل بالعيادة، أو انتظر اتصالها.';

  @override
  String get patientPlanSentTitle => 'وصل ردك إلى العيادة';

  @override
  String get patientPlanShowChange => 'راجع ما غيّرته';

  @override
  String get patientPlanShowNewest => 'اعرض الأحدث';

  @override
  String get patientPlanShowPlan => 'اعرض الخطة';

  @override
  String get patientPlanSumAccepted => 'ما قبلته';

  @override
  String get patientPlanSumAccepting => 'ما تقبله';

  @override
  String get patientPlanSumDone => 'مجموع ما أُنجز';

  @override
  String get patientPlanSumExpired => 'ما انتهى عرضه';

  @override
  String get patientPlanSumLast => 'مجموع ما تقبله';

  @override
  String get patientPlanSumLastNow => 'مجموع ما تقبله الآن';

  @override
  String get patientPlanSumNote => 'محسوب فيه الحل الذي يقترحه الطبيب.';

  @override
  String get patientPlanSumPlan => 'مجموع الخطة';

  @override
  String get patientPlanSumTaken => 'ما قبلته أو أُنجز';

  @override
  String get patientPlanSumTakenWithNow =>
      'ما قبلته من قبل أو أُنجز، مع ما تقبله الآن';

  @override
  String get patientPlanSumWaiting => 'ما لم تقرره بعد';

  @override
  String get patientPlanSumWithNow => 'ما قبلته من قبل مع ما تقبله الآن';

  @override
  String patientPlanTeeth({required String numbers}) {
    return 'الأسنان $numbers';
  }

  @override
  String patientPlanTitle({required String name, required String to}) {
    String _temp0 = intl.Intl.selectLogic(to, {
      'other': 'خطة علاج $name',
      'self': 'خطة العلاج',
    });
    return '$_temp0';
  }

  @override
  String get patientPlanTooMany =>
      'أرسلت مرات كثيرة. انتظر قليلًا ثم أعد الإرسال.';

  @override
  String patientPlanTooth({required String number}) {
    return 'السن $number';
  }

  @override
  String get patientPlanUnsent =>
      'لا اتصال، فلم يُرسل ردك. أعد الإرسال حين يعود الاتصال.';

  @override
  String patientPlanValidUntil({required String date}) {
    return 'صالحة حتى $date';
  }

  @override
  String get patientPlanWithdrawnText =>
      'سحبتها العيادة. إن أردت أن تعرف السبب فاسأل طبيبك.';

  @override
  String get patientPlanYes => 'أقبل';

  @override
  String get patientPlanYesChoice => 'أختار هذا';
}
