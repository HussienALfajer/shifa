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
    return '$_temp0$_temp1 $date · $time';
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
  String get patientAppLicencesNote =>
      'القائمة الكاملة تُولَّد من مكونات التطبيق.';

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
  String get patientAppOfflineBand => 'لا اتصال. ما تراه محفوظ على هاتفك.';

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
}
