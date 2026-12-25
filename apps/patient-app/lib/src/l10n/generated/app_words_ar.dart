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
  String get patientAppAppointmentAskConfirm => 'أكّد حضورك';

  @override
  String get patientAppAppointmentCancelled => 'ملغى';

  @override
  String get patientAppAppointmentConfirmed => 'أكّدت الحضور';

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
  String get patientAppBack => 'رجوع';

  @override
  String get patientAppContactUs => 'اتصل بنا';

  @override
  String get patientAppEndedText =>
      'خرج هذا الهاتف من حسابك، ومحونا منه أوراقك.';

  @override
  String patientAppErrorSupport({required String code}) {
    return 'إن تكرر، أعطِ هذا الرقم للدعم: $code';
  }

  @override
  String get patientAppErrorText => 'جرّب مرة أخرى.';

  @override
  String get patientAppErrorTitle => 'حدث خطأ';

  @override
  String patientAppExpiredText({required String days}) {
    return 'لم تفتح التطبيق منذ $days يومًا، فأخرجناك حمايةً لأوراقك.';
  }

  @override
  String get patientAppExpiredTitle => 'ادخل من جديد';

  @override
  String get patientAppGoHome => 'إلى الرئيسية';

  @override
  String get patientAppInboxOpen => 'افتح الإشعارات';

  @override
  String get patientAppInboxTitle => 'الإشعارات';

  @override
  String get patientAppLicencesAll => 'كل المكونات';

  @override
  String get patientAppLicencesTitle => 'رخص البرامج';

  @override
  String get patientAppLoading => 'جارٍ التحميل';

  @override
  String patientAppMaintenanceText({required String time}) {
    return 'نعمل على صيانة حتى $time. مواعيدك في العيادة كما هي.';
  }

  @override
  String get patientAppMaintenanceTitle => 'نعود بعد قليل';

  @override
  String get patientAppName => 'شفاء';

  @override
  String get patientAppNotFoundText => 'ربما تغيّر مكانها. ابدأ من الرئيسية.';

  @override
  String get patientAppNotFoundTitle => 'لم نجد هذه الصفحة';

  @override
  String get patientAppNotYetText => 'يصل في نسخة قادمة من التطبيق.';

  @override
  String get patientAppNotYetTitle => 'هذا القسم لم يجهز بعد';

  @override
  String get patientAppNotificationsNotYetText =>
      'تصل الإشعارات في نسخة قادمة من التطبيق.';

  @override
  String get patientAppOfflineBand => 'لا اتصال بالإنترنت.';

  @override
  String get patientAppOpenSaved => 'افتح المحفوظ على هاتفي';

  @override
  String get patientAppOpenSavedAppointments => 'افتح مواعيدي المحفوظة';

  @override
  String get patientAppOpenSite => 'افتح الموقع';

  @override
  String get patientAppOpeningLabel => 'يفتح التطبيق';

  @override
  String get patientAppPhoneOldText =>
      'تستطيع الحجز ومتابعة موعدك من موقع العيادة.';

  @override
  String get patientAppPhoneOldTitle => 'هاتفك لا يشغّل هذه النسخة';

  @override
  String get patientAppRetry => 'أعد المحاولة';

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
  String get patientAppSignInWithPhone => 'ادخل برقم هاتفك';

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
  String get patientAppUpdateNow => 'حدّث الآن';

  @override
  String get patientAppUpdateText => 'هذه النسخة قديمة ولم تعد تتصل بالعيادات.';

  @override
  String get patientAppUpdateTitle => 'حدّث التطبيق';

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
  String patientFileAskChronic({required String name}) {
    return 'هل عند $name مرض دائم يتابعه طبيب؟';
  }

  @override
  String patientFileAskMedicines({required String name, required String sex}) {
    String _temp0 = intl.Intl.selectLogic(sex, {
      'female': 'هل تأخذ $name دواء بانتظام الآن؟',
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
      'female': 'اطلب موافقتها',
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
      'female': 'ترى مواعيدها. أوراقها تُفتح حين توافق هي.',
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
  String get patientFileFailedTitle => 'لم نصل إلى ملفك';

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
  String get patientFileGuestText =>
      'تجتمع هنا أوراقك وأوراق عائلتك من كل العيادات.';

  @override
  String get patientFileGuestTitle => 'ادخل لترى ملفك الطبي';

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
  String get patientFileKindsLabel => 'نوع الورقة';

  @override
  String get patientFileListNote =>
      'أوراق كل العيادات في قائمة واحدة، الأحدث أولًا.';

  @override
  String get patientFileLockedText => 'يُقفل بعد خمس دقائق من الخروج.';

  @override
  String get patientFileLockedTitle => 'ملفك مقفل';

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
  String get patientFileOpeningsFailedTitle => 'لم نصل إلى السجل';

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
  String patientFileUnavailableTitle({required String clinics}) {
    return 'لم نصل إلى $clinics';
  }

  @override
  String get patientFileUnderstood => 'فهمت';

  @override
  String get patientFileUnlock => 'افتح ببصمتك أو قفل هاتفك';

  @override
  String get patientFileUnlockFailed => 'لم يُفتح القفل. جرّب مرة أخرى.';

  @override
  String get patientFileUnlockReason => 'افتح ملفك الطبي';

  @override
  String get patientFileWhoOpened => 'من فتحه؟';

  @override
  String get patientFileWithdrawnText =>
      'سحبتها العيادة. اسألها إن كنت تحتاجها.';

  @override
  String get patientFileZoomHint => 'قرّب بإصبعين.';
}
