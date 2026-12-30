import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_words_ar.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppWords
/// returned by `AppWords.of(context)`.
///
/// Applications need to include `AppWords.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'out/app_words.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppWords.localizationsDelegates,
///   supportedLocales: AppWords.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppWords.supportedLocales
/// property.
abstract class AppWords {
  AppWords(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppWords of(BuildContext context) {
    return Localizations.of<AppWords>(context, AppWords)!;
  }

  static const LocalizationsDelegate<AppWords> delegate = _AppWordsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[Locale('ar')];

  /// patientApp.aboutTitle
  ///
  /// In ar, this message translates to:
  /// **'عن التطبيق'**
  String get patientAppAboutTitle;

  /// patientApp.aboutVersion
  ///
  /// In ar, this message translates to:
  /// **'نسخة {version}'**
  String patientAppAboutVersion({required String version});

  /// patientApp.add
  ///
  /// In ar, this message translates to:
  /// **'أضف'**
  String get patientAppAdd;

  /// patientApp.addNoChart
  ///
  /// In ar, this message translates to:
  /// **'تستطيع الحجز له حالًا، حتى بلا ملف في أي عيادة.'**
  String get patientAppAddNoChart;

  /// patientApp.addTitle
  ///
  /// In ar, this message translates to:
  /// **'فرد جديد'**
  String get patientAppAddTitle;

  /// patientApp.addToCalendar
  ///
  /// In ar, this message translates to:
  /// **'أضف إلى تقويم الهاتف'**
  String get patientAppAddToCalendar;

  /// patientApp.afternoon
  ///
  /// In ar, this message translates to:
  /// **'بعد الظهر'**
  String get patientAppAfternoon;

  /// patientApp.age
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {أقل من سنة} one {سنة واحدة} two {سنتان} few {{count} سنوات} many {{count} سنة} other {{count} سنة}}'**
  String patientAppAge({required num count});

  /// patientApp.allTimes
  ///
  /// In ar, this message translates to:
  /// **'كل الأوقات'**
  String get patientAppAllTimes;

  /// patientApp.allow
  ///
  /// In ar, this message translates to:
  /// **'شغّل الإشعارات'**
  String get patientAppAllow;

  /// patientApp.allowText
  ///
  /// In ar, this message translates to:
  /// **'يصلك تذكير قبل الموعد، وتنبيه حين يبقى أمامك {count, plural, zero {{count} مريض} one {مريض واحد} two {مريضان} few {{count} مرضى} many {{count} مريضًا} other {{count} مريض}}، ونداء إلى غرفة الطبيب. لا رسائل دعائية.'**
  String patientAppAllowText({required num count});

  /// patientApp.allowTitle
  ///
  /// In ar, this message translates to:
  /// **'ننبّهك حين يقترب الدور؟'**
  String get patientAppAllowTitle;

  /// patientApp.appointmentAskConfirm
  ///
  /// In ar, this message translates to:
  /// **'أكّد حضورك'**
  String get patientAppAppointmentAskConfirm;

  /// patientApp.appointmentCancelled
  ///
  /// In ar, this message translates to:
  /// **'ملغى'**
  String get patientAppAppointmentCancelled;

  /// patientApp.appointmentConfirmed
  ///
  /// In ar, this message translates to:
  /// **'أكّدت الحضور'**
  String get patientAppAppointmentConfirmed;

  /// patientApp.appointmentGoneText
  ///
  /// In ar, this message translates to:
  /// **'ربما أُزيل ربط العيادة أو صاحب الموعد من عائلتك.'**
  String get patientAppAppointmentGoneText;

  /// patientApp.appointmentGoneTitle
  ///
  /// In ar, this message translates to:
  /// **'لم نجد هذا الموعد'**
  String get patientAppAppointmentGoneTitle;

  /// patientApp.appointmentTitle
  ///
  /// In ar, this message translates to:
  /// **'الموعد'**
  String get patientAppAppointmentTitle;

  /// patientApp.appointmentWaiting
  ///
  /// In ar, this message translates to:
  /// **'بانتظار موافقة العيادة'**
  String get patientAppAppointmentWaiting;

  /// patientApp.appointmentWhen
  ///
  /// In ar, this message translates to:
  /// **'{day, select, today {اليوم } tomorrow {غدًا } other {}}{weekday, select, mon {الاثنين} tue {الثلاثاء} wed {الأربعاء} thu {الخميس} fri {الجمعة} sat {السبت} other {الأحد}} {date} · {time}'**
  String patientAppAppointmentWhen({
    required String date,
    required String day,
    required String time,
    required String weekday,
  });

  /// patientApp.appointmentsEmptyText
  ///
  /// In ar, this message translates to:
  /// **'تظهر هنا مواعيد عائلتك، حتى التي حجزها الاستقبال.'**
  String get patientAppAppointmentsEmptyText;

  /// patientApp.approvalFirstText
  ///
  /// In ar, this message translates to:
  /// **'اسأل الاستقبال، فهو يوافق عليه ويسجّل وصولك.'**
  String get patientAppApprovalFirstText;

  /// patientApp.approvalFirstTitle
  ///
  /// In ar, this message translates to:
  /// **'لم توافق العيادة على الموعد بعد'**
  String get patientAppApprovalFirstTitle;

  /// patientApp.approvalText
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {الوقت محجوز لك حتى ذلك الحين.} f {الوقت محجوز لـ{name} حتى ذلك الحين.} other {الوقت محجوز لـ{name} حتى ذلك الحين.}}'**
  String patientAppApprovalText({required String name, required String who});

  /// patientApp.approvalTitle
  ///
  /// In ar, this message translates to:
  /// **'تردّ العيادة قبل {when}'**
  String patientAppApprovalTitle({required String when});

  /// patientApp.around
  ///
  /// In ar, this message translates to:
  /// **'نحو {time}'**
  String patientAppAround({required String time});

  /// patientApp.arrived
  ///
  /// In ar, this message translates to:
  /// **'وصلتُ إلى العيادة'**
  String get patientAppArrived;

  /// patientApp.arrivedAt
  ///
  /// In ar, this message translates to:
  /// **'سُجّل وصولك'**
  String get patientAppArrivedAt;

  /// patientApp.arrivedText
  ///
  /// In ar, this message translates to:
  /// **'اجلس في قاعة الانتظار. يصلك النداء هنا وعلى الشاشة.'**
  String get patientAppArrivedText;

  /// patientApp.asOfDay
  ///
  /// In ar, this message translates to:
  /// **'كما كان يوم {day} الساعة {time}'**
  String patientAppAsOfDay({required String day, required String time});

  /// patientApp.asOfTime
  ///
  /// In ar, this message translates to:
  /// **'كما كان الساعة {time}'**
  String patientAppAsOfTime({required String time});

  /// patientApp.askConsent
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {اطلب موافقتها} other {اطلب موافقته}}'**
  String patientAppAskConsent({required String sex});

  /// patientApp.back
  ///
  /// In ar, this message translates to:
  /// **'رجوع'**
  String get patientAppBack;

  /// patientApp.backToFamily
  ///
  /// In ar, this message translates to:
  /// **'عُد إلى العائلة'**
  String get patientAppBackToFamily;

  /// patientApp.batteryActivity
  ///
  /// In ar, this message translates to:
  /// **'اختر «استخدام البطارية»، ثم «السماح بالنشاط في الخلفية».'**
  String get patientAppBatteryActivity;

  /// patientApp.batteryApp
  ///
  /// In ar, this message translates to:
  /// **'افتح إعدادات الهاتف، ثم التطبيقات، ثم شفاء.'**
  String get patientAppBatteryApp;

  /// patientApp.batteryAutostart
  ///
  /// In ar, this message translates to:
  /// **'فعّل «التشغيل التلقائي».'**
  String get patientAppBatteryAutostart;

  /// patientApp.batteryBrand
  ///
  /// In ar, this message translates to:
  /// **'نوع الهاتف'**
  String get patientAppBatteryBrand;

  /// patientApp.batteryFree
  ///
  /// In ar, this message translates to:
  /// **'اختر «البطارية»، ثم «غير مقيّد».'**
  String get patientAppBatteryFree;

  /// patientApp.batteryIntro
  ///
  /// In ar, this message translates to:
  /// **'بعض الهواتف توقف التطبيقات لتوفر البطارية فلا يصل النداء.'**
  String get patientAppBatteryIntro;

  /// patientApp.batteryKeep
  ///
  /// In ar, this message translates to:
  /// **'في قائمة التطبيقات المفتوحة اضغط مطولًا على شفاء واقفله.'**
  String get patientAppBatteryKeep;

  /// patientApp.batteryLab
  ///
  /// In ar, this message translates to:
  /// **'افتح إعدادات الهاتف، ثم «البطارية»، وأطفئ توفير الطاقة لتطبيق شفاء.'**
  String get patientAppBatteryLab;

  /// patientApp.batteryLaunch
  ///
  /// In ar, this message translates to:
  /// **'افتح إعدادات الهاتف، ثم «البطارية»، ثم «تشغيل التطبيقات».'**
  String get patientAppBatteryLaunch;

  /// patientApp.batteryLaunchManual
  ///
  /// In ar, this message translates to:
  /// **'أطفئ «الإدارة التلقائية» لشفاء، وفعّل الخيارات الثلاثة.'**
  String get patientAppBatteryLaunchManual;

  /// patientApp.batteryManager
  ///
  /// In ar, this message translates to:
  /// **'افتح تطبيق إدارة الهاتف، ثم «إدارة التشغيل التلقائي»، واسمح لشفاء.'**
  String get patientAppBatteryManager;

  /// patientApp.batteryMayDiffer
  ///
  /// In ar, this message translates to:
  /// **'قد تختلف الكلمات قليلًا حسب نسخة الهاتف.'**
  String get patientAppBatteryMayDiffer;

  /// patientApp.batteryNeverSleep
  ///
  /// In ar, this message translates to:
  /// **'افتح إعدادات الهاتف، ثم «العناية بالبطارية والجهاز»، ثم «البطارية».'**
  String get patientAppBatteryNeverSleep;

  /// patientApp.batteryNeverSleepAdd
  ///
  /// In ar, this message translates to:
  /// **'أضف شفاء إلى «التطبيقات التي لا تدخل وضع السكون أبدًا».'**
  String get patientAppBatteryNeverSleepAdd;

  /// patientApp.batteryNoGoogle
  ///
  /// In ar, this message translates to:
  /// **'هواتف Huawei التي بلا خدمات Google لا تصلها إشعاراتنا. يصلك التذكير على واتساب.'**
  String get patientAppBatteryNoGoogle;

  /// patientApp.batteryOpen
  ///
  /// In ar, this message translates to:
  /// **'افتح إعدادات التطبيق'**
  String get patientAppBatteryOpen;

  /// patientApp.batteryOther
  ///
  /// In ar, this message translates to:
  /// **'غير ذلك'**
  String get patientAppBatteryOther;

  /// patientApp.batterySaverFree
  ///
  /// In ar, this message translates to:
  /// **'اختر «توفير البطارية»، ثم «بلا قيود».'**
  String get patientAppBatterySaverFree;

  /// patientApp.batteryStopsTitle
  ///
  /// In ar, this message translates to:
  /// **'هاتفك يوقف التطبيق'**
  String get patientAppBatteryStopsTitle;

  /// patientApp.batteryTitle
  ///
  /// In ar, this message translates to:
  /// **'دليل البطارية'**
  String get patientAppBatteryTitle;

  /// patientApp.birthDate
  ///
  /// In ar, this message translates to:
  /// **'تاريخ الميلاد'**
  String get patientAppBirthDate;

  /// patientApp.birthDateExample
  ///
  /// In ar, this message translates to:
  /// **'يوم/شهر/سنة'**
  String get patientAppBirthDateExample;

  /// patientApp.birthDateMissing
  ///
  /// In ar, this message translates to:
  /// **'اكتب تاريخ الميلاد'**
  String get patientAppBirthDateMissing;

  /// patientApp.birthDateWrong
  ///
  /// In ar, this message translates to:
  /// **'هذا التاريخ غير موجود. اكتبه يوم/شهر/سنة'**
  String get patientAppBirthDateWrong;

  /// patientApp.birthIntro
  ///
  /// In ar, this message translates to:
  /// **'على هذا الرقم حساب من هاتف آخر. لنتأكد أنك صاحبه، اكتب سنة ميلادك.'**
  String get patientAppBirthIntro;

  /// patientApp.birthIntroFamily
  ///
  /// In ar, this message translates to:
  /// **'على هذا الرقم حساب من هاتف آخر. لنتأكد أنه لك، اكتب سنة ميلاد أي شخص حجزت له منه.'**
  String get patientAppBirthIntroFamily;

  /// patientApp.birthNewNumber
  ///
  /// In ar, this message translates to:
  /// **'هذا الرقم جديد لي'**
  String get patientAppBirthNewNumber;

  /// patientApp.birthTitle
  ///
  /// In ar, this message translates to:
  /// **'خطوة حماية'**
  String get patientAppBirthTitle;

  /// patientApp.birthWrong
  ///
  /// In ar, this message translates to:
  /// **'غير مطابقة. {count, plural, zero {لم تبقَ لك محاولات} one {بقيت لك محاولة واحدة} two {بقيت لك محاولتان} few {بقيت لك {count} محاولات} many {بقيت لك {count} محاولة} other {بقيت لك {count} محاولة}}'**
  String patientAppBirthWrong({required num count});

  /// patientApp.birthYear
  ///
  /// In ar, this message translates to:
  /// **'سنة الميلاد'**
  String get patientAppBirthYear;

  /// patientApp.birthYearExample
  ///
  /// In ar, this message translates to:
  /// **'مثال: {year}'**
  String patientAppBirthYearExample({required String year});

  /// patientApp.book
  ///
  /// In ar, this message translates to:
  /// **'احجز موعدًا'**
  String get patientAppBook;

  /// patientApp.bookBusy
  ///
  /// In ar, this message translates to:
  /// **'طلبات كثيرة على هذا اليوم الآن. جرّب بعد قليل أو اختر يومًا آخر.'**
  String get patientAppBookBusy;

  /// patientApp.bookByPhoneText
  ///
  /// In ar, this message translates to:
  /// **'تطلب هذه العيادة أن تحجز معها مباشرة.'**
  String get patientAppBookByPhoneText;

  /// patientApp.bookByPhoneTitle
  ///
  /// In ar, this message translates to:
  /// **'احجز بالهاتف'**
  String get patientAppBookByPhoneTitle;

  /// patientApp.bookConfirm
  ///
  /// In ar, this message translates to:
  /// **'ثبّت الموعد'**
  String get patientAppBookConfirm;

  /// patientApp.bookFailedText
  ///
  /// In ar, this message translates to:
  /// **'المشكلة عندنا. الوقت ما زال محجوزًا لك، ولن يُحجز مرتين إن أعدت المحاولة.'**
  String get patientAppBookFailedText;

  /// patientApp.bookFailedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يُثبَّت الموعد'**
  String get patientAppBookFailedTitle;

  /// patientApp.bookFor
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {احجز موعدًا} f {احجز لها} other {احجز له}}'**
  String patientAppBookFor({required String who});

  /// patientApp.bookLost
  ///
  /// In ar, this message translates to:
  /// **'ابدأ الحجز من جديد'**
  String get patientAppBookLost;

  /// patientApp.bookLostText
  ///
  /// In ar, this message translates to:
  /// **'مضى وقت على هذا الحجز فتحرّر. اختر الطبيب والوقت من جديد.'**
  String get patientAppBookLostText;

  /// patientApp.bookNeedsConnection
  ///
  /// In ar, this message translates to:
  /// **'الحجز يحتاج اتصالًا'**
  String get patientAppBookNeedsConnection;

  /// patientApp.bookNumberAgain
  ///
  /// In ar, this message translates to:
  /// **'احجز رقمًا جديدًا'**
  String get patientAppBookNumberAgain;

  /// patientApp.bookNumberConfirm
  ///
  /// In ar, this message translates to:
  /// **'ثبّت الرقم'**
  String get patientAppBookNumberConfirm;

  /// patientApp.bookNumberTitle
  ///
  /// In ar, this message translates to:
  /// **'حجز رقم'**
  String get patientAppBookNumberTitle;

  /// patientApp.bookOffText
  ///
  /// In ar, this message translates to:
  /// **'أوقفت العيادة الحجز من التطبيق الآن. اتصل بها لتحجز.'**
  String get patientAppBookOffText;

  /// patientApp.bookOffline
  ///
  /// In ar, this message translates to:
  /// **'لا اتصال. الحجز يحتاج إنترنت.'**
  String get patientAppBookOffline;

  /// patientApp.bookOfflineText
  ///
  /// In ar, this message translates to:
  /// **'لم يُرسل الحجز بعد. ما كتبته محفوظ.'**
  String get patientAppBookOfflineText;

  /// patientApp.bookOther
  ///
  /// In ar, this message translates to:
  /// **'احجز موعدًا آخر'**
  String get patientAppBookOther;

  /// patientApp.bookOtherDay
  ///
  /// In ar, this message translates to:
  /// **'احجز يومًا آخر'**
  String get patientAppBookOtherDay;

  /// patientApp.bookPendingText
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {تردّ العيادة قبل {when}. الوقت محجوز لك حتى ذلك الحين.} other {تردّ العيادة قبل {when}. الوقت محجوز لـ{name} حتى ذلك الحين.}}'**
  String patientAppBookPendingText({
    required String name,
    required String when,
    required String who,
  });

  /// patientApp.bookPendingTitle
  ///
  /// In ar, this message translates to:
  /// **'أرسلنا الطلب إلى العيادة'**
  String get patientAppBookPendingTitle;

  /// patientApp.bookSame
  ///
  /// In ar, this message translates to:
  /// **'احجز مرة ثانية'**
  String get patientAppBookSame;

  /// patientApp.bookSending
  ///
  /// In ar, this message translates to:
  /// **'نثبّت الموعد. لا تغلق الصفحة.'**
  String get patientAppBookSending;

  /// patientApp.bookSignIn
  ///
  /// In ar, this message translates to:
  /// **'ادخل برقم هاتفك لنثبّت الموعد. نحفظ اختيارك حتى تعود.'**
  String get patientAppBookSignIn;

  /// patientApp.bookStep
  ///
  /// In ar, this message translates to:
  /// **'الخطوة {step} من {of}'**
  String patientAppBookStep({required String of, required String step});

  /// patientApp.bookTimeAgain
  ///
  /// In ar, this message translates to:
  /// **'احجز الوقت مجددًا'**
  String get patientAppBookTimeAgain;

  /// patientApp.bookTitle
  ///
  /// In ar, this message translates to:
  /// **'حجز موعد'**
  String get patientAppBookTitle;

  /// patientApp.bookTypeAsk
  ///
  /// In ar, this message translates to:
  /// **'ما نوع الموعد؟'**
  String get patientAppBookTypeAsk;

  /// patientApp.bookUnknownText
  ///
  /// In ar, this message translates to:
  /// **'لا نعرف إن ثُبّت الموعد. أعد المحاولة: لن يُحجز مرتين.'**
  String get patientAppBookUnknownText;

  /// patientApp.bookUnknownTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يصل الرد'**
  String get patientAppBookUnknownTitle;

  /// patientApp.bookedAt
  ///
  /// In ar, this message translates to:
  /// **'{doctor} · {place}'**
  String patientAppBookedAt({required String doctor, required String place});

  /// patientApp.bookedNumber
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {رقمك {number}} other {رقم {name}: {number}}}'**
  String patientAppBookedNumber({
    required String name,
    required String number,
    required String who,
  });

  /// patientApp.bookedNumberLook
  ///
  /// In ar, this message translates to:
  /// **'افتح التطبيق لتتابع دورك من بيتك، فالإشعارات لا تصل إلى هذا الهاتف.'**
  String get patientAppBookedNumberLook;

  /// patientApp.bookedNumberText
  ///
  /// In ar, this message translates to:
  /// **'ابقَ في بيتك، وننبّهك حين يقترب دورك.'**
  String get patientAppBookedNumberText;

  /// patientApp.bookedTitle
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {ثُبّت موعدك} other {ثُبّت موعد {name}}}'**
  String patientAppBookedTitle({required String name, required String who});

  /// patientApp.born
  ///
  /// In ar, this message translates to:
  /// **'تولد {date}'**
  String patientAppBorn({required String date});

  /// patientApp.bring
  ///
  /// In ar, this message translates to:
  /// **'أحضر معك: {what}'**
  String patientAppBring({required String what});

  /// patientApp.byClinicText
  ///
  /// In ar, this message translates to:
  /// **'اختر وقتًا آخر أو اتصل بها.'**
  String get patientAppByClinicText;

  /// patientApp.byClinicTitle
  ///
  /// In ar, this message translates to:
  /// **'اعتذرت العيادة عن هذا الموعد'**
  String get patientAppByClinicTitle;

  /// patientApp.calendarEvent
  ///
  /// In ar, this message translates to:
  /// **'موعد {doctor}'**
  String patientAppCalendarEvent({required String doctor});

  /// patientApp.call
  ///
  /// In ar, this message translates to:
  /// **'اتصل'**
  String get patientAppCall;

  /// patientApp.callClinic
  ///
  /// In ar, this message translates to:
  /// **'اتصل بالعيادة'**
  String get patientAppCallClinic;

  /// patientApp.cameraAllow
  ///
  /// In ar, this message translates to:
  /// **'اسمح بالكاميرا'**
  String get patientAppCameraAllow;

  /// patientApp.cameraNoneTitle
  ///
  /// In ar, this message translates to:
  /// **'لا تعمل الكاميرا الآن'**
  String get patientAppCameraNoneTitle;

  /// patientApp.cameraText
  ///
  /// In ar, this message translates to:
  /// **'لا نحفظ أي صورة. أو اكتب الرمز الظاهر تحته على الشاشة.'**
  String get patientAppCameraText;

  /// patientApp.cameraTitle
  ///
  /// In ar, this message translates to:
  /// **'نحتاج الكاميرا لمسح الرمز'**
  String get patientAppCameraTitle;

  /// patientApp.cancel
  ///
  /// In ar, this message translates to:
  /// **'ألغِ الموعد'**
  String get patientAppCancel;

  /// patientApp.cancelAsk
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {تلغي موعدك؟} f {تلغي موعد {name}؟} other {تلغي موعد {name}؟}}'**
  String patientAppCancelAsk({required String name, required String who});

  /// patientApp.cancelAskText
  ///
  /// In ar, this message translates to:
  /// **'{when} مع {doctor}. يذهب الوقت لمريض آخر.'**
  String patientAppCancelAskText({
    required String doctor,
    required String when,
  });

  /// patientApp.cancelNumber
  ///
  /// In ar, this message translates to:
  /// **'ألغِ الرقم'**
  String get patientAppCancelNumber;

  /// patientApp.cancelNumberAsk
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {تلغي رقمك في الدور؟} f {تلغي رقم {name} في الدور؟} other {تلغي رقم {name} في الدور؟}}'**
  String patientAppCancelNumberAsk({required String name, required String who});

  /// patientApp.cancelNumberRefused
  ///
  /// In ar, this message translates to:
  /// **'لم يُلغَ الرقم'**
  String get patientAppCancelNumberRefused;

  /// patientApp.cancelNumberRefusedCalled
  ///
  /// In ar, this message translates to:
  /// **'نودي على الرقم قبل أن يصل الإلغاء. إن لم تستطع الحضور فاتصل بالعيادة.'**
  String get patientAppCancelNumberRefusedCalled;

  /// patientApp.cancelNumberText
  ///
  /// In ar, this message translates to:
  /// **'رقم {number} عند {doctor} اليوم. إن حجزت بعدها تأخذ رقمًا جديدًا في آخر الدور.'**
  String patientAppCancelNumberText({
    required String doctor,
    required String number,
  });

  /// patientApp.cancelQueuedText
  ///
  /// In ar, this message translates to:
  /// **'نرسله حين يعود الاتصال، ونخبرك إن لم يُقبل.'**
  String get patientAppCancelQueuedText;

  /// patientApp.cancelQueuedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يصل الإلغاء إلى العيادة بعد'**
  String get patientAppCancelQueuedTitle;

  /// patientApp.cancelQueuedUntil
  ///
  /// In ar, this message translates to:
  /// **'نرسله حين يعود الاتصال. إن عاد بعد {when} لا يُقبل، ونخبرك.'**
  String patientAppCancelQueuedUntil({required String when});

  /// patientApp.cancelRefusedLate
  ///
  /// In ar, this message translates to:
  /// **'وصل الإلغاء بعد انتهاء المهلة. الموعد قائم.'**
  String get patientAppCancelRefusedLate;

  /// patientApp.cancelRefusedStale
  ///
  /// In ar, this message translates to:
  /// **'تغيّر الموعد قبل أن يصل الإلغاء. راجعه ثم قرّر.'**
  String get patientAppCancelRefusedStale;

  /// patientApp.cancelRefusedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يُلغَ الموعد'**
  String get patientAppCancelRefusedTitle;

  /// patientApp.cancelTakeBack
  ///
  /// In ar, this message translates to:
  /// **'تراجع عن الإلغاء'**
  String get patientAppCancelTakeBack;

  /// patientApp.cancelUntil
  ///
  /// In ar, this message translates to:
  /// **'تلغي حتى {when}'**
  String patientAppCancelUntil({required String when});

  /// patientApp.cancelUntilCalled
  ///
  /// In ar, this message translates to:
  /// **'تلغي حتى يُنادى رقمك'**
  String get patientAppCancelUntilCalled;

  /// patientApp.cancelWaits
  ///
  /// In ar, this message translates to:
  /// **'إلغاء بانتظار الاتصال'**
  String get patientAppCancelWaits;

  /// patientApp.cancelledAt
  ///
  /// In ar, this message translates to:
  /// **'أُلغي {when}.'**
  String patientAppCancelledAt({required String when});

  /// patientApp.changeTime
  ///
  /// In ar, this message translates to:
  /// **'غيّر الوقت'**
  String get patientAppChangeTime;

  /// patientApp.changeUntil
  ///
  /// In ar, this message translates to:
  /// **'تلغي أو تنقل حتى {when}'**
  String patientAppChangeUntil({required String when});

  /// patientApp.chartGone
  ///
  /// In ar, this message translates to:
  /// **'لم يعد هذا الملف معروضًا على رقمك.'**
  String get patientAppChartGone;

  /// patientApp.chartLinked
  ///
  /// In ar, this message translates to:
  /// **'مرتبط'**
  String get patientAppChartLinked;

  /// patientApp.chartsIntro
  ///
  /// In ar, this message translates to:
  /// **'مسجّلة برقم {phone}. لا يرتبط شيء قبل أن تختار.'**
  String patientAppChartsIntro({required String phone});

  /// patientApp.chartsNone
  ///
  /// In ar, this message translates to:
  /// **'لا ملف على هذا الرقم'**
  String get patientAppChartsNone;

  /// patientApp.chartsNoneHere
  ///
  /// In ar, this message translates to:
  /// **'لا ملف على رقمك في العيادة التي سجّلته'**
  String get patientAppChartsNoneHere;

  /// patientApp.chartsNoneHereText
  ///
  /// In ar, this message translates to:
  /// **'نبحث فيها وحدها، لأننا لم نتأكد بعد أن الرقم معك. أثبته لنبحث في كل العيادات.'**
  String get patientAppChartsNoneHereText;

  /// patientApp.chartsNoneText
  ///
  /// In ar, this message translates to:
  /// **'ربما سجّلت العيادة رقمًا آخر لك. يصححه الاستقبال، وتستطيع الحجز الآن دون ملف.'**
  String get patientAppChartsNoneText;

  /// patientApp.chartsOther
  ///
  /// In ar, this message translates to:
  /// **'ملفك برقم آخر؟ اطلب من الاستقبال تصحيح رقمك في العيادة.'**
  String get patientAppChartsOther;

  /// patientApp.chartsTitle
  ///
  /// In ar, this message translates to:
  /// **'ملفات على رقمك'**
  String get patientAppChartsTitle;

  /// patientApp.checkInAim
  ///
  /// In ar, this message translates to:
  /// **'وجّه الهاتف إلى الرمز على شاشة قاعة الانتظار.'**
  String get patientAppCheckInAim;

  /// patientApp.checkInCannot
  ///
  /// In ar, this message translates to:
  /// **'لا أستطيع المسح'**
  String get patientAppCheckInCannot;

  /// patientApp.checkInCode
  ///
  /// In ar, this message translates to:
  /// **'رمز الوصول'**
  String get patientAppCheckInCode;

  /// patientApp.checkInCodeShort
  ///
  /// In ar, this message translates to:
  /// **'الرمز {count} أحرف وأرقام'**
  String patientAppCheckInCodeShort({required String count});

  /// patientApp.checkInDo
  ///
  /// In ar, this message translates to:
  /// **'سجّل الوصول'**
  String get patientAppCheckInDo;

  /// patientApp.checkInDone
  ///
  /// In ar, this message translates to:
  /// **'سُجّل الوصول'**
  String get patientAppCheckInDone;

  /// patientApp.checkInOffText
  ///
  /// In ar, this message translates to:
  /// **'أوقفت العيادة تسجيل الوصول من التطبيق.'**
  String get patientAppCheckInOffText;

  /// patientApp.checkInOffTitle
  ///
  /// In ar, this message translates to:
  /// **'سجّل وصولك عند الاستقبال'**
  String get patientAppCheckInOffTitle;

  /// patientApp.checkInReception
  ///
  /// In ar, this message translates to:
  /// **'يلزم أن يراك الاستقبال هذه المرة.'**
  String get patientAppCheckInReception;

  /// patientApp.checkInScanner
  ///
  /// In ar, this message translates to:
  /// **'كاميرا مسح الرمز'**
  String get patientAppCheckInScanner;

  /// patientApp.checkInTitle
  ///
  /// In ar, this message translates to:
  /// **'سجّل وصولك'**
  String get patientAppCheckInTitle;

  /// patientApp.checkInTypeText
  ///
  /// In ar, this message translates to:
  /// **'اكتب الرمز المكتوب على شاشة قاعة الانتظار.'**
  String get patientAppCheckInTypeText;

  /// patientApp.checkInWho
  ///
  /// In ar, this message translates to:
  /// **'لعائلتك {count, plural, zero {مواعيد} one {موعد واحد} two {موعدان} few {{count} مواعيد} many {{count} موعدًا} other {{count} موعد}} اليوم في هذه العيادة. من وصل؟'**
  String patientAppCheckInWho({required num count});

  /// patientApp.claimElsewhere
  ///
  /// In ar, this message translates to:
  /// **'خارج العيادة؟ اقصد أي عيادة تعمل مع شفاء ومعك هاتفك.'**
  String get patientAppClaimElsewhere;

  /// patientApp.claimMinutes
  ///
  /// In ar, this message translates to:
  /// **'يصلح {count, plural, zero {{count} دقيقة} one {دقيقة واحدة} two {دقيقتين} few {{count} دقائق} many {{count} دقيقة} other {{count} دقيقة}} ومرة واحدة.'**
  String patientAppClaimMinutes({required num count});

  /// patientApp.claimQr
  ///
  /// In ar, this message translates to:
  /// **'رمز الدخول من الاستقبال'**
  String get patientAppClaimQr;

  /// patientApp.claimScan
  ///
  /// In ar, this message translates to:
  /// **'يمسحه موظف الاستقبال فتدخل حالًا. وإن كان على رقمك حساب من قبل فقد يُفتح بعد يوم.'**
  String get patientAppClaimScan;

  /// patientApp.claimTitle
  ///
  /// In ar, this message translates to:
  /// **'أرِ هذا الرمز للاستقبال'**
  String get patientAppClaimTitle;

  /// patientApp.claimTyped
  ///
  /// In ar, this message translates to:
  /// **'أو يكتبه: {code}'**
  String patientAppClaimTyped({required String code});

  /// patientApp.claimedText
  ///
  /// In ar, this message translates to:
  /// **'ثبّت الاستقبال رقمك {phone}.'**
  String patientAppClaimedText({required String phone});

  /// patientApp.claimedTitle
  ///
  /// In ar, this message translates to:
  /// **'تم. أهلًا بك'**
  String get patientAppClaimedTitle;

  /// patientApp.clinicBranches
  ///
  /// In ar, this message translates to:
  /// **'الفروع'**
  String get patientAppClinicBranches;

  /// patientApp.clinicClosedNow
  ///
  /// In ar, this message translates to:
  /// **'مغلق الآن'**
  String get patientAppClinicClosedNow;

  /// patientApp.clinicDoctors
  ///
  /// In ar, this message translates to:
  /// **'الأطباء'**
  String get patientAppClinicDoctors;

  /// patientApp.clinicGoneText
  ///
  /// In ar, this message translates to:
  /// **'تأكد من الرابط، أو امسح رمز العيادة مرة أخرى.'**
  String get patientAppClinicGoneText;

  /// patientApp.clinicGoneTitle
  ///
  /// In ar, this message translates to:
  /// **'لا عيادة بهذا العنوان'**
  String get patientAppClinicGoneTitle;

  /// patientApp.clinicNoDoctors
  ///
  /// In ar, this message translates to:
  /// **'لا أطباء معروضين الآن. اتصل بالعيادة لتسأل عن المواعيد.'**
  String get patientAppClinicNoDoctors;

  /// patientApp.clinicOpenUntil
  ///
  /// In ar, this message translates to:
  /// **'مفتوح حتى {time}'**
  String patientAppClinicOpenUntil({required String time});

  /// patientApp.clinicReason
  ///
  /// In ar, this message translates to:
  /// **'سبب العيادة'**
  String get patientAppClinicReason;

  /// patientApp.clinicStoppedText
  ///
  /// In ar, this message translates to:
  /// **'المواعيد المحجوزة باقية. للحجز أو السؤال اتصل بالعيادة.'**
  String get patientAppClinicStoppedText;

  /// patientApp.clinicStoppedTitle
  ///
  /// In ar, this message translates to:
  /// **'صفحة العيادة متوقفة الآن'**
  String get patientAppClinicStoppedTitle;

  /// patientApp.clinicTitle
  ///
  /// In ar, this message translates to:
  /// **'العيادة'**
  String get patientAppClinicTitle;

  /// patientApp.clinics
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} عيادات} one {عيادة واحدة} two {عيادتين} few {{count} عيادات} many {{count} عيادة} other {{count} عيادة}}'**
  String patientAppClinics({required num count});

  /// patientApp.clinicsCount
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {لا عيادات} one {عيادة واحدة} two {عيادتان} few {{count} عيادات} many {{count} عيادة} other {{count} عيادة}}'**
  String patientAppClinicsCount({required num count});

  /// patientApp.close
  ///
  /// In ar, this message translates to:
  /// **'إغلاق'**
  String get patientAppClose;

  /// patientApp.codeByHand
  ///
  /// In ar, this message translates to:
  /// **'أو أرسل بنفسك إلى {phone}:'**
  String patientAppCodeByHand({required String phone});

  /// patientApp.codeChangePhone
  ///
  /// In ar, this message translates to:
  /// **'غيّر الرقم'**
  String get patientAppCodeChangePhone;

  /// patientApp.codeDownAlone
  ///
  /// In ar, this message translates to:
  /// **'المشكلة عندنا. جرّب بعد قليل.'**
  String get patientAppCodeDownAlone;

  /// patientApp.codeDownText
  ///
  /// In ar, this message translates to:
  /// **'المشكلة عندنا. جرّب بعد قليل، أو ادخل من استقبال العيادة.'**
  String get patientAppCodeDownText;

  /// patientApp.codeDownTitle
  ///
  /// In ar, this message translates to:
  /// **'التحقق بواتساب متوقف الآن'**
  String get patientAppCodeDownTitle;

  /// patientApp.codeExpiredText
  ///
  /// In ar, this message translates to:
  /// **'يصلح الرمز {count, plural, zero {{count} دقيقة} one {دقيقة واحدة} two {دقيقتين} few {{count} دقائق} many {{count} دقيقة} other {{count} دقيقة}}.'**
  String patientAppCodeExpiredText({required num count});

  /// patientApp.codeExpiredTitle
  ///
  /// In ar, this message translates to:
  /// **'انتهت مدة الرمز'**
  String get patientAppCodeExpiredTitle;

  /// patientApp.codeHiddenAlone
  ///
  /// In ar, this message translates to:
  /// **'رقمك مخفي في واتساب، فلم نستطع أن نتأكد منه. إن أظهرته هناك فاطلب رمزًا جديدًا.'**
  String get patientAppCodeHiddenAlone;

  /// patientApp.codeHiddenText
  ///
  /// In ar, this message translates to:
  /// **'واتساب يخفي رقمك خلف اسم مستخدم. يثبته لك موظف الاستقبال في أي عيادة تعمل مع شفاء.'**
  String get patientAppCodeHiddenText;

  /// patientApp.codeHiddenTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يصلنا رقمك من واتساب'**
  String get patientAppCodeHiddenTitle;

  /// patientApp.codeHow
  ///
  /// In ar, this message translates to:
  /// **'اضغط الزر، ثم اضغط إرسال في واتساب دون تغيير النص، وارجع إلى هنا.'**
  String get patientAppCodeHow;

  /// patientApp.codeInvalidText
  ///
  /// In ar, this message translates to:
  /// **'ربما هو لعيادة أخرى أو من يوم سابق. امسح الرمز الظاهر الآن على الشاشة، أو أخبر الاستقبال.'**
  String get patientAppCodeInvalidText;

  /// patientApp.codeInvalidTitle
  ///
  /// In ar, this message translates to:
  /// **'هذا الرمز لا يصلح'**
  String get patientAppCodeInvalidTitle;

  /// patientApp.codeLabel
  ///
  /// In ar, this message translates to:
  /// **'الرمز'**
  String get patientAppCodeLabel;

  /// patientApp.codeLateText
  ///
  /// In ar, this message translates to:
  /// **'تأكد أنك ضغطت إرسال في واتساب وأن النص لم يتغير.'**
  String get patientAppCodeLateText;

  /// patientApp.codeLateTitle
  ///
  /// In ar, this message translates to:
  /// **'لم تصلنا رسالتك بعد'**
  String get patientAppCodeLateTitle;

  /// patientApp.codeNew
  ///
  /// In ar, this message translates to:
  /// **'رمز جديد'**
  String get patientAppCodeNew;

  /// patientApp.codeOpenAgain
  ///
  /// In ar, this message translates to:
  /// **'افتح واتساب من جديد'**
  String get patientAppCodeOpenAgain;

  /// patientApp.codeOpenWhatsApp
  ///
  /// In ar, this message translates to:
  /// **'افتح واتساب وأرسل'**
  String get patientAppCodeOpenWhatsApp;

  /// patientApp.codeOtherOwnText
  ///
  /// In ar, this message translates to:
  /// **'أرسلها من واتساب الرقم {phone}.'**
  String patientAppCodeOtherOwnText({required String phone});

  /// patientApp.codeOtherText
  ///
  /// In ar, this message translates to:
  /// **'أرسلها من واتساب الرقم {phone}، أو غيّر الرقم هنا.'**
  String patientAppCodeOtherText({required String phone});

  /// patientApp.codeOtherTitle
  ///
  /// In ar, this message translates to:
  /// **'وصلت الرسالة من رقم آخر'**
  String get patientAppCodeOtherTitle;

  /// patientApp.codeSendAgain
  ///
  /// In ar, this message translates to:
  /// **'أرسل من جديد'**
  String get patientAppCodeSendAgain;

  /// patientApp.codeStopAlone
  ///
  /// In ar, this message translates to:
  /// **'طُلبت رموز كثيرة من هذا الهاتف.'**
  String get patientAppCodeStopAlone;

  /// patientApp.codeStopLater
  ///
  /// In ar, this message translates to:
  /// **'جرّب بعد قليل'**
  String get patientAppCodeStopLater;

  /// patientApp.codeStopText
  ///
  /// In ar, this message translates to:
  /// **'طُلبت رموز كثيرة من هذا الهاتف. تستطيع الدخول من استقبال العيادة الآن.'**
  String get patientAppCodeStopText;

  /// patientApp.codeStopUntil
  ///
  /// In ar, this message translates to:
  /// **'جرّب بعد {time}'**
  String patientAppCodeStopUntil({required String time});

  /// patientApp.codeTitle
  ///
  /// In ar, this message translates to:
  /// **'أثبت رقم هاتفك'**
  String get patientAppCodeTitle;

  /// patientApp.codeUntil
  ///
  /// In ar, this message translates to:
  /// **'رمزك، صالح حتى {time}'**
  String patientAppCodeUntil({required String time});

  /// patientApp.codeWaiting
  ///
  /// In ar, this message translates to:
  /// **'ننتظر رسالتك. نتابع وحدنا حين تصل.'**
  String get patientAppCodeWaiting;

  /// patientApp.confirmAttend
  ///
  /// In ar, this message translates to:
  /// **'أكّد الحضور'**
  String get patientAppConfirmAttend;

  /// patientApp.confirmQueuedText
  ///
  /// In ar, this message translates to:
  /// **'نرسله حين يعود الاتصال.'**
  String get patientAppConfirmQueuedText;

  /// patientApp.confirmQueuedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يصل تأكيدك إلى العيادة بعد'**
  String get patientAppConfirmQueuedTitle;

  /// patientApp.confirmRefusedStale
  ///
  /// In ar, this message translates to:
  /// **'تغيّر الموعد قبل أن يصل التأكيد. راجع وقته ثم أكّد.'**
  String get patientAppConfirmRefusedStale;

  /// patientApp.confirmRefusedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يصل تأكيد الحضور'**
  String get patientAppConfirmRefusedTitle;

  /// patientApp.confirmWaits
  ///
  /// In ar, this message translates to:
  /// **'التأكيد بانتظار الاتصال'**
  String get patientAppConfirmWaits;

  /// patientApp.confirmedSay
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {أكّدت حضورك} f {أكّدت حضور {name}} other {أكّدت حضور {name}}}'**
  String patientAppConfirmedSay({required String name, required String who});

  /// patientApp.consentAtClinic
  ///
  /// In ar, this message translates to:
  /// **'في العيادة'**
  String get patientAppConsentAtClinic;

  /// patientApp.consentAtClinicText
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {تحضر معك وتقول للاستقبال إنها موافقة} other {يحضر معك ويقول للاستقبال إنه موافق}}'**
  String patientAppConsentAtClinicText({required String sex});

  /// patientApp.consentByPhone
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {من هاتفها} other {من هاتفه}}'**
  String patientAppConsentByPhone({required String sex});

  /// patientApp.consentByPhoneText
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {تعطيك رمزًا من تطبيق شفاء عندها} other {يعطيك رمزًا من تطبيق شفاء عنده}}'**
  String patientAppConsentByPhoneText({required String sex});

  /// patientApp.consentCodeClear
  ///
  /// In ar, this message translates to:
  /// **'امسح الرمز'**
  String get patientAppConsentCodeClear;

  /// patientApp.consentCodeHow
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {تفتح {name} التطبيق على هاتفها، ثم حسابي، ثم «من يرى ملفي من عائلتي»، وتعطيك الرمز الظاهر.} other {يفتح {name} التطبيق على هاتفه، ثم حسابي، ثم «من يرى ملفي من عائلتي»، ويعطيك الرمز الظاهر.}}'**
  String patientAppConsentCodeHow({required String name, required String sex});

  /// patientApp.consentCodeOpen
  ///
  /// In ar, this message translates to:
  /// **'افتح الملف'**
  String get patientAppConsentCodeOpen;

  /// patientApp.consentCodeTitle
  ///
  /// In ar, this message translates to:
  /// **'رمز من هاتف {name}'**
  String patientAppConsentCodeTitle({required String name});

  /// patientApp.consentCodeWrong
  ///
  /// In ar, this message translates to:
  /// **'الرمز غير صحيح أو انتهى'**
  String get patientAppConsentCodeWrong;

  /// patientApp.consentCodeWrongText
  ///
  /// In ar, this message translates to:
  /// **'يصلح {count, plural, zero {{count} دقيقة} one {دقيقة واحدة} two {دقيقتين} few {{count} دقائق} many {{count} دقيقة} other {{count} دقيقة}}. اطلب من {name} رمزًا جديدًا.'**
  String patientAppConsentCodeWrongText({
    required num count,
    required String name,
  });

  /// patientApp.consentEnds
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {تستطيع إنهاء ذلك في أي وقت.} other {يستطيع إنهاء ذلك في أي وقت.}}'**
  String patientAppConsentEnds({required String sex});

  /// patientApp.consentIntro
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {هي صاحبة الملف، والموافقة منها وحدها.} other {هو صاحب الملف، والموافقة منه وحده.}}'**
  String patientAppConsentIntro({required String sex});

  /// patientApp.consentOpened
  ///
  /// In ar, this message translates to:
  /// **'انفتح ملف {name}'**
  String patientAppConsentOpened({required String name});

  /// patientApp.consentOpenedText
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {وافقت من هاتفها يوم {date}.} other {وافق من هاتفه يوم {date}.}}'**
  String patientAppConsentOpenedText({
    required String date,
    required String sex,
  });

  /// patientApp.consentOtherWay
  ///
  /// In ar, this message translates to:
  /// **'اختر طريقة أخرى'**
  String get patientAppConsentOtherWay;

  /// patientApp.consentTitle
  ///
  /// In ar, this message translates to:
  /// **'موافقة {name}'**
  String patientAppConsentTitle({required String name});

  /// patientApp.consentWaitsText
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {عند زيارتها القادمة تقول لموظف الاستقبال إنها توافق أن يُفتح ملفها في حساب {holder}.} other {عند زيارته القادمة يقول لموظف الاستقبال إنه يوافق أن يُفتح ملفه في حساب {holder}.}}'**
  String patientAppConsentWaitsText({
    required String holder,
    required String sex,
  });

  /// patientApp.consentWaitsTitle
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {بانتظار موافقتها في الاستقبال} other {بانتظار موافقته في الاستقبال}}'**
  String patientAppConsentWaitsTitle({required String sex});

  /// patientApp.contactUs
  ///
  /// In ar, this message translates to:
  /// **'اتصل بنا'**
  String get patientAppContactUs;

  /// patientApp.continue
  ///
  /// In ar, this message translates to:
  /// **'متابعة'**
  String get patientAppContinue;

  /// patientApp.countrySyria
  ///
  /// In ar, this message translates to:
  /// **'سوريا'**
  String get patientAppCountrySyria;

  /// patientApp.countryTurkiye
  ///
  /// In ar, this message translates to:
  /// **'تركيا'**
  String get patientAppCountryTurkiye;

  /// patientApp.dayClosed
  ///
  /// In ar, this message translates to:
  /// **'عطلة'**
  String get patientAppDayClosed;

  /// patientApp.dayFull
  ///
  /// In ar, this message translates to:
  /// **'اكتمل'**
  String get patientAppDayFull;

  /// patientApp.dayNumber
  ///
  /// In ar, this message translates to:
  /// **'رقم {number}'**
  String patientAppDayNumber({required String number});

  /// patientApp.dayOffText
  ///
  /// In ar, this message translates to:
  /// **'اعتذرت العيادة عن مواعيد اليوم. احجز يومًا آخر أو اتصل بها.'**
  String get patientAppDayOffText;

  /// patientApp.dayOffTitle
  ///
  /// In ar, this message translates to:
  /// **'أُلغي دوام {doctor} اليوم'**
  String patientAppDayOffTitle({required String doctor});

  /// patientApp.dayTimes
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} وقت} one {وقت واحد} two {وقتان} few {{count} أوقات} many {{count} وقتًا} other {{count} وقت}}'**
  String patientAppDayTimes({required num count});

  /// patientApp.days
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} يوم} one {يومًا واحدًا} two {يومين} few {{count} أيام} many {{count} يومًا} other {{count} يوم}}'**
  String patientAppDays({required num count});

  /// patientApp.declineReason
  ///
  /// In ar, this message translates to:
  /// **'{reason, select, doctorAway {الطبيب غير موجود.} otherDoctor {طبيب آخر أنسب لهذه الحالة.} callUs {تطلب العيادة أن تتصل بها.} other {اكتمل هذا اليوم.}}'**
  String patientAppDeclineReason({required String reason});

  /// patientApp.declinedText
  ///
  /// In ar, this message translates to:
  /// **'لم تذكر العيادة سببًا. اختر وقتًا آخر أو اتصل بها.'**
  String get patientAppDeclinedText;

  /// patientApp.deleteCancel
  ///
  /// In ar, this message translates to:
  /// **'ألغِ ما يمكن إلغاؤه'**
  String get patientAppDeleteCancel;

  /// patientApp.deleteCancelText
  ///
  /// In ar, this message translates to:
  /// **'ما فاتت مهلته يبقى، وتتصل بعيادته'**
  String get patientAppDeleteCancelText;

  /// patientApp.deleteConfirm
  ///
  /// In ar, this message translates to:
  /// **'أكّد برمز واتساب واحذف'**
  String get patientAppDeleteConfirm;

  /// patientApp.deleteGoes
  ///
  /// In ar, this message translates to:
  /// **'يُمحى حسابك وعائلتك ومعلوماتك الصحية وإشعاراتك'**
  String get patientAppDeleteGoes;

  /// patientApp.deleteIntro
  ///
  /// In ar, this message translates to:
  /// **'يُحذف بعد {days}، وتستعيده قبلها إن دخلت.'**
  String patientAppDeleteIntro({required String days});

  /// patientApp.deleteKeep
  ///
  /// In ar, this message translates to:
  /// **'أبقِها'**
  String get patientAppDeleteKeep;

  /// patientApp.deleteKeepText
  ///
  /// In ar, this message translates to:
  /// **'تذهبون إليها كالمعتاد، دون إشعارات'**
  String get patientAppDeleteKeepText;

  /// patientApp.deleteLast
  ///
  /// In ar, this message translates to:
  /// **'تأكدنا من رقمك'**
  String get patientAppDeleteLast;

  /// patientApp.deleteLastText
  ///
  /// In ar, this message translates to:
  /// **'يبدأ حذف حسابك حين تضغط الزر.'**
  String get patientAppDeleteLastText;

  /// patientApp.deleteNow
  ///
  /// In ar, this message translates to:
  /// **'احذف حسابي الآن'**
  String get patientAppDeleteNow;

  /// patientApp.deleteOneClinic
  ///
  /// In ar, this message translates to:
  /// **'أكدت عيادة رقمك، فلا نعرض هنا إلا مواعيدها. مواعيدكم في غيرها تبقى محجوزة، وتلغونها بالاتصال بها.'**
  String get patientAppDeleteOneClinic;

  /// patientApp.deleteOpen
  ///
  /// In ar, this message translates to:
  /// **'احذف حسابي'**
  String get patientAppDeleteOpen;

  /// patientApp.deleteStays
  ///
  /// In ar, this message translates to:
  /// **'يبقى ملفك عند عياداتك'**
  String get patientAppDeleteStays;

  /// patientApp.deleteStaysText
  ///
  /// In ar, this message translates to:
  /// **'هو ملكها بحكم القانون، ولا نستطيع حذفه'**
  String get patientAppDeleteStaysText;

  /// patientApp.deleteTitle
  ///
  /// In ar, this message translates to:
  /// **'حذف حسابي'**
  String get patientAppDeleteTitle;

  /// patientApp.deleteUpcoming
  ///
  /// In ar, this message translates to:
  /// **'لكم {count, plural, zero {{count} مواعيد قادمة} one {موعد قادم واحد} two {موعدان قادمان} few {{count} مواعيد قادمة} many {{count} موعدًا قادمًا} other {{count} موعد قادم}}. ماذا نفعل بها؟'**
  String patientAppDeleteUpcoming({required num count});

  /// patientApp.deletedText
  ///
  /// In ar, this message translates to:
  /// **'خرجت من كل هواتفك. إن غيّرت رأيك فادخل برقمك قبل ذلك اليوم.'**
  String get patientAppDeletedText;

  /// patientApp.deletedTitle
  ///
  /// In ar, this message translates to:
  /// **'يُحذف حسابك يوم {date}'**
  String patientAppDeletedTitle({required String date});

  /// patientApp.devicesAfter
  ///
  /// In ar, this message translates to:
  /// **'الهاتف الذي لا يُستعمل {days} يخرج وحده.'**
  String patientAppDevicesAfter({required String days});

  /// patientApp.devicesEnd
  ///
  /// In ar, this message translates to:
  /// **'أخرجه'**
  String get patientAppDevicesEnd;

  /// patientApp.devicesEndAsk
  ///
  /// In ar, this message translates to:
  /// **'تُخرج {name}؟'**
  String patientAppDevicesEndAsk({required String name});

  /// patientApp.devicesEndText
  ///
  /// In ar, this message translates to:
  /// **'لا يرى حسابك بعد الآن، وتُمحى أوراقك منه حين يتصل بالإنترنت.'**
  String get patientAppDevicesEndText;

  /// patientApp.devicesEnded
  ///
  /// In ar, this message translates to:
  /// **'خرج {name} من حسابك'**
  String patientAppDevicesEnded({required String name});

  /// patientApp.devicesLast
  ///
  /// In ar, this message translates to:
  /// **'آخر استعمال {date}'**
  String patientAppDevicesLast({required String date});

  /// patientApp.devicesNow
  ///
  /// In ar, this message translates to:
  /// **'يعمل الآن'**
  String get patientAppDevicesNow;

  /// patientApp.devicesThis
  ///
  /// In ar, this message translates to:
  /// **'هذا الهاتف'**
  String get patientAppDevicesThis;

  /// patientApp.devicesUnknown
  ///
  /// In ar, this message translates to:
  /// **'هاتف أو متصفح آخر'**
  String get patientAppDevicesUnknown;

  /// patientApp.directions
  ///
  /// In ar, this message translates to:
  /// **'الاتجاهات'**
  String get patientAppDirections;

  /// patientApp.doctorAbout
  ///
  /// In ar, this message translates to:
  /// **'عن الطبيب'**
  String get patientAppDoctorAbout;

  /// patientApp.doctorBook
  ///
  /// In ar, this message translates to:
  /// **'احجز'**
  String get patientAppDoctorBook;

  /// patientApp.doctorBranches
  ///
  /// In ar, this message translates to:
  /// **'أين تريد الموعد؟'**
  String get patientAppDoctorBranches;

  /// patientApp.doctorErrorText
  ///
  /// In ar, this message translates to:
  /// **'المشكلة عندنا. جرّب بعد قليل.'**
  String get patientAppDoctorErrorText;

  /// patientApp.doctorErrorTitle
  ///
  /// In ar, this message translates to:
  /// **'لم نستطع فتح هذه الصفحة'**
  String get patientAppDoctorErrorTitle;

  /// patientApp.doctorFullText
  ///
  /// In ar, this message translates to:
  /// **'جرّب طبيبًا آخر في العيادة نفسها، أو اتصل بها.'**
  String get patientAppDoctorFullText;

  /// patientApp.doctorFullTitle
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {لا وقت متاح الآن} one {لا وقت متاح خلال يوم} two {لا وقت متاح خلال يومين} few {لا وقت متاح خلال {count} أيام} many {لا وقت متاح خلال {count} يومًا} other {لا وقت متاح خلال {count} يوم}}'**
  String patientAppDoctorFullTitle({required num count});

  /// patientApp.doctorGoneText
  ///
  /// In ar, this message translates to:
  /// **'ربما انتقل أو أوقفت عيادته الحجز من التطبيق.'**
  String get patientAppDoctorGoneText;

  /// patientApp.doctorGoneTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يعد هذا الطبيب متاحًا للحجز'**
  String get patientAppDoctorGoneTitle;

  /// patientApp.doctorNearest
  ///
  /// In ar, this message translates to:
  /// **'أقرب الأوقات'**
  String get patientAppDoctorNearest;

  /// patientApp.doctorNearestHint
  ///
  /// In ar, this message translates to:
  /// **'اضغط وقتًا لتحجزه.'**
  String get patientAppDoctorNearestHint;

  /// patientApp.doctorOther
  ///
  /// In ar, this message translates to:
  /// **'ابحث عن طبيب آخر'**
  String get patientAppDoctorOther;

  /// patientApp.doctorQueueHint
  ///
  /// In ar, this message translates to:
  /// **'الحجز هنا بالدور. تأخذ رقمك من بيتك.'**
  String get patientAppDoctorQueueHint;

  /// patientApp.doctorSameClinic
  ///
  /// In ar, this message translates to:
  /// **'في العيادة نفسها'**
  String get patientAppDoctorSameClinic;

  /// patientApp.doctorTimes
  ///
  /// In ar, this message translates to:
  /// **'الأوقات'**
  String get patientAppDoctorTimes;

  /// patientApp.doctorTitle
  ///
  /// In ar, this message translates to:
  /// **'الطبيب'**
  String get patientAppDoctorTitle;

  /// patientApp.done
  ///
  /// In ar, this message translates to:
  /// **'تم'**
  String get patientAppDone;

  /// patientApp.earlyText
  ///
  /// In ar, this message translates to:
  /// **'يبدأ التسجيل من التطبيق {time}. إن أردت الانتظار هنا أخبر الاستقبال.'**
  String patientAppEarlyText({required String time});

  /// patientApp.earlyTextPlain
  ///
  /// In ar, this message translates to:
  /// **'لم يبدأ التسجيل من التطبيق بعد. إن أردت الانتظار هنا أخبر الاستقبال.'**
  String get patientAppEarlyTextPlain;

  /// patientApp.earlyTitle
  ///
  /// In ar, this message translates to:
  /// **'وصلت مبكرًا'**
  String get patientAppEarlyTitle;

  /// patientApp.editCloses
  ///
  /// In ar, this message translates to:
  /// **'إن تغيّر الجنس أو سنة الميلاد قد يُغلق الملف الطبي حتى تتأكد العيادة.'**
  String get patientAppEditCloses;

  /// patientApp.editTitle
  ///
  /// In ar, this message translates to:
  /// **'عدّل البيانات'**
  String get patientAppEditTitle;

  /// patientApp.endedSignIn
  ///
  /// In ar, this message translates to:
  /// **'ادخل مجددًا'**
  String get patientAppEndedSignIn;

  /// patientApp.endedText
  ///
  /// In ar, this message translates to:
  /// **'أُنهي من هاتف آخر، ومُحيت أوراقك من هنا.'**
  String get patientAppEndedText;

  /// patientApp.endedTitle
  ///
  /// In ar, this message translates to:
  /// **'خرج هذا الهاتف من حسابك'**
  String get patientAppEndedTitle;

  /// patientApp.errorOffline
  ///
  /// In ar, this message translates to:
  /// **'لا اتصال بالإنترنت. جرّب حين يعود.'**
  String get patientAppErrorOffline;

  /// patientApp.errorStale
  ///
  /// In ar, this message translates to:
  /// **'تغيّر هذا من مكان آخر. راجعه ثم أعد المحاولة.'**
  String get patientAppErrorStale;

  /// patientApp.errorSupport
  ///
  /// In ar, this message translates to:
  /// **'إن تكرر، أعطِ هذا الرقم للدعم: {code}'**
  String patientAppErrorSupport({required String code});

  /// patientApp.errorText
  ///
  /// In ar, this message translates to:
  /// **'جرّب مرة أخرى.'**
  String get patientAppErrorText;

  /// patientApp.errorTitle
  ///
  /// In ar, this message translates to:
  /// **'حدث خطأ'**
  String get patientAppErrorTitle;

  /// patientApp.errorTooMany
  ///
  /// In ar, this message translates to:
  /// **'محاولات كثيرة. جرّب بعد قليل.'**
  String get patientAppErrorTooMany;

  /// patientApp.errorUnproven
  ///
  /// In ar, this message translates to:
  /// **'يحتاج هذا أن تثبت أولًا أن رقمك معك: افتح «حسابي» ثم «رقم هاتفي».'**
  String get patientAppErrorUnproven;

  /// patientApp.everyone
  ///
  /// In ar, this message translates to:
  /// **'الكل'**
  String get patientAppEveryone;

  /// patientApp.expiredText
  ///
  /// In ar, this message translates to:
  /// **'لم تفتح التطبيق منذ {days} يومًا، فأخرجناك حمايةً لأوراقك.'**
  String patientAppExpiredText({required String days});

  /// patientApp.expiredTitle
  ///
  /// In ar, this message translates to:
  /// **'ادخل من جديد'**
  String get patientAppExpiredTitle;

  /// patientApp.familyAdd
  ///
  /// In ar, this message translates to:
  /// **'أضف فردًا'**
  String get patientAppFamilyAdd;

  /// patientApp.familyAlone
  ///
  /// In ar, this message translates to:
  /// **'أضف أطفالك أو والديك لتحجز لهم وتتابع دورهم.'**
  String get patientAppFamilyAlone;

  /// patientApp.familyCount
  ///
  /// In ar, this message translates to:
  /// **'{count} من {limit} أفراد معك'**
  String patientAppFamilyCount({required String count, required String limit});

  /// patientApp.familyFile
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {ملفك} f {ملفها} other {ملفه}} في {clinics}'**
  String patientAppFamilyFile({required String clinics, required String who});

  /// patientApp.familyFileClosed
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {ترى مواعيدها. ملفها الطبي مغلق} other {ترى مواعيده. ملفه الطبي مغلق}}'**
  String patientAppFamilyFileClosed({required String sex});

  /// patientApp.familyFull
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {اكتمل العدد} one {وصلت إلى فرد واحد} two {وصلت إلى فردين} few {وصلت إلى {count} أفراد} many {وصلت إلى {count} فردًا} other {وصلت إلى {count} فرد}}'**
  String patientAppFamilyFull({required num count});

  /// patientApp.familyFullText
  ///
  /// In ar, this message translates to:
  /// **'أزل فردًا لتضيف غيره، أو ينشئ البالغ حسابه برقمه.'**
  String get patientAppFamilyFullText;

  /// patientApp.familyIntro
  ///
  /// In ar, this message translates to:
  /// **'تحجز لهم وتتابع دورهم من هاتفك.'**
  String get patientAppFamilyIntro;

  /// patientApp.familyNoFile
  ///
  /// In ar, this message translates to:
  /// **'لا ملف مرتبط بعد'**
  String get patientAppFamilyNoFile;

  /// patientApp.familyTitle
  ///
  /// In ar, this message translates to:
  /// **'عائلتي'**
  String get patientAppFamilyTitle;

  /// patientApp.favouriteAdded
  ///
  /// In ar, this message translates to:
  /// **'أُضيف {name} إلى المفضلة'**
  String patientAppFavouriteAdded({required String name});

  /// patientApp.favouriteGone
  ///
  /// In ar, this message translates to:
  /// **'لم يعد يستقبل الحجز هنا'**
  String get patientAppFavouriteGone;

  /// patientApp.favouriteLimit
  ///
  /// In ar, this message translates to:
  /// **'امتلأت المفضلة. أزل طبيبًا منها أولًا.'**
  String get patientAppFavouriteLimit;

  /// patientApp.favouriteRemoved
  ///
  /// In ar, this message translates to:
  /// **'أُزيل {name} من المفضلة'**
  String patientAppFavouriteRemoved({required String name});

  /// patientApp.favourites
  ///
  /// In ar, this message translates to:
  /// **'المفضلة'**
  String get patientAppFavourites;

  /// patientApp.favouritesAll
  ///
  /// In ar, this message translates to:
  /// **'كل المفضلة'**
  String get patientAppFavouritesAll;

  /// patientApp.favouritesNone
  ///
  /// In ar, this message translates to:
  /// **'لا أطباء في المفضلة'**
  String get patientAppFavouritesNone;

  /// patientApp.favouritesNoneText
  ///
  /// In ar, this message translates to:
  /// **'اضغط القلب في صفحة طبيب لتجده هنا.'**
  String get patientAppFavouritesNoneText;

  /// patientApp.feeAsk
  ///
  /// In ar, this message translates to:
  /// **'اسأل الاستقبال عن أجر المعاينة'**
  String get patientAppFeeAsk;

  /// patientApp.feeAtClinic
  ///
  /// In ar, this message translates to:
  /// **'السعر في العيادة'**
  String get patientAppFeeAtClinic;

  /// patientApp.feeFree
  ///
  /// In ar, this message translates to:
  /// **'مجانية'**
  String get patientAppFeeFree;

  /// patientApp.feePaidThere
  ///
  /// In ar, this message translates to:
  /// **'تُدفع في العيادة'**
  String get patientAppFeePaidThere;

  /// patientApp.female
  ///
  /// In ar, this message translates to:
  /// **'أنثى'**
  String get patientAppFemale;

  /// patientApp.fileClosedGrown
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {بلغت {name} {age}، والموافقة صارت لها. ما زلت ترى مواعيدها وتحجز لها.} other {بلغ {name} {age}، والموافقة صارت له. ما زلت ترى مواعيده وتحجز له.}}'**
  String patientAppFileClosedGrown({
    required String age,
    required String name,
    required String sex,
  });

  /// patientApp.fileClosedText
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {ترى مواعيدها وتحجز لها. أوراقها تُفتح حين توافق هي.} other {ترى مواعيده وتحجز له. أوراقه تُفتح حين يوافق هو.}}'**
  String patientAppFileClosedText({required String sex});

  /// patientApp.fileClosedTitle
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {ملفها الطبي مغلق} other {ملفه الطبي مغلق}}'**
  String patientAppFileClosedTitle({required String sex});

  /// patientApp.findChart
  ///
  /// In ar, this message translates to:
  /// **'اعثر على ملف في عيادة'**
  String get patientAppFindChart;

  /// patientApp.findFile
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {اعثر على ملفي} f {اعثر على ملفها} other {اعثر على ملفه}}'**
  String patientAppFindFile({required String who});

  /// patientApp.fine
  ///
  /// In ar, this message translates to:
  /// **'حسنًا'**
  String get patientAppFine;

  /// patientApp.followTurn
  ///
  /// In ar, this message translates to:
  /// **'تابع الدور'**
  String get patientAppFollowTurn;

  /// patientApp.foundFirstName
  ///
  /// In ar, this message translates to:
  /// **'نعرض الاسم الأول فقط حتى تثبت أن الملف لعائلتك.'**
  String get patientAppFoundFirstName;

  /// patientApp.foundText
  ///
  /// In ar, this message translates to:
  /// **'اختر صاحب كل ملف لتظهر مواعيده.'**
  String get patientAppFoundText;

  /// patientApp.foundTitle
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {ملفات على رقمك} one {وجدنا ملفًا على رقمك} two {وجدنا ملفين على رقمك} few {وجدنا {count} ملفات على رقمك} many {وجدنا {count} ملفًا على رقمك} other {وجدنا {count} ملف على رقمك}}'**
  String patientAppFoundTitle({required num count});

  /// patientApp.fullName
  ///
  /// In ar, this message translates to:
  /// **'الاسم الكامل'**
  String get patientAppFullName;

  /// patientApp.fullNameWrong
  ///
  /// In ar, this message translates to:
  /// **'اكتب الاسم مع اسم الأب والعائلة'**
  String get patientAppFullNameWrong;

  /// patientApp.giveAgree
  ///
  /// In ar, this message translates to:
  /// **'أوافق، أظهر الرمز'**
  String get patientAppGiveAgree;

  /// patientApp.giveCodeStop
  ///
  /// In ar, this message translates to:
  /// **'أوقف الرمز'**
  String get patientAppGiveCodeStop;

  /// patientApp.giveCodeText
  ///
  /// In ar, this message translates to:
  /// **'يكتبه في تطبيقه عند اسمك. لا ترسله لمن لا تثق به.'**
  String get patientAppGiveCodeText;

  /// patientApp.giveCodeTitle
  ///
  /// In ar, this message translates to:
  /// **'أعطِه هذا الرمز'**
  String get patientAppGiveCodeTitle;

  /// patientApp.giveEnds
  ///
  /// In ar, this message translates to:
  /// **'تنهي ذلك متى شئت، ولا نخبره بالسبب.'**
  String get patientAppGiveEnds;

  /// patientApp.giveHealth
  ///
  /// In ar, this message translates to:
  /// **'ما كتبته عن حساسيتك وأدويتك'**
  String get patientAppGiveHealth;

  /// patientApp.giveIntro
  ///
  /// In ar, this message translates to:
  /// **'من تعطيه الرمز يرى ملفك الطبي من هاتفه.'**
  String get patientAppGiveIntro;

  /// patientApp.giveNoChart
  ///
  /// In ar, this message translates to:
  /// **'لا ملف طبي مرتبط بك بعد. اربط ملفك أولًا من «عائلتي».'**
  String get patientAppGiveNoChart;

  /// patientApp.givePapers
  ///
  /// In ar, this message translates to:
  /// **'وصفاتك وتقاريرك وملخصات زياراتك'**
  String get patientAppGivePapers;

  /// patientApp.giveSees
  ///
  /// In ar, this message translates to:
  /// **'ماذا يرى'**
  String get patientAppGiveSees;

  /// patientApp.giveTitle
  ///
  /// In ar, this message translates to:
  /// **'افتح ملفك لشخص من عائلتك'**
  String get patientAppGiveTitle;

  /// patientApp.goHome
  ///
  /// In ar, this message translates to:
  /// **'إلى الرئيسية'**
  String get patientAppGoHome;

  /// patientApp.holdNumber
  ///
  /// In ar, this message translates to:
  /// **'الرقم محجوز لك {time} دقيقة'**
  String patientAppHoldNumber({required String time});

  /// patientApp.holdOverNumber
  ///
  /// In ar, this message translates to:
  /// **'تحرّر الرقم. ما كتبته محفوظ.'**
  String get patientAppHoldOverNumber;

  /// patientApp.holdOverStillFree
  ///
  /// In ar, this message translates to:
  /// **'تحرّر الوقت {time}. ما زال متاحًا، وما كتبته محفوظ.'**
  String patientAppHoldOverStillFree({required String time});

  /// patientApp.holdOverText
  ///
  /// In ar, this message translates to:
  /// **'تحرّر الوقت {time}. ما كتبته محفوظ.'**
  String patientAppHoldOverText({required String time});

  /// patientApp.holdOverTitle
  ///
  /// In ar, this message translates to:
  /// **'انتهى حجز الوقت'**
  String get patientAppHoldOverTitle;

  /// patientApp.holdTime
  ///
  /// In ar, this message translates to:
  /// **'الوقت محجوز لك {time} دقيقة'**
  String patientAppHoldTime({required String time});

  /// patientApp.homeAll
  ///
  /// In ar, this message translates to:
  /// **'الكل ({count})'**
  String patientAppHomeAll({required String count});

  /// patientApp.homeDetails
  ///
  /// In ar, this message translates to:
  /// **'التفاصيل'**
  String get patientAppHomeDetails;

  /// patientApp.homeFindChart
  ///
  /// In ar, this message translates to:
  /// **'اعثر على ملف في عيادتي'**
  String get patientAppHomeFindChart;

  /// patientApp.homeFindDoctor
  ///
  /// In ar, this message translates to:
  /// **'ابحث عن طبيب'**
  String get patientAppHomeFindDoctor;

  /// patientApp.homeHello
  ///
  /// In ar, this message translates to:
  /// **'مرحبًا {name}'**
  String patientAppHomeHello({required String name});

  /// patientApp.homeLoadFailed
  ///
  /// In ar, this message translates to:
  /// **'لم نستطع تحميل مواعيدك'**
  String get patientAppHomeLoadFailed;

  /// patientApp.homeNext
  ///
  /// In ar, this message translates to:
  /// **'الموعد القادم'**
  String get patientAppHomeNext;

  /// patientApp.homeNextMany
  ///
  /// In ar, this message translates to:
  /// **'المواعيد القادمة'**
  String get patientAppHomeNextMany;

  /// patientApp.homeNothingText
  ///
  /// In ar, this message translates to:
  /// **'ابحث عن طبيب واختر وقتًا، أو اعثر على ملفك في عيادتك.'**
  String get patientAppHomeNothingText;

  /// patientApp.homeNothingTitle
  ///
  /// In ar, this message translates to:
  /// **'لا مواعيد قادمة'**
  String get patientAppHomeNothingTitle;

  /// patientApp.homeOffText
  ///
  /// In ar, this message translates to:
  /// **'لن يصلك تنبيه حين يقترب دورك.'**
  String get patientAppHomeOffText;

  /// patientApp.homeOffTitle
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات متوقفة'**
  String get patientAppHomeOffTitle;

  /// patientApp.homeOffTurnOn
  ///
  /// In ar, this message translates to:
  /// **'شغّل الإشعارات'**
  String get patientAppHomeOffTurnOn;

  /// patientApp.homeOneClinic
  ///
  /// In ar, this message translates to:
  /// **'ترى هنا عيادة واحدة فقط، لأننا لم نتأكد بعد أن الرقم معك. أثبته لترى كل عياداتك.'**
  String get patientAppHomeOneClinic;

  /// patientApp.homePapers
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} ورقة جديدة من العيادة} one {ورقة جديدة من العيادة} two {ورقتان جديدتان من العيادة} few {{count} أوراق جديدة من العيادة} many {{count} ورقة جديدة من العيادة} other {{count} ورقة جديدة من العيادة}}'**
  String patientAppHomePapers({required num count});

  /// patientApp.homeThen
  ///
  /// In ar, this message translates to:
  /// **'بعد ذلك'**
  String get patientAppHomeThen;

  /// patientApp.hour
  ///
  /// In ar, this message translates to:
  /// **'ساعة'**
  String get patientAppHour;

  /// patientApp.identityMinutes
  ///
  /// In ar, this message translates to:
  /// **'يصلح {count, plural, zero {{count} دقيقة} one {دقيقة واحدة} two {دقيقتين} few {{count} دقائق} many {{count} دقيقة} other {{count} دقيقة}}. لا يرى الموظف حسابك ولا سبب طلبك.'**
  String patientAppIdentityMinutes({required num count});

  /// patientApp.identityQr
  ///
  /// In ar, this message translates to:
  /// **'رمز إثبات صاحب الحساب'**
  String get patientAppIdentityQr;

  /// patientApp.identityStopped
  ///
  /// In ar, this message translates to:
  /// **'تكررت المحاولات دون تطابق. تستطيع إعادتها غدًا في أي عيادة تعمل مع شفاء.'**
  String get patientAppIdentityStopped;

  /// patientApp.identityStoppedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يتطابق الاسم والسنة'**
  String get patientAppIdentityStoppedTitle;

  /// patientApp.identityText
  ///
  /// In ar, this message translates to:
  /// **'يكتب الموظف اسمك وسنة ميلادك من الهوية. إن طابقا الحساب يُفتح هنا حالًا، أو بعد يوم إن أكد الاستقبال رقمك أيضًا.'**
  String get patientAppIdentityText;

  /// patientApp.identityTitle
  ///
  /// In ar, this message translates to:
  /// **'أرِ الاستقبال هويتك وهذا الرمز'**
  String get patientAppIdentityTitle;

  /// patientApp.inboxAlsoWhatsApp
  ///
  /// In ar, this message translates to:
  /// **'وصل أيضًا على واتساب'**
  String get patientAppInboxAlsoWhatsApp;

  /// patientApp.inboxEmpty
  ///
  /// In ar, this message translates to:
  /// **'لا إشعارات بعد'**
  String get patientAppInboxEmpty;

  /// patientApp.inboxEmptyText
  ///
  /// In ar, this message translates to:
  /// **'يصلك هنا التذكير بالمواعيد واقتراب الدور والأوراق الجديدة.'**
  String get patientAppInboxEmptyText;

  /// patientApp.inboxKept
  ///
  /// In ar, this message translates to:
  /// **'نحفظ كل ما أُرسل إليك {months}، أيًا كانت الطريقة.'**
  String patientAppInboxKept({required String months});

  /// patientApp.inboxMore
  ///
  /// In ar, this message translates to:
  /// **'اعرض الأقدم'**
  String get patientAppInboxMore;

  /// patientApp.inboxOffText
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات مغلقة في هاتفك، فلن يرن حين يقترب دورك.'**
  String get patientAppInboxOffText;

  /// patientApp.inboxOffTitle
  ///
  /// In ar, this message translates to:
  /// **'تصلك هنا فقط'**
  String get patientAppInboxOffTitle;

  /// patientApp.inboxOlder
  ///
  /// In ar, this message translates to:
  /// **'أقدم'**
  String get patientAppInboxOlder;

  /// patientApp.inboxOpen
  ///
  /// In ar, this message translates to:
  /// **'افتح الإشعارات'**
  String get patientAppInboxOpen;

  /// patientApp.inboxReadAll
  ///
  /// In ar, this message translates to:
  /// **'اقرأ الكل'**
  String get patientAppInboxReadAll;

  /// patientApp.inboxTitle
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات'**
  String get patientAppInboxTitle;

  /// patientApp.inboxToday
  ///
  /// In ar, this message translates to:
  /// **'اليوم'**
  String get patientAppInboxToday;

  /// patientApp.inboxTodayAt
  ///
  /// In ar, this message translates to:
  /// **'اليوم {time}'**
  String patientAppInboxTodayAt({required String time});

  /// patientApp.inboxTurnOn
  ///
  /// In ar, this message translates to:
  /// **'شغّل الإشعارات'**
  String get patientAppInboxTurnOn;

  /// patientApp.inboxUnread
  ///
  /// In ar, this message translates to:
  /// **'غير مقروءة'**
  String get patientAppInboxUnread;

  /// patientApp.inboxYesterday
  ///
  /// In ar, this message translates to:
  /// **'أمس {time}'**
  String patientAppInboxYesterday({required String time});

  /// patientApp.insideText
  ///
  /// In ar, this message translates to:
  /// **'تصلك أوراق الزيارة هنا حين تصدرها العيادة.'**
  String get patientAppInsideText;

  /// patientApp.insideTitle
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {أنت الآن عند الطبيب} f {{name} الآن عند الطبيب} other {{name} الآن عند الطبيب}}'**
  String patientAppInsideTitle({required String name, required String who});

  /// patientApp.keepIt
  ///
  /// In ar, this message translates to:
  /// **'أبقِه'**
  String get patientAppKeepIt;

  /// patientApp.landmark
  ///
  /// In ar, this message translates to:
  /// **'قرب {place}'**
  String patientAppLandmark({required String place});

  /// patientApp.lateText
  ///
  /// In ar, this message translates to:
  /// **'انتهت مهلة الإلغاء والنقل من التطبيق عند {when}.'**
  String patientAppLateText({required String when});

  /// patientApp.lateTitle
  ///
  /// In ar, this message translates to:
  /// **'للتغيير اتصل بالعيادة'**
  String get patientAppLateTitle;

  /// patientApp.leaveAsk
  ///
  /// In ar, this message translates to:
  /// **'قل لنا كم يستغرق الطريق، ننبّهك حين تنطلق.'**
  String get patientAppLeaveAsk;

  /// patientApp.leaveAt
  ///
  /// In ar, this message translates to:
  /// **'الطريق {minutes}. انطلق نحو {time} لتصل قبل الدور بقليل.'**
  String patientAppLeaveAt({required String minutes, required String time});

  /// patientApp.leaveKnown
  ///
  /// In ar, this message translates to:
  /// **'الطريق {minutes}. نحسب وقت الانطلاق حين يبدأ الدور.'**
  String patientAppLeaveKnown({required String minutes});

  /// patientApp.leaveNot
  ///
  /// In ar, this message translates to:
  /// **'لا أريد هذا التنبيه'**
  String get patientAppLeaveNot;

  /// patientApp.leaveText
  ///
  /// In ar, this message translates to:
  /// **'ننبّهك لتنطلق بحيث تصل قبل دورك بقليل. لا نعرف موقعك ولا نطلبه.'**
  String get patientAppLeaveText;

  /// patientApp.leaveTitle
  ///
  /// In ar, this message translates to:
  /// **'كم يستغرق الطريق؟'**
  String get patientAppLeaveTitle;

  /// patientApp.leaveWhen
  ///
  /// In ar, this message translates to:
  /// **'متى أنطلق؟'**
  String get patientAppLeaveWhen;

  /// patientApp.licencesAll
  ///
  /// In ar, this message translates to:
  /// **'كل المكونات'**
  String get patientAppLicencesAll;

  /// patientApp.licencesTitle
  ///
  /// In ar, this message translates to:
  /// **'رخص البرامج'**
  String get patientAppLicencesTitle;

  /// patientApp.limitAccountTitle
  ///
  /// In ar, this message translates to:
  /// **'في حسابك {count, plural, zero {مواعيد قادمة} one {موعد قادم} two {موعدان قادمان} few {{count} مواعيد قادمة} many {{count} موعدًا قادمًا} other {{count} موعد قادم}}'**
  String patientAppLimitAccountTitle({required num count});

  /// patientApp.limitClinicTitle
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {لك} other {لـ{name}}} {count, plural, zero {مواعيد قادمة} one {موعد قادم} two {موعدان قادمان} few {{count} مواعيد قادمة} many {{count} موعدًا قادمًا} other {{count} موعد قادم}} في هذه العيادة'**
  String patientAppLimitClinicTitle({
    required num count,
    required String name,
    required String who,
  });

  /// patientApp.limitOpen
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {افتح مواعيدي} f {افتح مواعيدها} other {افتح مواعيده}}'**
  String patientAppLimitOpen({required String who});

  /// patientApp.limitText
  ///
  /// In ar, this message translates to:
  /// **'هذا أقصى ما يُحجز من التطبيق. ألغِ واحدًا أو اتصل بالعيادة.'**
  String get patientAppLimitText;

  /// patientApp.linkAppointments
  ///
  /// In ar, this message translates to:
  /// **'المواعيد فقط'**
  String get patientAppLinkAppointments;

  /// patientApp.linkFile
  ///
  /// In ar, this message translates to:
  /// **'المواعيد والملف الطبي'**
  String get patientAppLinkFile;

  /// patientApp.linkSince
  ///
  /// In ar, this message translates to:
  /// **'منذ {date}'**
  String patientAppLinkSince({required String date});

  /// patientApp.loading
  ///
  /// In ar, this message translates to:
  /// **'جارٍ التحميل'**
  String get patientAppLoading;

  /// patientApp.lockNoneText
  ///
  /// In ar, this message translates to:
  /// **'ضع رمزًا أو بصمة لهاتفك أولًا، ثم فعّله هنا.'**
  String get patientAppLockNoneText;

  /// patientApp.lockNoneTitle
  ///
  /// In ar, this message translates to:
  /// **'هاتفك بلا قفل'**
  String get patientAppLockNoneTitle;

  /// patientApp.lockOfferOn
  ///
  /// In ar, this message translates to:
  /// **'فعّل القفل'**
  String get patientAppLockOfferOn;

  /// patientApp.lockOfferText
  ///
  /// In ar, this message translates to:
  /// **'يُطلب قفل هاتفك قبل فتح أوراقك، وتبقى مواعيدك ظاهرة دونه. تغيّره متى شئت من حسابي.'**
  String get patientAppLockOfferText;

  /// patientApp.lockOfferTitle
  ///
  /// In ar, this message translates to:
  /// **'تقفل ملفك الطبي ببصمتك؟'**
  String get patientAppLockOfferTitle;

  /// patientApp.lockProve
  ///
  /// In ar, this message translates to:
  /// **'أثبت أن الهاتف لك'**
  String get patientAppLockProve;

  /// patientApp.lockSwitch
  ///
  /// In ar, this message translates to:
  /// **'اطلب بصمتي أو قفل هاتفي'**
  String get patientAppLockSwitch;

  /// patientApp.lockSwitchText
  ///
  /// In ar, this message translates to:
  /// **'قبل فتح ملفك ومعلوماتك الصحية'**
  String get patientAppLockSwitchText;

  /// patientApp.lockText
  ///
  /// In ar, this message translates to:
  /// **'المواعيد والدور يبقيان ظاهرين دون قفل. أوراقك لا تظهر في قائمة التطبيقات المفتوحة.'**
  String get patientAppLockText;

  /// patientApp.lookDark
  ///
  /// In ar, this message translates to:
  /// **'داكن'**
  String get patientAppLookDark;

  /// patientApp.lookLight
  ///
  /// In ar, this message translates to:
  /// **'فاتح'**
  String get patientAppLookLight;

  /// patientApp.lookPhone
  ///
  /// In ar, this message translates to:
  /// **'كالهاتف'**
  String get patientAppLookPhone;

  /// patientApp.lookPhoneText
  ///
  /// In ar, this message translates to:
  /// **'يتبع إعداد هاتفك'**
  String get patientAppLookPhoneText;

  /// patientApp.lookSize
  ///
  /// In ar, this message translates to:
  /// **'حجم الخط يتبع هاتفك.'**
  String get patientAppLookSize;

  /// patientApp.maintenanceText
  ///
  /// In ar, this message translates to:
  /// **'نعمل على صيانة حتى {time}. مواعيدك في العيادة كما هي.'**
  String patientAppMaintenanceText({required String time});

  /// patientApp.maintenanceTitle
  ///
  /// In ar, this message translates to:
  /// **'نعود بعد قليل'**
  String get patientAppMaintenanceTitle;

  /// patientApp.male
  ///
  /// In ar, this message translates to:
  /// **'ذكر'**
  String get patientAppMale;

  /// patientApp.matchIntro
  ///
  /// In ar, this message translates to:
  /// **'ملف باسم «{name}» في {clinic}.'**
  String patientAppMatchIntro({required String clinic, required String name});

  /// patientApp.matchLink
  ///
  /// In ar, this message translates to:
  /// **'اربط الملف'**
  String get patientAppMatchLink;

  /// patientApp.matchNo
  ///
  /// In ar, this message translates to:
  /// **'لم نستطع المطابقة. {count, plural, zero {لم تبقَ لك محاولات} one {بقيت لك محاولة واحدة} two {بقيت لك محاولتان} few {بقيت لك {count} محاولات} many {بقيت لك {count} محاولة} other {بقيت لك {count} محاولة}}'**
  String patientAppMatchNo({required num count});

  /// patientApp.matchOther
  ///
  /// In ar, this message translates to:
  /// **'شخص آخر من العائلة'**
  String get patientAppMatchOther;

  /// patientApp.matchOtherText
  ///
  /// In ar, this message translates to:
  /// **'أضيفه الآن'**
  String get patientAppMatchOtherText;

  /// patientApp.matchReception
  ///
  /// In ar, this message translates to:
  /// **'يلزم الاستقبال'**
  String get patientAppMatchReception;

  /// patientApp.matchReceptionText
  ///
  /// In ar, this message translates to:
  /// **'لم نستطع مطابقة الملف. اطلب من استقبال {clinic} أن يربطه بك.'**
  String patientAppMatchReceptionText({required String clinic});

  /// patientApp.matchTitle
  ///
  /// In ar, this message translates to:
  /// **'من صاحب هذا الملف؟'**
  String get patientAppMatchTitle;

  /// patientApp.matchYear
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {سنة ميلادك} none {سنة الميلاد} other {سنة ميلاد {name}}}'**
  String patientAppMatchYear({required String name, required String who});

  /// patientApp.matchYearHelp
  ///
  /// In ar, this message translates to:
  /// **'كما سجّلتها العيادة'**
  String get patientAppMatchYearHelp;

  /// patientApp.matchedClosed
  ///
  /// In ar, this message translates to:
  /// **'ترى المواعيد في {clinic}. الملف الطبي يُفتح حين يوافق صاحبه.'**
  String patientAppMatchedClosed({required String clinic});

  /// patientApp.matchedOpen
  ///
  /// In ar, this message translates to:
  /// **'ترى المواعيد والأوراق من {clinic}.'**
  String patientAppMatchedOpen({required String clinic});

  /// patientApp.matchedTitle
  ///
  /// In ar, this message translates to:
  /// **'ارتبط ملف {name}'**
  String patientAppMatchedTitle({required String name});

  /// patientApp.meDateHelp
  ///
  /// In ar, this message translates to:
  /// **'يحميك إذا دخل أحد من هاتف آخر'**
  String get patientAppMeDateHelp;

  /// patientApp.meHadAccount
  ///
  /// In ar, this message translates to:
  /// **'كان لي حساب برقم آخر'**
  String get patientAppMeHadAccount;

  /// patientApp.meTitle
  ///
  /// In ar, this message translates to:
  /// **'عرّفنا بنفسك'**
  String get patientAppMeTitle;

  /// patientApp.minutes
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} دقيقة} one {دقيقة واحدة} two {دقيقتان} few {{count} دقائق} many {{count} دقيقة} other {{count} دقيقة}}'**
  String patientAppMinutes({required num count});

  /// patientApp.missingClinics
  ///
  /// In ar, this message translates to:
  /// **'تعذّر الوصول إلى {clinics} الآن'**
  String patientAppMissingClinics({required String clinics});

  /// patientApp.missingClinicsText
  ///
  /// In ar, this message translates to:
  /// **'نعرض الباقي، ونعيد المحاولة وحدنا.'**
  String get patientAppMissingClinicsText;

  /// patientApp.money
  ///
  /// In ar, this message translates to:
  /// **'{amount} {currency, select, SYP {ل.س} TRY {ل.ت} other {دولار}}'**
  String patientAppMoney({required String amount, required String currency});

  /// patientApp.months
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} شهر} one {شهرًا واحدًا} two {شهرين} few {{count} أشهر} many {{count} شهرًا} other {{count} شهر}}'**
  String patientAppMonths({required num count});

  /// patientApp.moreTime
  ///
  /// In ar, this message translates to:
  /// **'أحتاج وقتًا أكثر'**
  String get patientAppMoreTime;

  /// patientApp.morning
  ///
  /// In ar, this message translates to:
  /// **'صباحًا'**
  String get patientAppMorning;

  /// patientApp.move
  ///
  /// In ar, this message translates to:
  /// **'انقل الموعد'**
  String get patientAppMove;

  /// patientApp.moveAsked
  ///
  /// In ar, this message translates to:
  /// **'طلبت نقله إلى {when}'**
  String patientAppMoveAsked({required String when});

  /// patientApp.moveAskedText
  ///
  /// In ar, this message translates to:
  /// **'تردّ العيادة قبل {until}. موعدك الحالي لك حتى ذلك الحين.'**
  String patientAppMoveAskedText({required String until});

  /// patientApp.moveByPhone
  ///
  /// In ar, this message translates to:
  /// **'النقل عند هذه العيادة بالهاتف.'**
  String get patientAppMoveByPhone;

  /// patientApp.moveHandled
  ///
  /// In ar, this message translates to:
  /// **'ردّت العيادة على الطلب قبل قليل.'**
  String get patientAppMoveHandled;

  /// patientApp.moveInstead
  ///
  /// In ar, this message translates to:
  /// **'انقله بدل ذلك'**
  String get patientAppMoveInstead;

  /// patientApp.moveIntro
  ///
  /// In ar, this message translates to:
  /// **'الموعد الآن: {when}. يبقى لك حتى تثبّت الجديد.'**
  String patientAppMoveIntro({required String when});

  /// patientApp.moveLate
  ///
  /// In ar, this message translates to:
  /// **'انتهت مهلة النقل من التطبيق. اتصل بالعيادة.'**
  String get patientAppMoveLate;

  /// patientApp.moveNoText
  ///
  /// In ar, this message translates to:
  /// **'موعدك {when} كما هو.'**
  String patientAppMoveNoText({required String when});

  /// patientApp.moveNoTitle
  ///
  /// In ar, this message translates to:
  /// **'لم تقبل العيادة النقل'**
  String get patientAppMoveNoTitle;

  /// patientApp.moveNone
  ///
  /// In ar, this message translates to:
  /// **'لا وقت متاح للنقل إليه الآن. جرّب لاحقًا أو اتصل بالعيادة.'**
  String get patientAppMoveNone;

  /// patientApp.moveOverlaps
  ///
  /// In ar, this message translates to:
  /// **'لهذا الشخص موعد آخر في الوقت نفسه.'**
  String get patientAppMoveOverlaps;

  /// patientApp.movePick
  ///
  /// In ar, this message translates to:
  /// **'اختر الوقت الجديد'**
  String get patientAppMovePick;

  /// patientApp.moveTaken
  ///
  /// In ar, this message translates to:
  /// **'حُجز هذا الوقت قبلك بلحظات. اختر وقتًا آخر.'**
  String get patientAppMoveTaken;

  /// patientApp.moveTitle
  ///
  /// In ar, this message translates to:
  /// **'نقل الموعد'**
  String get patientAppMoveTitle;

  /// patientApp.moveTo
  ///
  /// In ar, this message translates to:
  /// **'انقله إلى {when}'**
  String patientAppMoveTo({required String when});

  /// patientApp.moveUnansweredTitle
  ///
  /// In ar, this message translates to:
  /// **'لم تردّ العيادة على النقل'**
  String get patientAppMoveUnansweredTitle;

  /// patientApp.moveWaits
  ///
  /// In ar, this message translates to:
  /// **'ينتظر طلب نقل سابق ردّ العيادة.'**
  String get patientAppMoveWaits;

  /// patientApp.movedSay
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {نُقل موعدك إلى {when}} f {نُقل موعد {name} إلى {when}} other {نُقل موعد {name} إلى {when}}}'**
  String patientAppMovedSay({
    required String name,
    required String when,
    required String who,
  });

  /// patientApp.movedText
  ///
  /// In ar, this message translates to:
  /// **'كان {from} وصار {to}.'**
  String patientAppMovedText({required String from, required String to});

  /// patientApp.movedTitle
  ///
  /// In ar, this message translates to:
  /// **'نقلت العيادة الموعد'**
  String get patientAppMovedTitle;

  /// patientApp.movesUsedText
  ///
  /// In ar, this message translates to:
  /// **'للنقل مرة أخرى اتصل بالعيادة. الإلغاء ما زال متاحًا.'**
  String get patientAppMovesUsedText;

  /// patientApp.movesUsedTitle
  ///
  /// In ar, this message translates to:
  /// **'لا نقل آخر من التطبيق'**
  String get patientAppMovesUsedTitle;

  /// patientApp.name
  ///
  /// In ar, this message translates to:
  /// **'شفاء'**
  String get patientAppName;

  /// patientApp.nearWhen
  ///
  /// In ar, this message translates to:
  /// **'{day, select, today {اليوم {time}} tomorrow {غدًا {time}} other {{weekday} {date}}}'**
  String patientAppNearWhen({
    required String date,
    required String day,
    required String time,
    required String weekday,
  });

  /// patientApp.nearestTimes
  ///
  /// In ar, this message translates to:
  /// **'أقرب الأوقات'**
  String get patientAppNearestTimes;

  /// patientApp.newNumberCloses
  ///
  /// In ar, this message translates to:
  /// **'يُغلق الحساب القديم عن هذا الرقم'**
  String get patientAppNewNumberCloses;

  /// patientApp.newNumberClosesText
  ///
  /// In ar, this message translates to:
  /// **'يستعيده صاحبه من العيادة'**
  String get patientAppNewNumberClosesText;

  /// patientApp.newNumberIntro
  ///
  /// In ar, this message translates to:
  /// **'نبدأ لك حسابًا فارغًا على هذا الرقم.'**
  String get patientAppNewNumberIntro;

  /// patientApp.newNumberNothing
  ///
  /// In ar, this message translates to:
  /// **'لن ترى شيئًا من الحساب القديم'**
  String get patientAppNewNumberNothing;

  /// patientApp.newNumberStart
  ///
  /// In ar, this message translates to:
  /// **'ابدأ حسابًا جديدًا'**
  String get patientAppNewNumberStart;

  /// patientApp.newNumberTitle
  ///
  /// In ar, this message translates to:
  /// **'رقم جديد لك؟'**
  String get patientAppNewNumberTitle;

  /// patientApp.nextFull
  ///
  /// In ar, this message translates to:
  /// **'اكتملت أرقام اليوم'**
  String get patientAppNextFull;

  /// patientApp.nextNone
  ///
  /// In ar, this message translates to:
  /// **'لا وقت متاح قريبًا'**
  String get patientAppNextNone;

  /// patientApp.nextNumber
  ///
  /// In ar, this message translates to:
  /// **'رقم {number} في الدور، نحو {when}'**
  String patientAppNextNumber({required String number, required String when});

  /// patientApp.nextSlot
  ///
  /// In ar, this message translates to:
  /// **'أقرب وقت: {when}'**
  String patientAppNextSlot({required String when});

  /// patientApp.nextUnread
  ///
  /// In ar, this message translates to:
  /// **'الأوقات في صفحة الطبيب'**
  String get patientAppNextUnread;

  /// patientApp.noCalendarHere
  ///
  /// In ar, this message translates to:
  /// **'لا تطبيق تقويم على هذا الهاتف.'**
  String get patientAppNoCalendarHere;

  /// patientApp.noFileText
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {تستطيع الحجز الآن. تنشئ العيادة ملفك عند أول زيارة.} f {تستطيع الحجز لها الآن. تنشئ العيادة ملفها عند أول زيارة.} other {تستطيع الحجز له الآن. تنشئ العيادة ملفه عند أول زيارة.}}'**
  String patientAppNoFileText({required String who});

  /// patientApp.noMapHere
  ///
  /// In ar, this message translates to:
  /// **'لا تطبيق خرائط على هذا الهاتف. العنوان مكتوب هنا.'**
  String get patientAppNoMapHere;

  /// patientApp.noWhatsAppAlone
  ///
  /// In ar, this message translates to:
  /// **'لم نستطع فتح واتساب. أرسل من واتساب رقمك إلى {phone} هذا النص كاملًا: {message}'**
  String patientAppNoWhatsAppAlone({
    required String message,
    required String phone,
  });

  /// patientApp.noWhatsAppHere
  ///
  /// In ar, this message translates to:
  /// **'لم نستطع فتح واتساب. أرسل الرمز بنفسك أو ادخل من الاستقبال.'**
  String get patientAppNoWhatsAppHere;

  /// patientApp.notFoundText
  ///
  /// In ar, this message translates to:
  /// **'ربما تغيّر مكانها. ابدأ من الرئيسية.'**
  String get patientAppNotFoundText;

  /// patientApp.notFoundTitle
  ///
  /// In ar, this message translates to:
  /// **'لم نجد هذه الصفحة'**
  String get patientAppNotFoundTitle;

  /// patientApp.notNow
  ///
  /// In ar, this message translates to:
  /// **'ليس الآن'**
  String get patientAppNotNow;

  /// patientApp.notTodayPlain
  ///
  /// In ar, this message translates to:
  /// **'تتابعه من هنا يوم الموعد.'**
  String get patientAppNotTodayPlain;

  /// patientApp.notTodayText
  ///
  /// In ar, this message translates to:
  /// **'تتابعه من هنا يوم {when}.'**
  String patientAppNotTodayText({required String when});

  /// patientApp.notTodayTitle
  ///
  /// In ar, this message translates to:
  /// **'الدور يُفتح يوم الموعد'**
  String get patientAppNotTodayTitle;

  /// patientApp.nothingTodayText
  ///
  /// In ar, this message translates to:
  /// **'ربما موعدكم في فرع آخر أو يوم آخر. راجع مواعيدك أو اسأل الاستقبال.'**
  String get patientAppNothingTodayText;

  /// patientApp.nothingTodayTitle
  ///
  /// In ar, this message translates to:
  /// **'لا موعد لكم اليوم هنا'**
  String get patientAppNothingTodayTitle;

  /// patientApp.noticeAccepted
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {قُبل طلب موعد {name}} other {قُبل طلب الموعد}}'**
  String patientAppNoticeAccepted({
    required String name,
    required String named,
  });

  /// patientApp.noticeAccess
  ///
  /// In ar, this message translates to:
  /// **'تغيّر من يرى أوراقك'**
  String get patientAppNoticeAccess;

  /// patientApp.noticeAccessText
  ///
  /// In ar, this message translates to:
  /// **'افتح التطبيق لتراه.'**
  String get patientAppNoticeAccessText;

  /// patientApp.noticeBack
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {{name}: عاد الدور بعد توقفه} other {عاد الدور بعد توقفه}}'**
  String patientAppNoticeBack({required String name, required String named});

  /// patientApp.noticeBookAgain
  ///
  /// In ar, this message translates to:
  /// **'احجز موعدًا آخر'**
  String get patientAppNoticeBookAgain;

  /// patientApp.noticeBooked
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {ثُبّت موعد {name}} other {ثُبّت موعد}}'**
  String patientAppNoticeBooked({required String name, required String named});

  /// patientApp.noticeCalled
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {{name}: تفضّل إلى {room}} other {تفضّل إلى {room}}}'**
  String patientAppNoticeCalled({
    required String name,
    required String named,
    required String room,
  });

  /// patientApp.noticeCancel
  ///
  /// In ar, this message translates to:
  /// **'إلغاء'**
  String get patientAppNoticeCancel;

  /// patientApp.noticeCancelWaits
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {يُلغى موعد {name} حين يعود الاتصال} other {يُلغى الموعد حين يعود الاتصال}}'**
  String patientAppNoticeCancelWaits({
    required String name,
    required String named,
  });

  /// patientApp.noticeCancelled
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {أُلغي موعد {name}} other {أُلغي موعد}}'**
  String patientAppNoticeCancelled({
    required String name,
    required String named,
  });

  /// patientApp.noticeCancelling
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {يُلغى موعد {name} بعد {seconds}} other {يُلغى الموعد بعد {seconds}}}'**
  String patientAppNoticeCancelling({
    required String name,
    required String named,
    required String seconds,
  });

  /// patientApp.noticeChannel
  ///
  /// In ar, this message translates to:
  /// **'مواعيد'**
  String get patientAppNoticeChannel;

  /// patientApp.noticeChartPhone
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {تغيّر رقم ملف {name} في العيادة} other {تغيّر رقم ملف في العيادة}}'**
  String patientAppNoticeChartPhone({
    required String name,
    required String named,
  });

  /// patientApp.noticeConfirm
  ///
  /// In ar, this message translates to:
  /// **'تأكيد'**
  String get patientAppNoticeConfirm;

  /// patientApp.noticeConfirmWaits
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {يُرسل تأكيد حضور {name} حين يعود الاتصال} other {يُرسل التأكيد حين يعود الاتصال}}'**
  String patientAppNoticeConfirmWaits({
    required String name,
    required String named,
  });

  /// patientApp.noticeConfirmed
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {أكّدت حضور {name}} other {أكّدت الحضور}}'**
  String patientAppNoticeConfirmed({
    required String name,
    required String named,
  });

  /// patientApp.noticeDeclined
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {لم يُقبل طلب موعد {name}} other {لم يُقبل طلب الموعد}}'**
  String patientAppNoticeDeclined({
    required String name,
    required String named,
  });

  /// patientApp.noticeDelay
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {تأخر دور {name} نحو {minutes}} other {تأخر الدور نحو {minutes}}}'**
  String patientAppNoticeDelay({
    required String minutes,
    required String name,
    required String named,
  });

  /// patientApp.noticeDelayOver
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {موعد {name} في وقته} other {الموعد في وقته}}'**
  String patientAppNoticeDelayOver({
    required String name,
    required String named,
  });

  /// patientApp.noticeDelayOverText
  ///
  /// In ar, this message translates to:
  /// **'انتهى التأخير'**
  String get patientAppNoticeDelayOverText;

  /// patientApp.noticeDelaySome
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {تأخر دور {name}} other {تأخر الدور}}'**
  String patientAppNoticeDelaySome({
    required String name,
    required String named,
  });

  /// patientApp.noticeDeletion
  ///
  /// In ar, this message translates to:
  /// **'طُلب حذف حسابك'**
  String get patientAppNoticeDeletion;

  /// patientApp.noticeDeletionOn
  ///
  /// In ar, this message translates to:
  /// **'بدأ حذف حسابك'**
  String get patientAppNoticeDeletionOn;

  /// patientApp.noticeDeletionOnText
  ///
  /// In ar, this message translates to:
  /// **'إن لم تطلب ذلك فسجّل الدخول من جديد لتسترجعه.'**
  String get patientAppNoticeDeletionOnText;

  /// patientApp.noticeDeletionRead
  ///
  /// In ar, this message translates to:
  /// **'يمكن أن يبدأ الحذف {when}، إلا إن فُتح التطبيق هنا قبل تأكيده: فتحه يوقف الطلب. إن كان الطلب منك فاحذف الحساب من «حسابي».'**
  String patientAppNoticeDeletionRead({required String when});

  /// patientApp.noticeDeletionText
  ///
  /// In ar, this message translates to:
  /// **'يمكن أن يبدأ الحذف {when}. إن لم يكن الطلب منك فافتح التطبيق ليتوقف. وإن كان الطلب منك فلا تفتح التطبيق على هذا الهاتف قبل أن تؤكد الحذف.'**
  String patientAppNoticeDeletionText({required String when});

  /// patientApp.noticeDevice
  ///
  /// In ar, this message translates to:
  /// **'دخل هاتف جديد إلى حسابك'**
  String get patientAppNoticeDevice;

  /// patientApp.noticeDeviceText
  ///
  /// In ar, this message translates to:
  /// **'إن لم تكن أنت، أنهِ دخوله الآن.'**
  String get patientAppNoticeDeviceText;

  /// patientApp.noticeExpected
  ///
  /// In ar, this message translates to:
  /// **'المتوقع {time}'**
  String patientAppNoticeExpected({required String time});

  /// patientApp.noticeFollowUp
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {حان وقت مراجعة {name}} other {حان وقت المراجعة}}'**
  String patientAppNoticeFollowUp({
    required String name,
    required String named,
  });

  /// patientApp.noticeInstallment
  ///
  /// In ar, this message translates to:
  /// **'تذكير بقسط'**
  String get patientAppNoticeInstallment;

  /// patientApp.noticeInstallmentText
  ///
  /// In ar, this message translates to:
  /// **'اسأل الاستقبال عن المبلغ والموعد'**
  String get patientAppNoticeInstallmentText;

  /// patientApp.noticeLeave
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {انطلق الآن لموعد {name}} other {انطلق الآن}}'**
  String patientAppNoticeLeave({required String name, required String named});

  /// patientApp.noticeMoved
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {نُقل موعد {name}} other {نُقل موعد}}'**
  String patientAppNoticeMoved({required String name, required String named});

  /// patientApp.noticeMovedPush
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {تغيّر وقت موعد {name}} other {تغيّر وقت الموعد}}'**
  String patientAppNoticeMovedPush({
    required String name,
    required String named,
  });

  /// patientApp.noticeMovedTo
  ///
  /// In ar, this message translates to:
  /// **'صار {when}'**
  String patientAppNoticeMovedTo({required String when});

  /// patientApp.noticeNear
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {اقترب دور {name}} other {اقترب الدور}}'**
  String patientAppNoticeNear({required String name, required String named});

  /// patientApp.noticeNearText
  ///
  /// In ar, this message translates to:
  /// **'{who, select, f {بقي أمامها} other {بقي أمامه}} {count, plural, zero {لا أحد} one {مريض واحد} two {مريضان} few {{count} مرضى} many {{count} مريضًا} other {{count} مريض}}'**
  String patientAppNoticeNearText({required num count, required String who});

  /// patientApp.noticeNumber
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {رقم {name} في الدور {number}} other {الرقم في الدور {number}}}'**
  String patientAppNoticeNumber({
    required String name,
    required String named,
    required String number,
  });

  /// patientApp.noticeOpenDevices
  ///
  /// In ar, this message translates to:
  /// **'راجع أجهزتي'**
  String get patientAppNoticeOpenDevices;

  /// patientApp.noticeOpenPaper
  ///
  /// In ar, this message translates to:
  /// **'افتحها'**
  String get patientAppNoticeOpenPaper;

  /// patientApp.noticeOpening
  ///
  /// In ar, this message translates to:
  /// **'هاتف جديد يطلب فتح حسابك'**
  String get patientAppNoticeOpening;

  /// patientApp.noticeOpeningRead
  ///
  /// In ar, this message translates to:
  /// **'يُفتح له {when}، إلا إن فُتح التطبيق هنا قبل ذلك: فتحه يوقف الطلب. إن كان الطلب منك فادخل من الهاتف الجديد برسالة واتساب، أو أرِ هويتك في عيادة أخرى.'**
  String patientAppNoticeOpeningRead({required String when});

  /// patientApp.noticeOpeningText
  ///
  /// In ar, this message translates to:
  /// **'يُفتح له {when}. إن لم يكن الطلب منك فافتح التطبيق ليتوقف. وإن كان الطلب منك فلا تفتح التطبيق على هذا الهاتف قبل ذلك.'**
  String patientAppNoticeOpeningText({required String when});

  /// patientApp.noticePaper
  ///
  /// In ar, this message translates to:
  /// **'ورقة جديدة من العيادة'**
  String get patientAppNoticePaper;

  /// patientApp.noticeReminder
  ///
  /// In ar, this message translates to:
  /// **'{day, select, today {{named, select, yes {موعد {name} اليوم} other {موعد اليوم}}} tomorrow {{named, select, yes {موعد {name} غدًا} other {موعد غدًا}}} other {{named, select, yes {تذكير بموعد {name}} other {تذكير بموعد}}}}'**
  String patientAppNoticeReminder({
    required String day,
    required String name,
    required String named,
  });

  /// patientApp.noticeSoon
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {اقترب موعد {name}} other {اقترب الموعد}}'**
  String patientAppNoticeSoon({required String name, required String named});

  /// patientApp.noticeTurnAt
  ///
  /// In ar, this message translates to:
  /// **'الدور نحو {time}'**
  String patientAppNoticeTurnAt({required String time});

  /// patientApp.noticeTurnInside
  ///
  /// In ar, this message translates to:
  /// **'الآن {number}'**
  String patientAppNoticeTurnInside({required String number});

  /// patientApp.noticeTurnNone
  ///
  /// In ar, this message translates to:
  /// **'لم يبدأ الدور بعد'**
  String get patientAppNoticeTurnNone;

  /// patientApp.noticeTurnNow
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {دور {name}} other {الدور}}'**
  String patientAppNoticeTurnNow({required String name, required String named});

  /// patientApp.noticeTurnNumber
  ///
  /// In ar, this message translates to:
  /// **'{who, select, f {رقمها {number}} other {رقمه {number}}}'**
  String patientAppNoticeTurnNumber({
    required String number,
    required String who,
  });

  /// patientApp.noticeTurnRead
  ///
  /// In ar, this message translates to:
  /// **'حُدّث {time}'**
  String patientAppNoticeTurnRead({required String time});

  /// patientApp.noticeTurnRunning
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {أمام {name} {ahead}} other {أمامك {ahead}}}'**
  String patientAppNoticeTurnRunning({
    required String ahead,
    required String name,
    required String named,
  });

  /// patientApp.noticeUnanswered
  ///
  /// In ar, this message translates to:
  /// **'{named, select, yes {لم تجب العيادة على طلب {name}} other {لم تجب العيادة على الطلب}}'**
  String patientAppNoticeUnanswered({
    required String name,
    required String named,
  });

  /// patientApp.noticeUnansweredText
  ///
  /// In ar, this message translates to:
  /// **'ولم يبقَ الوقت محجوزًا'**
  String get patientAppNoticeUnansweredText;

  /// patientApp.noticeWhen
  ///
  /// In ar, this message translates to:
  /// **'يوم {weekday} {date} الساعة {time}'**
  String patientAppNoticeWhen({
    required String date,
    required String time,
    required String weekday,
  });

  /// patientApp.noticesAlways
  ///
  /// In ar, this message translates to:
  /// **'التذكير والنداء يصلانك دائمًا ما دام لك موعد.'**
  String get patientAppNoticesAlways;

  /// patientApp.noticesLeaveSwitch
  ///
  /// In ar, this message translates to:
  /// **'تنبيه «انطلق الآن»'**
  String get patientAppNoticesLeaveSwitch;

  /// patientApp.noticesNoneText
  ///
  /// In ar, this message translates to:
  /// **'ليس فيه خدمات Google. يصلك التذكير على واتساب. تابع دورك من شاشة الدور في التطبيق، فلن يرن الهاتف.'**
  String get patientAppNoticesNoneText;

  /// patientApp.noticesNoneTitle
  ///
  /// In ar, this message translates to:
  /// **'لا تصل الإشعارات إلى هذا الهاتف'**
  String get patientAppNoticesNoneTitle;

  /// patientApp.noticesNothing
  ///
  /// In ar, this message translates to:
  /// **'لا يصلك شيء؟'**
  String get patientAppNoticesNothing;

  /// patientApp.noticesNothingText
  ///
  /// In ar, this message translates to:
  /// **'دليل البطارية حسب نوع هاتفك'**
  String get patientAppNoticesNothingText;

  /// patientApp.noticesOffHow
  ///
  /// In ar, this message translates to:
  /// **'يفتحها إعداد هاتفك: الإشعارات، ثم السماح.'**
  String get patientAppNoticesOffHow;

  /// patientApp.noticesOffText
  ///
  /// In ar, this message translates to:
  /// **'لن يرن هاتفك حين يقترب دورك.'**
  String get patientAppNoticesOffText;

  /// patientApp.noticesOffTitle
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات مغلقة'**
  String get patientAppNoticesOffTitle;

  /// patientApp.noticesOnLast
  ///
  /// In ar, this message translates to:
  /// **'آخر إشعار وصل {when}.'**
  String patientAppNoticesOnLast({required String when});

  /// patientApp.noticesOnNone
  ///
  /// In ar, this message translates to:
  /// **'لم يصل إشعار إلى هذا الهاتف بعد.'**
  String get patientAppNoticesOnNone;

  /// patientApp.noticesOnTitle
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات تعمل'**
  String get patientAppNoticesOnTitle;

  /// patientApp.noticesOpenSettings
  ///
  /// In ar, this message translates to:
  /// **'افتح إعدادات الهاتف'**
  String get patientAppNoticesOpenSettings;

  /// patientApp.noticesQuietHow
  ///
  /// In ar, this message translates to:
  /// **'يغيّرها إعداد هاتفك: الإشعارات، ثم «مواعيد»، ثم التنبيه بصوت.'**
  String get patientAppNoticesQuietHow;

  /// patientApp.noticesQuietTitle
  ///
  /// In ar, this message translates to:
  /// **'إشعارات «مواعيد» صامتة'**
  String get patientAppNoticesQuietTitle;

  /// patientApp.noticesTestedFailed
  ///
  /// In ar, this message translates to:
  /// **'لم نستطع إرسال إشعار الآن. جرّب بعد قليل.'**
  String get patientAppNoticesTestedFailed;

  /// patientApp.noticesTestedGood
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات تعمل على هاتفك'**
  String get patientAppNoticesTestedGood;

  /// patientApp.noticesTestedNo
  ///
  /// In ar, this message translates to:
  /// **'لم يظهر'**
  String get patientAppNoticesTestedNo;

  /// patientApp.noticesTestedText
  ///
  /// In ar, this message translates to:
  /// **'هل ظهر على هاتفك؟'**
  String get patientAppNoticesTestedText;

  /// patientApp.noticesTestedTitle
  ///
  /// In ar, this message translates to:
  /// **'أرسلنا إشعارًا تجريبيًا'**
  String get patientAppNoticesTestedTitle;

  /// patientApp.noticesTestedYes
  ///
  /// In ar, this message translates to:
  /// **'نعم، ظهر'**
  String get patientAppNoticesTestedYes;

  /// patientApp.noticesTry
  ///
  /// In ar, this message translates to:
  /// **'جرّب إشعارًا الآن'**
  String get patientAppNoticesTry;

  /// patientApp.noticesTryAgain
  ///
  /// In ar, this message translates to:
  /// **'جرّب إشعارًا'**
  String get patientAppNoticesTryAgain;

  /// patientApp.noticesTurnSwitch
  ///
  /// In ar, this message translates to:
  /// **'الدور المباشر على شاشة القفل'**
  String get patientAppNoticesTurnSwitch;

  /// patientApp.noticesTurnSwitchText
  ///
  /// In ar, this message translates to:
  /// **'يتقدم وحده دون صوت'**
  String get patientAppNoticesTurnSwitchText;

  /// patientApp.numberAround
  ///
  /// In ar, this message translates to:
  /// **'{day, select, today {اليوم} tomorrow {غدًا} other {{weekday} {date}}} · نحو {time}'**
  String patientAppNumberAround({
    required String date,
    required String day,
    required String time,
    required String weekday,
  });

  /// patientApp.numberCancelled
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {أُلغي رقمك} f {أُلغي رقمها} other {أُلغي رقمه}}'**
  String patientAppNumberCancelled({required String who});

  /// patientApp.numberCancelledText
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {خرجت من دور {doctor} اليوم.} f {خرجت {name} من دور {doctor} اليوم.} other {خرج {name} من دور {doctor} اليوم.}}'**
  String patientAppNumberCancelledText({
    required String doctor,
    required String name,
    required String who,
  });

  /// patientApp.numberEstimate
  ///
  /// In ar, this message translates to:
  /// **'الرقم تقدير حتى تثبّته.'**
  String get patientAppNumberEstimate;

  /// patientApp.numberExpected
  ///
  /// In ar, this message translates to:
  /// **'الوقت المتوقع نحو {time}.'**
  String patientAppNumberExpected({required String time});

  /// patientApp.numberExpectedNow
  ///
  /// In ar, this message translates to:
  /// **'الوقت المتوقع نحو {time}. الآن رقم {now}.'**
  String patientAppNumberExpectedNow({
    required String now,
    required String time,
  });

  /// patientApp.numberFromHome
  ///
  /// In ar, this message translates to:
  /// **'تأخذه من بيتك وتتابعه من هنا.'**
  String get patientAppNumberFromHome;

  /// patientApp.numberTake
  ///
  /// In ar, this message translates to:
  /// **'احجز هذا الرقم'**
  String get patientAppNumberTake;

  /// patientApp.numberToday
  ///
  /// In ar, this message translates to:
  /// **'{day, select, today {اليوم} tomorrow {غدًا} other {{weekday} {date}}} · رقم {number}'**
  String patientAppNumberToday({
    required String date,
    required String day,
    required String number,
    required String weekday,
  });

  /// patientApp.numberYours
  ///
  /// In ar, this message translates to:
  /// **'رقمك'**
  String get patientAppNumberYours;

  /// patientApp.numbersFull
  ///
  /// In ar, this message translates to:
  /// **'اكتملت أرقام هذا الدوام'**
  String get patientAppNumbersFull;

  /// patientApp.numbersFullCall
  ///
  /// In ar, this message translates to:
  /// **'للضرورة اتصل بالعيادة.'**
  String get patientAppNumbersFullCall;

  /// patientApp.numbersFullOpens
  ///
  /// In ar, this message translates to:
  /// **'يفتح الدور القادم {when}.'**
  String patientAppNumbersFullOpens({required String when});

  /// patientApp.offlineBand
  ///
  /// In ar, this message translates to:
  /// **'لا اتصال بالإنترنت.'**
  String get patientAppOfflineBand;

  /// patientApp.offlineText
  ///
  /// In ar, this message translates to:
  /// **'نعرض هذا حين يعود الإنترنت.'**
  String get patientAppOfflineText;

  /// patientApp.offlineTitle
  ///
  /// In ar, this message translates to:
  /// **'لا اتصال'**
  String get patientAppOfflineTitle;

  /// patientApp.ok
  ///
  /// In ar, this message translates to:
  /// **'حسنًا'**
  String get patientAppOk;

  /// patientApp.openAppointment
  ///
  /// In ar, this message translates to:
  /// **'افتح الموعد'**
  String get patientAppOpenAppointment;

  /// patientApp.openAppointments
  ///
  /// In ar, this message translates to:
  /// **'افتح مواعيدي'**
  String get patientAppOpenAppointments;

  /// patientApp.openFile
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {افتح ملفي} f {افتح ملفها} other {افتح ملفه}}'**
  String patientAppOpenFile({required String who});

  /// patientApp.openMyFile
  ///
  /// In ar, this message translates to:
  /// **'افتح ملفي الطبي'**
  String get patientAppOpenMyFile;

  /// patientApp.openSaved
  ///
  /// In ar, this message translates to:
  /// **'افتح المحفوظ على هاتفي'**
  String get patientAppOpenSaved;

  /// patientApp.openSavedAppointments
  ///
  /// In ar, this message translates to:
  /// **'افتح مواعيدي المحفوظة'**
  String get patientAppOpenSavedAppointments;

  /// patientApp.openSite
  ///
  /// In ar, this message translates to:
  /// **'افتح الموقع'**
  String get patientAppOpenSite;

  /// patientApp.openTurn
  ///
  /// In ar, this message translates to:
  /// **'افتح الدور'**
  String get patientAppOpenTurn;

  /// patientApp.openingLabel
  ///
  /// In ar, this message translates to:
  /// **'يفتح التطبيق'**
  String get patientAppOpeningLabel;

  /// patientApp.opensLateText
  ///
  /// In ar, this message translates to:
  /// **'لم يُفتح الحساب هنا في موعده. مرّ بالاستقبال مرة أخرى.'**
  String get patientAppOpensLateText;

  /// patientApp.opensLateTitle
  ///
  /// In ar, this message translates to:
  /// **'انتهت المدة'**
  String get patientAppOpensLateTitle;

  /// patientApp.opensNow
  ///
  /// In ar, this message translates to:
  /// **'افتحه الآن برسالة واتساب'**
  String get patientAppOpensNow;

  /// patientApp.opensProve
  ///
  /// In ar, this message translates to:
  /// **'أثبت رقمك من واتساب'**
  String get patientAppOpensProve;

  /// patientApp.opensText
  ///
  /// In ar, this message translates to:
  /// **'أكد الاستقبال رقمك، لكن على هذا الرقم حسابًا من قبل. ننتظر يومًا حمايةً لصاحبه، فلا تستعمله على الهاتف القديم قبل ذلك: استعماله يوقف فتحه هنا. ثم ترى ما يخص هذه العيادة وحدها، إلى أن تثبت رقمك من واتساب. وإن كان واتساب يعمل على رقمك فلا داعي للانتظار.'**
  String get patientAppOpensText;

  /// patientApp.opensTitle
  ///
  /// In ar, this message translates to:
  /// **'يُفتح الحساب هنا {when}'**
  String patientAppOpensTitle({required String when});

  /// patientApp.opensUsedText
  ///
  /// In ar, this message translates to:
  /// **'استُعمل الحساب على هاتف آخر، فتوقف فتحه هنا. إن كان حسابك فأثبت رقمك من واتساب، أو أرِ الاستقبال هويتك. وإن أريتها في عيادة من قبل وتوقف الفتح، فأرها في عيادة أخرى. أما تأكيد الاستقبال لرقمك وحده فلا يفتحه قبل أربعة أسابيع.'**
  String get patientAppOpensUsedText;

  /// patientApp.opensUsedTitle
  ///
  /// In ar, this message translates to:
  /// **'توقف فتح الحساب'**
  String get patientAppOpensUsedTitle;

  /// patientApp.opensWhen
  ///
  /// In ar, this message translates to:
  /// **'{day, select, today {اليوم} tomorrow {غدًا} other {يوم {weekday} {date}}} الساعة {time}'**
  String patientAppOpensWhen({
    required String date,
    required String day,
    required String time,
    required String weekday,
  });

  /// patientApp.otherDay
  ///
  /// In ar, this message translates to:
  /// **'اختر يومًا آخر'**
  String get patientAppOtherDay;

  /// patientApp.otherTime
  ///
  /// In ar, this message translates to:
  /// **'اختر وقتًا آخر'**
  String get patientAppOtherTime;

  /// patientApp.papersCount
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} ورقة} one {ورقة واحدة} two {ورقتان} few {{count} أوراق} many {{count} ورقة} other {{count} ورقة}}'**
  String patientAppPapersCount({required num count});

  /// patientApp.passedNow
  ///
  /// In ar, this message translates to:
  /// **'الآن رقم {number}'**
  String patientAppPassedNow({required String number});

  /// patientApp.passedText
  ///
  /// In ar, this message translates to:
  /// **'نودي {times}. راجع الاستقبال ليعيد الرقم إلى الدور.'**
  String patientAppPassedText({required String times});

  /// patientApp.passedTextNoTime
  ///
  /// In ar, this message translates to:
  /// **'راجع الاستقبال ليعيد الرقم إلى الدور.'**
  String get patientAppPassedTextNoTime;

  /// patientApp.pastEmpty
  ///
  /// In ar, this message translates to:
  /// **'لا مواعيد سابقة'**
  String get patientAppPastEmpty;

  /// patientApp.pastEmptyText
  ///
  /// In ar, this message translates to:
  /// **'تظهر هنا المواعيد بعد انتهائها.'**
  String get patientAppPastEmptyText;

  /// patientApp.pastMore
  ///
  /// In ar, this message translates to:
  /// **'أظهر الأقدم'**
  String get patientAppPastMore;

  /// patientApp.patients
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {لا أحد} one {مريض واحد} two {مريضان} few {{count} مرضى} many {{count} مريضًا} other {{count} مريض}}'**
  String patientAppPatients({required num count});

  /// patientApp.peopleLabel
  ///
  /// In ar, this message translates to:
  /// **'صاحب الموعد'**
  String get patientAppPeopleLabel;

  /// patientApp.personClinics
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {عياداتك} f {عياداتها} other {عياداته}}'**
  String patientAppPersonClinics({required String who});

  /// patientApp.personEdit
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {عدّل بياناتي} f {عدّل بياناتها} other {عدّل بياناته}}'**
  String patientAppPersonEdit({required String who});

  /// patientApp.personGone
  ///
  /// In ar, this message translates to:
  /// **'لم يعد في عائلتك'**
  String get patientAppPersonGone;

  /// patientApp.personGoneText
  ///
  /// In ar, this message translates to:
  /// **'أُزيل من هذا الهاتف أو من هاتف آخر.'**
  String get patientAppPersonGoneText;

  /// patientApp.personHealth
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {معلوماتي الصحية} f {معلوماتها الصحية} other {معلوماته الصحية}}'**
  String patientAppPersonHealth({required String who});

  /// patientApp.personRemove
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {أزلها من عائلتي} other {أزله من عائلتي}}'**
  String patientAppPersonRemove({required String sex});

  /// patientApp.phoneBadSyria
  ///
  /// In ar, this message translates to:
  /// **'الرقم غير صحيح. رقم الجوال السوري {count} أرقام يبدأ بـ {start}'**
  String patientAppPhoneBadSyria({
    required String count,
    required String start,
  });

  /// patientApp.phoneBadTurkiye
  ///
  /// In ar, this message translates to:
  /// **'الرقم غير صحيح. رقم الجوال التركي {count} أرقام بعد الصفر، ويبدأ بـ {start}'**
  String patientAppPhoneBadTurkiye({
    required String count,
    required String start,
  });

  /// patientApp.phoneClinicsText
  ///
  /// In ar, this message translates to:
  /// **'أخبر الاستقبال ليغيّره في ملفك.'**
  String get patientAppPhoneClinicsText;

  /// patientApp.phoneClinicsTitle
  ///
  /// In ar, this message translates to:
  /// **'العيادات تبقي رقمك القديم'**
  String get patientAppPhoneClinicsTitle;

  /// patientApp.phoneCountry
  ///
  /// In ar, this message translates to:
  /// **'البلد'**
  String get patientAppPhoneCountry;

  /// patientApp.phoneGetCode
  ///
  /// In ar, this message translates to:
  /// **'أعطني الرمز'**
  String get patientAppPhoneGetCode;

  /// patientApp.phoneIntro
  ///
  /// In ar, this message translates to:
  /// **'نعطيك رمزًا ترسله لنا من واتساب هذا الرقم، فنتأكد أنه لك.'**
  String get patientAppPhoneIntro;

  /// patientApp.phoneLabel
  ///
  /// In ar, this message translates to:
  /// **'رقم الهاتف'**
  String get patientAppPhoneLabel;

  /// patientApp.phoneMoved
  ///
  /// In ar, this message translates to:
  /// **'صار حسابك على {phone}'**
  String patientAppPhoneMoved({required String phone});

  /// patientApp.phoneNew
  ///
  /// In ar, this message translates to:
  /// **'الرقم الجديد'**
  String get patientAppPhoneNew;

  /// patientApp.phoneNoWhatsApp
  ///
  /// In ar, this message translates to:
  /// **'ليس عندي واتساب'**
  String get patientAppPhoneNoWhatsApp;

  /// patientApp.phoneNow
  ///
  /// In ar, this message translates to:
  /// **'رقمك الآن {phone}. ترسل لنا رمزًا من واتساب الرقم الجديد لنتأكد أنه لك.'**
  String patientAppPhoneNow({required String phone});

  /// patientApp.phoneOldText
  ///
  /// In ar, this message translates to:
  /// **'تستطيع الحجز ومتابعة موعدك من موقع العيادة.'**
  String get patientAppPhoneOldText;

  /// patientApp.phoneOldTitle
  ///
  /// In ar, this message translates to:
  /// **'هاتفك لا يشغّل هذه النسخة'**
  String get patientAppPhoneOldTitle;

  /// patientApp.phoneOnly
  ///
  /// In ar, this message translates to:
  /// **'الحجز بالهاتف فقط'**
  String get patientAppPhoneOnly;

  /// patientApp.phoneOnlyHours
  ///
  /// In ar, this message translates to:
  /// **'بين {from} و{to}.'**
  String patientAppPhoneOnlyHours({required String from, required String to});

  /// patientApp.phoneOnlyHoursBut
  ///
  /// In ar, this message translates to:
  /// **'بين {from} و{to}، عدا {days}.'**
  String patientAppPhoneOnlyHoursBut({
    required String days,
    required String from,
    required String to,
  });

  /// patientApp.phoneOnlyText
  ///
  /// In ar, this message translates to:
  /// **'اتصل بها في أوقات الدوام.'**
  String get patientAppPhoneOnlyText;

  /// patientApp.phoneOnlyTitle
  ///
  /// In ar, this message translates to:
  /// **'هذه العيادة تحجز بالهاتف'**
  String get patientAppPhoneOnlyTitle;

  /// patientApp.phoneSame
  ///
  /// In ar, this message translates to:
  /// **'هذا رقمك الآن.'**
  String get patientAppPhoneSame;

  /// patientApp.phoneTitle
  ///
  /// In ar, this message translates to:
  /// **'رقم هاتفك'**
  String get patientAppPhoneTitle;

  /// patientApp.phoneUsedClosed
  ///
  /// In ar, this message translates to:
  /// **'يُغلق الحساب الآخر عن هذا الرقم'**
  String get patientAppPhoneUsedClosed;

  /// patientApp.phoneUsedKeep
  ///
  /// In ar, this message translates to:
  /// **'ابقَ على رقمي'**
  String get patientAppPhoneUsedKeep;

  /// patientApp.phoneUsedSee
  ///
  /// In ar, this message translates to:
  /// **'لن ترى شيئًا من الحساب الآخر'**
  String get patientAppPhoneUsedSee;

  /// patientApp.phoneUsedTake
  ///
  /// In ar, this message translates to:
  /// **'الرقم صار لي'**
  String get patientAppPhoneUsedTake;

  /// patientApp.phoneUsedText
  ///
  /// In ar, this message translates to:
  /// **'ربما كان الرقم لشخص قبلك. إن صار لك فانقل حسابك إليه.'**
  String get patientAppPhoneUsedText;

  /// patientApp.phoneUsedTitle
  ///
  /// In ar, this message translates to:
  /// **'على {phone} حساب آخر'**
  String patientAppPhoneUsedTitle({required String phone});

  /// patientApp.privacyAgree
  ///
  /// In ar, this message translates to:
  /// **'أوافق وأتابع'**
  String get patientAppPrivacyAgree;

  /// patientApp.privacyAgreed
  ///
  /// In ar, this message translates to:
  /// **'وافقت على نسخة {version}'**
  String patientAppPrivacyAgreed({required String version});

  /// patientApp.privacyChangedMeanwhile
  ///
  /// In ar, this message translates to:
  /// **'تغيّر نص الخصوصية قبل قليل. اقرأه ووافق عليه من جديد.'**
  String get patientAppPrivacyChangedMeanwhile;

  /// patientApp.privacyClinic
  ///
  /// In ar, this message translates to:
  /// **'ملفك الطبي يبقى عند عيادتك'**
  String get patientAppPrivacyClinic;

  /// patientApp.privacyClinicText
  ///
  /// In ar, this message translates to:
  /// **'ترى منه ما أظهرته لك فقط'**
  String get patientAppPrivacyClinicText;

  /// patientApp.privacyClinics
  ///
  /// In ar, this message translates to:
  /// **'عيادات ترى معلوماتي الصحية'**
  String get patientAppPrivacyClinics;

  /// patientApp.privacyDelete
  ///
  /// In ar, this message translates to:
  /// **'تستطيع حذف حسابك في أي وقت'**
  String get patientAppPrivacyDelete;

  /// patientApp.privacyDeleteText
  ///
  /// In ar, this message translates to:
  /// **'من حسابي أو من موقعنا'**
  String get patientAppPrivacyDeleteText;

  /// patientApp.privacyIntro
  ///
  /// In ar, this message translates to:
  /// **'قبل أن تبدأ، هذا ما يحدث لبياناتك.'**
  String get patientAppPrivacyIntro;

  /// patientApp.privacyKept
  ///
  /// In ar, this message translates to:
  /// **'نحفظ رقمك واسمك وأفراد عائلتك'**
  String get patientAppPrivacyKept;

  /// patientApp.privacyKeptText
  ///
  /// In ar, this message translates to:
  /// **'لنربطك بمواعيدك'**
  String get patientAppPrivacyKeptText;

  /// patientApp.privacyMustAgree
  ///
  /// In ar, this message translates to:
  /// **'تغيّر النص، ولم توافق عليه بعد'**
  String get patientAppPrivacyMustAgree;

  /// patientApp.privacyNoAds
  ///
  /// In ar, this message translates to:
  /// **'لا إعلانات ولا بيع بيانات'**
  String get patientAppPrivacyNoAds;

  /// patientApp.privacyReadAll
  ///
  /// In ar, this message translates to:
  /// **'اقرأ النص الكامل'**
  String get patientAppPrivacyReadAll;

  /// patientApp.privacyTextTitle
  ///
  /// In ar, this message translates to:
  /// **'نص الخصوصية'**
  String get patientAppPrivacyTextTitle;

  /// patientApp.privacyTitle
  ///
  /// In ar, this message translates to:
  /// **'خصوصيتك'**
  String get patientAppPrivacyTitle;

  /// patientApp.privacyVersion
  ///
  /// In ar, this message translates to:
  /// **'نسخة {version} · {date}'**
  String patientAppPrivacyVersion({
    required String date,
    required String version,
  });

  /// patientApp.proveAfter
  ///
  /// In ar, this message translates to:
  /// **'بعد أن تثبته:'**
  String get patientAppProveAfter;

  /// patientApp.proveAll
  ///
  /// In ar, this message translates to:
  /// **'ترى هنا كل عياداتك'**
  String get patientAppProveAll;

  /// patientApp.proveAnswer
  ///
  /// In ar, this message translates to:
  /// **'ترد على خطط علاجك من التطبيق'**
  String get patientAppProveAnswer;

  /// patientApp.proveDone
  ///
  /// In ar, this message translates to:
  /// **'تأكدنا أن الرقم معك. ترى الآن كل عياداتك، وترد على خططك من هنا.'**
  String get patientAppProveDone;

  /// patientApp.proveFirstText
  ///
  /// In ar, this message translates to:
  /// **'لم نتأكد بعد أن هذا الرقم معك. أثبته، ثم تستطيع تغييره.'**
  String get patientAppProveFirstText;

  /// patientApp.proveFirstTitle
  ///
  /// In ar, this message translates to:
  /// **'أثبت رقمك الحالي أولًا'**
  String get patientAppProveFirstTitle;

  /// patientApp.proveGo
  ///
  /// In ar, this message translates to:
  /// **'أثبت رقمي'**
  String get patientAppProveGo;

  /// patientApp.proveIntro
  ///
  /// In ar, this message translates to:
  /// **'رقمك مسجّل في العيادة، ولم نتأكد بعد أنه معك. نعطيك رمزًا ترسله لنا من واتساب هذا الرقم.'**
  String get patientAppProveIntro;

  /// patientApp.proveNoWhatsApp
  ///
  /// In ar, this message translates to:
  /// **'إن لم يكن على هذا الرقم واتساب، يبقى حسابك كما هو وترد على خططك في العيادة.'**
  String get patientAppProveNoWhatsApp;

  /// patientApp.proveOthers
  ///
  /// In ar, this message translates to:
  /// **'إن فتح الاستقبال حسابك على هاتف آخر، يُغلق هناك'**
  String get patientAppProveOthers;

  /// patientApp.proveOthersText
  ///
  /// In ar, this message translates to:
  /// **'ويبقى مفتوحًا على هذا الهاتف.'**
  String get patientAppProveOthersText;

  /// patientApp.proveStuck
  ///
  /// In ar, this message translates to:
  /// **'حسابك باقٍ كما هو، وتستطيع الرد على خطتك في العيادة.'**
  String get patientAppProveStuck;

  /// patientApp.receptionText
  ///
  /// In ar, this message translates to:
  /// **'حماية لصاحب الحساب، لا يُفتح بعد الآن إلا في عيادة. خذ معك هويتك وهاتفك.'**
  String get patientAppReceptionText;

  /// patientApp.receptionTitle
  ///
  /// In ar, this message translates to:
  /// **'يلزم أن تمرّ بالاستقبال'**
  String get patientAppReceptionTitle;

  /// patientApp.reconsentIntro
  ///
  /// In ar, this message translates to:
  /// **'هذا ما تغيّر في نسخة {date}:'**
  String patientAppReconsentIntro({required String date});

  /// patientApp.reconsentTitle
  ///
  /// In ar, this message translates to:
  /// **'تغيّر نص الخصوصية'**
  String get patientAppReconsentTitle;

  /// patientApp.reconsentWithout
  ///
  /// In ar, this message translates to:
  /// **'إن لم توافق تستطيع قراءة أوراقك وحذف حسابك، ولا تستطيع الحجز.'**
  String get patientAppReconsentWithout;

  /// patientApp.recoverAgain
  ///
  /// In ar, this message translates to:
  /// **'ابدأ من جديد'**
  String get patientAppRecoverAgain;

  /// patientApp.recoverIntro
  ///
  /// In ar, this message translates to:
  /// **'إن ذهب رقمك القديم فحسابك ما زال محفوظًا. ننقله إلى هذا الرقم بعد أن يتأكد الاستقبال من هويتك.'**
  String get patientAppRecoverIntro;

  /// patientApp.recoverLateText
  ///
  /// In ar, this message translates to:
  /// **'مضى الموعد ولم يُفتح الحساب هنا. مرّ بالاستقبال مرة أخرى.'**
  String get patientAppRecoverLateText;

  /// patientApp.recoverLateTitle
  ///
  /// In ar, this message translates to:
  /// **'انتهت مدة النقل'**
  String get patientAppRecoverLateTitle;

  /// patientApp.recoverNotEmpty
  ///
  /// In ar, this message translates to:
  /// **'في هذا الحساب مواعيد أو عائلة، فلا ينتقل إليه حساب آخر.'**
  String get patientAppRecoverNotEmpty;

  /// patientApp.recoverOpens
  ///
  /// In ar, this message translates to:
  /// **'يُفتح حسابك هنا {when}'**
  String patientAppRecoverOpens({required String when});

  /// patientApp.recoverOpensStay
  ///
  /// In ar, this message translates to:
  /// **'افتح التطبيق على هذا الهاتف بعد ذلك الموعد، وقبل {when}.'**
  String patientAppRecoverOpensStay({required String when});

  /// patientApp.recoverOpensText
  ///
  /// In ar, this message translates to:
  /// **'تأكد الاستقبال من هويتك. ننتظر يومًا حمايةً لصاحب الحساب، فلا تستعمله على الهاتف القديم قبل ذلك: استعماله يوقف النقل. ثم تُفتح أوراق هذه العيادة، ويفتح لك استقبال كل عيادة أخرى أوراقها.'**
  String get patientAppRecoverOpensText;

  /// patientApp.recoverPhone
  ///
  /// In ar, this message translates to:
  /// **'رقمك القديم'**
  String get patientAppRecoverPhone;

  /// patientApp.recoverScan
  ///
  /// In ar, this message translates to:
  /// **'يكتب الموظف اسمك وسنة ميلادك من الهوية. إن طابقا حسابك القديم ينتقل إلى هنا بعد يوم، أو حالًا إن لم يبقَ مرتبطًا برقم.'**
  String get patientAppRecoverScan;

  /// patientApp.recoverText
  ///
  /// In ar, this message translates to:
  /// **'تعود عائلتك ومواعيدك وأوراق العيادة التي ترى هويتك، ويُغلق الحساب عن الرقم القديم. أوراق العيادات الأخرى يفتحها استقبال كل منها.'**
  String get patientAppRecoverText;

  /// patientApp.recoverTitle
  ///
  /// In ar, this message translates to:
  /// **'استعد حسابك القديم'**
  String get patientAppRecoverTitle;

  /// patientApp.recoverUsedText
  ///
  /// In ar, this message translates to:
  /// **'استُعمل حسابك القديم على هاتف آخر. إن لم تكن أنت من استعمله فأرِ هويتك في عيادة أخرى، فالعيادة نفسها لا تنقله بها قبل أربعة أسابيع.'**
  String get patientAppRecoverUsedText;

  /// patientApp.recoverUsedTitle
  ///
  /// In ar, this message translates to:
  /// **'توقف النقل'**
  String get patientAppRecoverUsedTitle;

  /// patientApp.relation
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {أنت} childF {ابنة} childM {ابن} parentF {أم} parentM {أب} spouseF {زوجة} spouseM {زوج} siblingF {أخت} siblingM {أخ} otherF {قريبة} other {قريب}}'**
  String patientAppRelation({required String who});

  /// patientApp.relationEither
  ///
  /// In ar, this message translates to:
  /// **'{who, select, child {ابن أو ابنة} parent {أب أو أم} spouse {زوج أو زوجة} sibling {أخ أو أخت} other {قرابة أخرى}}'**
  String patientAppRelationEither({required String who});

  /// patientApp.relationLabel
  ///
  /// In ar, this message translates to:
  /// **'صلته بك'**
  String get patientAppRelationLabel;

  /// patientApp.relationYours
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {أنت} childF {ابنتك} childM {ابنك} parentF {أمك} parentM {أبوك} spouseF {زوجتك} spouseM {زوجك} siblingF {أختك} siblingM {أخوك} otherF {قريبتك} other {قريبك}}'**
  String patientAppRelationYours({required String who});

  /// patientApp.removeAppointment
  ///
  /// In ar, this message translates to:
  /// **'لـ{name} موعد {when}'**
  String patientAppRemoveAppointment({
    required String name,
    required String when,
  });

  /// patientApp.removeAppointmentText
  ///
  /// In ar, this message translates to:
  /// **'يبقى محجوزًا في العيادة، ولا تراه هنا. ألغه أولًا إن لم تكن تريده.'**
  String get patientAppRemoveAppointmentText;

  /// patientApp.removeAppointments
  ///
  /// In ar, this message translates to:
  /// **'لـ{name} {count, plural, zero {مواعيد قادمة} one {موعد قادم} two {موعدان قادمان} few {{count} مواعيد قادمة} many {{count} موعدًا قادمًا} other {{count} موعد قادم}}'**
  String patientAppRemoveAppointments({
    required num count,
    required String name,
  });

  /// patientApp.removeAppointmentsText
  ///
  /// In ar, this message translates to:
  /// **'تبقى محجوزة في العيادة، ولا تراها هنا. ألغها أولًا إن لم تكن تريدها.'**
  String get patientAppRemoveAppointmentsText;

  /// patientApp.removeConfirm
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {أزلها} other {أزله}}'**
  String patientAppRemoveConfirm({required String sex});

  /// patientApp.removeOpenAppointments
  ///
  /// In ar, this message translates to:
  /// **'افتح المواعيد'**
  String get patientAppRemoveOpenAppointments;

  /// patientApp.removeText
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {يبقى ملفها عند العيادة، وتُمحى معلوماتها من هذا الحساب.} other {يبقى ملفه عند العيادة، وتُمحى معلوماته من هذا الحساب.}}'**
  String patientAppRemoveText({required String sex});

  /// patientApp.removeTitle
  ///
  /// In ar, this message translates to:
  /// **'تزيل {name} من عائلتك؟'**
  String patientAppRemoveTitle({required String name});

  /// patientApp.restore
  ///
  /// In ar, this message translates to:
  /// **'استعد حسابي'**
  String get patientAppRestore;

  /// patientApp.restoreNot
  ///
  /// In ar, this message translates to:
  /// **'أبقِ الحذف'**
  String get patientAppRestoreNot;

  /// patientApp.restoreSoon
  ///
  /// In ar, this message translates to:
  /// **'طلبت حذف هذا الحساب، ويُحذف نهائيًا بعد أيام.'**
  String get patientAppRestoreSoon;

  /// patientApp.restoreText
  ///
  /// In ar, this message translates to:
  /// **'إن استعدته يعود كل شيء كما كان، ما عدا المواعيد التي أُلغيت.'**
  String get patientAppRestoreText;

  /// patientApp.restoreTitle
  ///
  /// In ar, this message translates to:
  /// **'حسابك قيد الحذف'**
  String get patientAppRestoreTitle;

  /// patientApp.restoreWhen
  ///
  /// In ar, this message translates to:
  /// **'يُحذف نهائيًا يوم {date}.'**
  String patientAppRestoreWhen({required String date});

  /// patientApp.retry
  ///
  /// In ar, this message translates to:
  /// **'أعد المحاولة'**
  String get patientAppRetry;

  /// patientApp.reviewApproval
  ///
  /// In ar, this message translates to:
  /// **'يحتاج موافقة العيادة'**
  String get patientAppReviewApproval;

  /// patientApp.reviewApprovalText
  ///
  /// In ar, this message translates to:
  /// **'تردّ العيادة قبل {when}'**
  String patientAppReviewApprovalText({required String when});

  /// patientApp.reviewArrive
  ///
  /// In ar, this message translates to:
  /// **'احضر قبل {count, plural, zero {{count} دقيقة} one {دقيقة واحدة} two {دقيقتين} few {{count} دقائق} many {{count} دقيقة} other {{count} دقيقة}}'**
  String patientAppReviewArrive({required num count});

  /// patientApp.reviewChange
  ///
  /// In ar, this message translates to:
  /// **'تلغي أو تنقل حتى {when}'**
  String patientAppReviewChange({required String when});

  /// patientApp.reviewChangeText
  ///
  /// In ar, this message translates to:
  /// **'بعدها تتصل بالعيادة'**
  String get patientAppReviewChangeText;

  /// patientApp.reviewNumberChange
  ///
  /// In ar, this message translates to:
  /// **'تلغي حتى يُنادى رقمك'**
  String get patientAppReviewNumberChange;

  /// patientApp.sameDayText
  ///
  /// In ar, this message translates to:
  /// **'{when}. تستطيع نقله بدل حجز ثانٍ.'**
  String patientAppSameDayText({required String when});

  /// patientApp.sameDayTextNone
  ///
  /// In ar, this message translates to:
  /// **'لا يُحجز للشخص موعدان عند الطبيب نفسه في يوم واحد.'**
  String get patientAppSameDayTextNone;

  /// patientApp.sameDayTitle
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {لك موعد مع {doctor} هذا اليوم} other {لـ{name} موعد مع {doctor} هذا اليوم}}'**
  String patientAppSameDayTitle({
    required String doctor,
    required String name,
    required String who,
  });

  /// patientApp.save
  ///
  /// In ar, this message translates to:
  /// **'احفظ'**
  String get patientAppSave;

  /// patientApp.savedAsOf
  ///
  /// In ar, this message translates to:
  /// **'كما كانت يوم {date}. للتغيير اتصل بالعيادة.'**
  String patientAppSavedAsOf({required String date});

  /// patientApp.savedAsOfUpdate
  ///
  /// In ar, this message translates to:
  /// **'كما كانت يوم {date}. للتغيير حدّث التطبيق أو اتصل بالعيادة.'**
  String patientAppSavedAsOfUpdate({required String date});

  /// patientApp.savedEmptyText
  ///
  /// In ar, this message translates to:
  /// **'تظهر هنا المواعيد التي رأيتها على هذا الهاتف.'**
  String get patientAppSavedEmptyText;

  /// patientApp.savedEmptyTitle
  ///
  /// In ar, this message translates to:
  /// **'لا مواعيد محفوظة'**
  String get patientAppSavedEmptyTitle;

  /// patientApp.savedTitle
  ///
  /// In ar, this message translates to:
  /// **'مواعيدي المحفوظة'**
  String get patientAppSavedTitle;

  /// patientApp.scanAgain
  ///
  /// In ar, this message translates to:
  /// **'امسح مجددًا'**
  String get patientAppScanAgain;

  /// patientApp.searchAllAreas
  ///
  /// In ar, this message translates to:
  /// **'كل المناطق'**
  String get patientAppSearchAllAreas;

  /// patientApp.searchAllCities
  ///
  /// In ar, this message translates to:
  /// **'كل المدن'**
  String get patientAppSearchAllCities;

  /// patientApp.searchAllSpecialties
  ///
  /// In ar, this message translates to:
  /// **'كل الاختصاصات'**
  String get patientAppSearchAllSpecialties;

  /// patientApp.searchAreaIn
  ///
  /// In ar, this message translates to:
  /// **'المنطقة في {city}'**
  String patientAppSearchAreaIn({required String city});

  /// patientApp.searchCity
  ///
  /// In ar, this message translates to:
  /// **'المدينة'**
  String get patientAppSearchCity;

  /// patientApp.searchClear
  ///
  /// In ar, this message translates to:
  /// **'امسح البحث'**
  String get patientAppSearchClear;

  /// patientApp.searchClinic
  ///
  /// In ar, this message translates to:
  /// **'عيادة'**
  String get patientAppSearchClinic;

  /// patientApp.searchCount
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {لا أطباء} one {طبيب واحد} two {طبيبان} few {{count} أطباء} many {{count} طبيبًا} other {{count} طبيب}}'**
  String patientAppSearchCount({required num count});

  /// patientApp.searchEverywhere
  ///
  /// In ar, this message translates to:
  /// **'ابحث في كل المدن'**
  String get patientAppSearchEverywhere;

  /// patientApp.searchGuest
  ///
  /// In ar, this message translates to:
  /// **'تتصفح دون حساب. نطلب رقمك عند الحجز فقط.'**
  String get patientAppSearchGuest;

  /// patientApp.searchHint
  ///
  /// In ar, this message translates to:
  /// **'اسم طبيب أو عيادة'**
  String get patientAppSearchHint;

  /// patientApp.searchLabel
  ///
  /// In ar, this message translates to:
  /// **'ابحث'**
  String get patientAppSearchLabel;

  /// patientApp.searchMore
  ///
  /// In ar, this message translates to:
  /// **'أظهر المزيد'**
  String get patientAppSearchMore;

  /// patientApp.searchNone
  ///
  /// In ar, this message translates to:
  /// **'لا طبيب بهذا الاسم'**
  String get patientAppSearchNone;

  /// patientApp.searchNoneChoice
  ///
  /// In ar, this message translates to:
  /// **'لا طبيب بهذا الاختيار'**
  String get patientAppSearchNoneChoice;

  /// patientApp.searchNoneIn
  ///
  /// In ar, this message translates to:
  /// **'لا طبيب بهذا الاسم في {city}'**
  String patientAppSearchNoneIn({required String city});

  /// patientApp.searchNoneText
  ///
  /// In ar, this message translates to:
  /// **'ربما لا تعمل عيادته مع شفاء بعد، أو يعمل في مدينة أخرى.'**
  String get patientAppSearchNoneText;

  /// patientApp.searchOfflineText
  ///
  /// In ar, this message translates to:
  /// **'مواعيدك وأوراقك المفتوحة ما زالت معك.'**
  String get patientAppSearchOfflineText;

  /// patientApp.searchOfflineTitle
  ///
  /// In ar, this message translates to:
  /// **'البحث يحتاج اتصالًا'**
  String get patientAppSearchOfflineTitle;

  /// patientApp.searchOrder
  ///
  /// In ar, this message translates to:
  /// **'الأقرب إلى الاسم أولًا، ثم أقرب وقت متاح.'**
  String get patientAppSearchOrder;

  /// patientApp.searchShow
  ///
  /// In ar, this message translates to:
  /// **'أظهر النتائج'**
  String get patientAppSearchShow;

  /// patientApp.searchSpecialties
  ///
  /// In ar, this message translates to:
  /// **'الاختصاصات'**
  String get patientAppSearchSpecialties;

  /// patientApp.searchSpecialty
  ///
  /// In ar, this message translates to:
  /// **'الاختصاص'**
  String get patientAppSearchSpecialty;

  /// patientApp.seconds
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} ثانية} one {ثانية واحدة} two {ثانيتين} few {{count} ثوانٍ} many {{count} ثانية} other {{count} ثانية}}'**
  String patientAppSeconds({required num count});

  /// patientApp.segmentComing
  ///
  /// In ar, this message translates to:
  /// **'القادمة'**
  String get patientAppSegmentComing;

  /// patientApp.segmentLabel
  ///
  /// In ar, this message translates to:
  /// **'المواعيد'**
  String get patientAppSegmentLabel;

  /// patientApp.segmentPast
  ///
  /// In ar, this message translates to:
  /// **'السابقة'**
  String get patientAppSegmentPast;

  /// patientApp.settingsDevices
  ///
  /// In ar, this message translates to:
  /// **'أجهزتي'**
  String get patientAppSettingsDevices;

  /// patientApp.settingsDevicesCount
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {لا أجهزة} one {جهاز واحد} two {جهازان} few {{count} أجهزة} many {{count} جهازًا} other {{count} جهاز}}'**
  String patientAppSettingsDevicesCount({required num count});

  /// patientApp.settingsHealth
  ///
  /// In ar, this message translates to:
  /// **'معلوماتي الصحية'**
  String get patientAppSettingsHealth;

  /// patientApp.settingsLastMonths
  ///
  /// In ar, this message translates to:
  /// **'آخر {months}'**
  String patientAppSettingsLastMonths({required String months});

  /// patientApp.settingsLock
  ///
  /// In ar, this message translates to:
  /// **'قفل ملفي الطبي'**
  String get patientAppSettingsLock;

  /// patientApp.settingsLook
  ///
  /// In ar, this message translates to:
  /// **'المظهر'**
  String get patientAppSettingsLook;

  /// patientApp.settingsNotices
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات'**
  String get patientAppSettingsNotices;

  /// patientApp.settingsNoticesInApp
  ///
  /// In ar, this message translates to:
  /// **'في التطبيق فقط'**
  String get patientAppSettingsNoticesInApp;

  /// patientApp.settingsNoticesOff
  ///
  /// In ar, this message translates to:
  /// **'مغلقة'**
  String get patientAppSettingsNoticesOff;

  /// patientApp.settingsNoticesOn
  ///
  /// In ar, this message translates to:
  /// **'تعمل'**
  String get patientAppSettingsNoticesOn;

  /// patientApp.settingsOff
  ///
  /// In ar, this message translates to:
  /// **'غير مفعّل'**
  String get patientAppSettingsOff;

  /// patientApp.settingsOn
  ///
  /// In ar, this message translates to:
  /// **'مفعّل'**
  String get patientAppSettingsOn;

  /// patientApp.settingsOpenings
  ///
  /// In ar, this message translates to:
  /// **'من فتح ملفي في العيادة'**
  String get patientAppSettingsOpenings;

  /// patientApp.settingsPeople
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {لا أحد} one {فرد واحد} two {فردان} few {{count} أفراد} many {{count} فردًا} other {{count} فرد}}'**
  String patientAppSettingsPeople({required num count});

  /// patientApp.settingsPhone
  ///
  /// In ar, this message translates to:
  /// **'رقم هاتفي'**
  String get patientAppSettingsPhone;

  /// patientApp.settingsPrivacy
  ///
  /// In ar, this message translates to:
  /// **'الخصوصية'**
  String get patientAppSettingsPrivacy;

  /// patientApp.settingsSee
  ///
  /// In ar, this message translates to:
  /// **'من يرى بياناتي'**
  String get patientAppSettingsSee;

  /// patientApp.settingsViewers
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {لا أحد} one {شخص واحد} two {شخصان} few {{count} أشخاص} many {{count} شخصًا} other {{count} شخص}}'**
  String patientAppSettingsViewers({required num count});

  /// patientApp.sex
  ///
  /// In ar, this message translates to:
  /// **'الجنس'**
  String get patientAppSex;

  /// patientApp.sexMissing
  ///
  /// In ar, this message translates to:
  /// **'اختر أنثى أو ذكر'**
  String get patientAppSexMissing;

  /// patientApp.shareAllergies
  ///
  /// In ar, this message translates to:
  /// **'حساسية: {items}'**
  String patientAppShareAllergies({required String items});

  /// patientApp.shareAsk
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {تشارك العيادة ما كتبته عن صحتك؟ يساعد الطبيب على تجنب دواء يؤذيك.} f {تشارك العيادة ما كتبته عن صحة {name}؟ يساعد الطبيب على تجنب دواء يؤذيها.} other {تشارك العيادة ما كتبته عن صحة {name}؟ يساعد الطبيب على تجنب دواء يؤذيه.}}'**
  String patientAppShareAsk({required String name, required String who});

  /// patientApp.shareBlood
  ///
  /// In ar, this message translates to:
  /// **'زمرة الدم: {group}'**
  String patientAppShareBlood({required String group});

  /// patientApp.shareChronic
  ///
  /// In ar, this message translates to:
  /// **'أمراض مزمنة: {items}'**
  String patientAppShareChronic({required String items});

  /// patientApp.shareIt
  ///
  /// In ar, this message translates to:
  /// **'شارك'**
  String get patientAppShareIt;

  /// patientApp.shareLocked
  ///
  /// In ar, this message translates to:
  /// **'ما كتبته عن الصحة مقفل بقفل هاتفك.'**
  String get patientAppShareLocked;

  /// patientApp.shareMedicines
  ///
  /// In ar, this message translates to:
  /// **'أدوية: {items}'**
  String patientAppShareMedicines({required String items});

  /// patientApp.shareNo
  ///
  /// In ar, this message translates to:
  /// **'ثبّت دون مشاركة'**
  String get patientAppShareNo;

  /// patientApp.shareNote
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {يظهر في ملفك «ذكره المريض» حتى يؤكده طبيب. تغيّر رأيك متى شئت.} f {يظهر في ملفها «ذكره المريض» حتى يؤكده طبيب. تغيّر رأيك متى شئت.} other {يظهر في ملفه «ذكره المريض» حتى يؤكده طبيب. تغيّر رأيك متى شئت.}}'**
  String patientAppShareNote({required String who});

  /// patientApp.shareNothing
  ///
  /// In ar, this message translates to:
  /// **'لا شيء'**
  String get patientAppShareNothing;

  /// patientApp.shareShow
  ///
  /// In ar, this message translates to:
  /// **'أظهره'**
  String get patientAppShareShow;

  /// patientApp.shareTitle
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {أول حجز لك من التطبيق هنا} other {أول حجز لـ{name} من التطبيق هنا}}'**
  String patientAppShareTitle({required String name, required String who});

  /// patientApp.shareYes
  ///
  /// In ar, this message translates to:
  /// **'شارك وثبّت الموعد'**
  String get patientAppShareYes;

  /// patientApp.showReceptionCode
  ///
  /// In ar, this message translates to:
  /// **'أظهر رمز الاستقبال'**
  String get patientAppShowReceptionCode;

  /// patientApp.signInAtReception
  ///
  /// In ar, this message translates to:
  /// **'الدخول من الاستقبال'**
  String get patientAppSignInAtReception;

  /// patientApp.signInOffline
  ///
  /// In ar, this message translates to:
  /// **'لا اتصال. الدخول الأول يحتاج إنترنت.'**
  String get patientAppSignInOffline;

  /// patientApp.signInWithPhone
  ///
  /// In ar, this message translates to:
  /// **'ادخل برقم هاتفك'**
  String get patientAppSignInWithPhone;

  /// patientApp.signOut
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الخروج'**
  String get patientAppSignOut;

  /// patientApp.signOutAsk
  ///
  /// In ar, this message translates to:
  /// **'تخرج من حسابك؟'**
  String get patientAppSignOutAsk;

  /// patientApp.signOutConfirm
  ///
  /// In ar, this message translates to:
  /// **'اخرج'**
  String get patientAppSignOutConfirm;

  /// patientApp.signOutStay
  ///
  /// In ar, this message translates to:
  /// **'ابقَ'**
  String get patientAppSignOutStay;

  /// patientApp.signOutText
  ///
  /// In ar, this message translates to:
  /// **'تُمحى المواعيد والأوراق المحفوظة على هذا الهاتف، وتعود حين تدخل. لا تصلك الإشعارات حتى ذلك الحين.'**
  String get patientAppSignOutText;

  /// patientApp.signOutUnsentText
  ///
  /// In ar, this message translates to:
  /// **'طلبته دون اتصال، ولن يُرسل إن خرجت الآن.'**
  String get patientAppSignOutUnsentText;

  /// patientApp.signOutUnsentTitle
  ///
  /// In ar, this message translates to:
  /// **'عندك ما لم يُرسل بعد'**
  String get patientAppSignOutUnsentTitle;

  /// patientApp.soonAdultHow
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {كيف توافق {name}؟} other {كيف يوافق {name}؟}}'**
  String patientAppSoonAdultHow({required String name, required String sex});

  /// patientApp.soonAdultText
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {بعدها يُغلق ملفها الطبي عندك حتى توافق هي. تبقى مواعيدها ظاهرة.} other {بعدها يُغلق ملفه الطبي عندك حتى يوافق هو. تبقى مواعيده ظاهرة.}}'**
  String patientAppSoonAdultText({required String sex});

  /// patientApp.soonAdultTitle
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {تبلغ {name} {age} يوم {date}} other {يبلغ {name} {age} يوم {date}}}'**
  String patientAppSoonAdultTitle({
    required String age,
    required String date,
    required String name,
    required String sex,
  });

  /// patientApp.soonText
  ///
  /// In ar, this message translates to:
  /// **'ثم يعود الوقت متاحًا لغيرك.'**
  String get patientAppSoonText;

  /// patientApp.soonTitle
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {انتهى الوقت} one {بقيت ثانية واحدة} two {بقيت ثانيتان} few {بقيت {count} ثوانٍ} many {بقيت {count} ثانية} other {بقيت {count} ثانية}}'**
  String patientAppSoonTitle({required num count});

  /// patientApp.specialty
  ///
  /// In ar, this message translates to:
  /// **'{key, select, general {طب عام} dental {أسنان} other {عظمية}}'**
  String patientAppSpecialty({required String key});

  /// patientApp.stateByClinic
  ///
  /// In ar, this message translates to:
  /// **'ألغته العيادة'**
  String get patientAppStateByClinic;

  /// patientApp.stateByYou
  ///
  /// In ar, this message translates to:
  /// **'ألغيته أنت'**
  String get patientAppStateByYou;

  /// patientApp.stateDeclined
  ///
  /// In ar, this message translates to:
  /// **'لم توافق العيادة'**
  String get patientAppStateDeclined;

  /// patientApp.stateToday
  ///
  /// In ar, this message translates to:
  /// **'دور اليوم'**
  String get patientAppStateToday;

  /// patientApp.stateUnanswered
  ///
  /// In ar, this message translates to:
  /// **'لم تؤكده العيادة'**
  String get patientAppStateUnanswered;

  /// patientApp.stateUnavailable
  ///
  /// In ar, this message translates to:
  /// **'العيادة غير متاحة'**
  String get patientAppStateUnavailable;

  /// patientApp.stateVisited
  ///
  /// In ar, this message translates to:
  /// **'انتهت الزيارة'**
  String get patientAppStateVisited;

  /// patientApp.stoppedText
  ///
  /// In ar, this message translates to:
  /// **'أوقفت العيادة الدور الآن. ننبّهك حين يعود.'**
  String get patientAppStoppedText;

  /// patientApp.stoppedTitle
  ///
  /// In ar, this message translates to:
  /// **'توقف الدور مؤقتًا'**
  String get patientAppStoppedTitle;

  /// patientApp.suitsMe
  ///
  /// In ar, this message translates to:
  /// **'يناسبني'**
  String get patientAppSuitsMe;

  /// patientApp.tabAccount
  ///
  /// In ar, this message translates to:
  /// **'حسابي'**
  String get patientAppTabAccount;

  /// patientApp.tabAppointments
  ///
  /// In ar, this message translates to:
  /// **'مواعيدي'**
  String get patientAppTabAppointments;

  /// patientApp.tabFile
  ///
  /// In ar, this message translates to:
  /// **'ملفي'**
  String get patientAppTabFile;

  /// patientApp.tabHome
  ///
  /// In ar, this message translates to:
  /// **'الرئيسية'**
  String get patientAppTabHome;

  /// patientApp.tabSearch
  ///
  /// In ar, this message translates to:
  /// **'بحث'**
  String get patientAppTabSearch;

  /// patientApp.tabsLabel
  ///
  /// In ar, this message translates to:
  /// **'أقسام التطبيق'**
  String get patientAppTabsLabel;

  /// patientApp.takeBackLate
  ///
  /// In ar, this message translates to:
  /// **'وصل الطلب إلى العيادة قبل أن تتراجع.'**
  String get patientAppTakeBackLate;

  /// patientApp.takenNearest
  ///
  /// In ar, this message translates to:
  /// **'اختر وقتًا آخر. أقرب وقت بعده {when}.'**
  String patientAppTakenNearest({required String when});

  /// patientApp.takenNumberTitle
  ///
  /// In ar, this message translates to:
  /// **'أُخذ هذا الرقم قبلك بلحظات'**
  String get patientAppTakenNumberTitle;

  /// patientApp.takenText
  ///
  /// In ar, this message translates to:
  /// **'اختر وقتًا آخر.'**
  String get patientAppTakenText;

  /// patientApp.takenTitle
  ///
  /// In ar, this message translates to:
  /// **'حُجز {time} قبلك بلحظات'**
  String patientAppTakenTitle({required String time});

  /// patientApp.tellMe
  ///
  /// In ar, this message translates to:
  /// **'نبّهني'**
  String get patientAppTellMe;

  /// patientApp.tellMeAt
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {حين يبقى أمامك} f {حين يبقى أمامها} other {حين يبقى أمامه}} {count, plural, zero {لا أحد} one {مريض واحد} two {مريضان} few {{count} مرضى} many {{count} مريضًا} other {{count} مريض}}'**
  String patientAppTellMeAt({required num count, required String who});

  /// patientApp.tellMeCall
  ///
  /// In ar, this message translates to:
  /// **'عند النداء فقط'**
  String get patientAppTellMeCall;

  /// patientApp.tellMeKept
  ///
  /// In ar, this message translates to:
  /// **'نتذكر اختيارك في المرة القادمة.'**
  String get patientAppTellMeKept;

  /// patientApp.tellMeNot
  ///
  /// In ar, this message translates to:
  /// **'لا تنبّهني'**
  String get patientAppTellMeNot;

  /// patientApp.tellMeNotText
  ///
  /// In ar, this message translates to:
  /// **'يصلك النداء فقط'**
  String get patientAppTellMeNotText;

  /// patientApp.tellMeTitle
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {نبّهني حين يبقى أمامي} f {نبّهني حين يبقى أمامها} other {نبّهني حين يبقى أمامه}}'**
  String patientAppTellMeTitle({required String who});

  /// patientApp.timesUnreadText
  ///
  /// In ar, this message translates to:
  /// **'أعد المحاولة بعد قليل، أو اتصل بالعيادة.'**
  String get patientAppTimesUnreadText;

  /// patientApp.timesUnreadTitle
  ///
  /// In ar, this message translates to:
  /// **'تعذّرت قراءة الأوقات الآن'**
  String get patientAppTimesUnreadTitle;

  /// patientApp.toAppointments
  ///
  /// In ar, this message translates to:
  /// **'إلى مواعيدي'**
  String get patientAppToAppointments;

  /// patientApp.toCalendar
  ///
  /// In ar, this message translates to:
  /// **'أضف إلى التقويم'**
  String get patientAppToCalendar;

  /// patientApp.turnAgain
  ///
  /// In ar, this message translates to:
  /// **'نداء ثانٍ'**
  String get patientAppTurnAgain;

  /// patientApp.turnAhead
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {أمامك} f {أمامها} other {أمامه}}'**
  String patientAppTurnAhead({required String who});

  /// patientApp.turnAheadLater
  ///
  /// In ar, this message translates to:
  /// **'يظهر عدد من ينتظر قبلك بعد وصولك.'**
  String get patientAppTurnAheadLater;

  /// patientApp.turnBegins
  ///
  /// In ar, this message translates to:
  /// **'يبدأ {doctor} {time}. يتحرك الدور بعدها.'**
  String patientAppTurnBegins({required String doctor, required String time});

  /// patientApp.turnCalled
  ///
  /// In ar, this message translates to:
  /// **'نودي عليك'**
  String get patientAppTurnCalled;

  /// patientApp.turnCalledAt
  ///
  /// In ar, this message translates to:
  /// **'نودي {times}'**
  String patientAppTurnCalledAt({required String times});

  /// patientApp.turnExpected
  ///
  /// In ar, this message translates to:
  /// **'الوقت المتوقع'**
  String get patientAppTurnExpected;

  /// patientApp.turnFresh
  ///
  /// In ar, this message translates to:
  /// **'حُدّث الآن · الوقت تقدير وقد يتغير'**
  String get patientAppTurnFresh;

  /// patientApp.turnGo
  ///
  /// In ar, this message translates to:
  /// **'تفضّل إلى {room}'**
  String patientAppTurnGo({required String room});

  /// patientApp.turnInside
  ///
  /// In ar, this message translates to:
  /// **'عند الطبيب'**
  String get patientAppTurnInside;

  /// patientApp.turnLate
  ///
  /// In ar, this message translates to:
  /// **'تأخر {doctor} {minutes}'**
  String patientAppTurnLate({required String doctor, required String minutes});

  /// patientApp.turnLateReason
  ///
  /// In ar, this message translates to:
  /// **'{reason, select, lateStart {بدأ الدوام متأخرًا.} emergency {الطبيب في حالة طارئة.} longVisit {زيارة تطول أكثر من المعتاد.} other {}}'**
  String patientAppTurnLateReason({required String reason});

  /// patientApp.turnLateSome
  ///
  /// In ar, this message translates to:
  /// **'تأخر {doctor}'**
  String patientAppTurnLateSome({required String doctor});

  /// patientApp.turnLateText
  ///
  /// In ar, this message translates to:
  /// **'عدّلنا الوقت المتوقع ووقت انطلاقك.'**
  String get patientAppTurnLateText;

  /// patientApp.turnLeaveBy
  ///
  /// In ar, this message translates to:
  /// **'انطلق نحو {time} إن كان الطريق {minutes}'**
  String patientAppTurnLeaveBy({required String minutes, required String time});

  /// patientApp.turnMine
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {رقمك} f {رقمها} other {رقمه}}'**
  String patientAppTurnMine({required String who});

  /// patientApp.turnMoving
  ///
  /// In ar, this message translates to:
  /// **'الدور يتحرك'**
  String get patientAppTurnMoving;

  /// patientApp.turnNearNone
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {لم يبقَ أحد أمامك.} f {لم يبقَ أحد أمامها.} other {لم يبقَ أحد أمامه.}}'**
  String patientAppTurnNearNone({required String who});

  /// patientApp.turnNearText
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {بقي أمامك} f {بقي أمامها} other {بقي أمامه}} {count, plural, zero {لا أحد} one {مريض واحد} two {مريضان} few {{count} مرضى} many {{count} مريضًا} other {{count} مريض}}.'**
  String patientAppTurnNearText({required num count, required String who});

  /// patientApp.turnNearTitle
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {اقترب دورك} f {اقترب دورها} other {اقترب دوره}}'**
  String patientAppTurnNearTitle({required String who});

  /// patientApp.turnNotStarted
  ///
  /// In ar, this message translates to:
  /// **'لم يبدأ'**
  String get patientAppTurnNotStarted;

  /// patientApp.turnNotStartedYet
  ///
  /// In ar, this message translates to:
  /// **'لم يبدأ الدور'**
  String get patientAppTurnNotStartedYet;

  /// patientApp.turnNow
  ///
  /// In ar, this message translates to:
  /// **'الآن'**
  String get patientAppTurnNow;

  /// patientApp.turnNumber
  ///
  /// In ar, this message translates to:
  /// **'رقم {number}'**
  String patientAppTurnNumber({required String number});

  /// patientApp.turnOf
  ///
  /// In ar, this message translates to:
  /// **'دور {name}'**
  String patientAppTurnOf({required String name});

  /// patientApp.turnOffTitle
  ///
  /// In ar, this message translates to:
  /// **'أُلغي الموعد'**
  String get patientAppTurnOffTitle;

  /// patientApp.turnPassed
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {مرّ دورك} f {مرّ دورها} other {مرّ دوره}}'**
  String patientAppTurnPassed({required String who});

  /// patientApp.turnReadAt
  ///
  /// In ar, this message translates to:
  /// **'آخر تحديث {time} · الوقت تقدير وقد يتغير'**
  String patientAppTurnReadAt({required String time});

  /// patientApp.turnSilentText
  ///
  /// In ar, this message translates to:
  /// **'أبقِ هذه الشاشة أمامك، أو عد إليها كل قليل.'**
  String get patientAppTurnSilentText;

  /// patientApp.turnSilentTitle
  ///
  /// In ar, this message translates to:
  /// **'هذا الهاتف لا يرن حين يقترب الدور'**
  String get patientAppTurnSilentTitle;

  /// patientApp.turnStaleBand
  ///
  /// In ar, this message translates to:
  /// **'لا اتصال. قد يكون الدور تقدّم. اتصل بالعيادة إن كنت قريبًا من موعدك.'**
  String get patientAppTurnStaleBand;

  /// patientApp.turnStopped
  ///
  /// In ar, this message translates to:
  /// **'متوقف مؤقتًا'**
  String get patientAppTurnStopped;

  /// patientApp.turnThen
  ///
  /// In ar, this message translates to:
  /// **'{first} ثم {next}'**
  String patientAppTurnThen({required String first, required String next});

  /// patientApp.turnTime
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {موعدك} f {موعدها} other {موعده}}'**
  String patientAppTurnTime({required String who});

  /// patientApp.turnTitle
  ///
  /// In ar, this message translates to:
  /// **'الدور'**
  String get patientAppTurnTitle;

  /// patientApp.turnToday
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {دورك اليوم} f {دور {name}} other {دور {name}}}'**
  String patientAppTurnToday({required String name, required String who});

  /// patientApp.typeCode
  ///
  /// In ar, this message translates to:
  /// **'اكتب الرمز'**
  String get patientAppTypeCode;

  /// patientApp.typeNoFit
  ///
  /// In ar, this message translates to:
  /// **'لا يتسع لها هذا الوقت، فنعرض أوقاتًا أخرى'**
  String get patientAppTypeNoFit;

  /// patientApp.typesNone
  ///
  /// In ar, this message translates to:
  /// **'لا حجز من التطبيق عند هذا الطبيب الآن. اتصل بالعيادة.'**
  String get patientAppTypesNone;

  /// patientApp.unansweredText
  ///
  /// In ar, this message translates to:
  /// **'لم يُحجز الموعد. اختر وقتًا آخر أو اتصل بها.'**
  String get patientAppUnansweredText;

  /// patientApp.unansweredTitle
  ///
  /// In ar, this message translates to:
  /// **'لم تردّ العيادة في الوقت'**
  String get patientAppUnansweredTitle;

  /// patientApp.unavailableText
  ///
  /// In ar, this message translates to:
  /// **'لا نستطيع تأكيد هذا الموعد من التطبيق الآن.'**
  String get patientAppUnavailableText;

  /// patientApp.unavailableTitle
  ///
  /// In ar, this message translates to:
  /// **'اتصل بالعيادة قبل أن تذهب'**
  String get patientAppUnavailableTitle;

  /// patientApp.understood
  ///
  /// In ar, this message translates to:
  /// **'فهمت'**
  String get patientAppUnderstood;

  /// patientApp.undo
  ///
  /// In ar, this message translates to:
  /// **'تراجع'**
  String get patientAppUndo;

  /// patientApp.undoneText
  ///
  /// In ar, this message translates to:
  /// **'أُلغي تسجيل وصولك وبقي رقمك {number}. إن كنت هنا فأخبر الاستقبال، فهو يسجّلك.'**
  String patientAppUndoneText({required String number});

  /// patientApp.undoneTextTime
  ///
  /// In ar, this message translates to:
  /// **'أُلغي تسجيل وصولك. إن كنت هنا فأخبر الاستقبال، فهو يسجّلك.'**
  String get patientAppUndoneTextTime;

  /// patientApp.undoneTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يجدك الاستقبال في القاعة'**
  String get patientAppUndoneTitle;

  /// patientApp.unlink
  ///
  /// In ar, this message translates to:
  /// **'أزل الربط'**
  String get patientAppUnlink;

  /// patientApp.unlinkShort
  ///
  /// In ar, this message translates to:
  /// **'إزالة'**
  String get patientAppUnlinkShort;

  /// patientApp.unlinkText
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {تختفي أوراقك من هذا الهاتف، ويبقى ملفك عند العيادة كما هو.} f {تختفي أوراق {name} من هذا الهاتف، ويبقى ملفها عند العيادة كما هو.} other {تختفي أوراق {name} من هذا الهاتف، ويبقى ملفه عند العيادة كما هو.}}'**
  String patientAppUnlinkText({required String name, required String who});

  /// patientApp.unlinkTitle
  ///
  /// In ar, this message translates to:
  /// **'تزيل ربط {clinic}؟'**
  String patientAppUnlinkTitle({required String clinic});

  /// patientApp.untilWhen
  ///
  /// In ar, this message translates to:
  /// **'{day, select, today {{time} اليوم} tomorrow {{time} غدًا} other {{time} يوم {weekday} {date}}}'**
  String patientAppUntilWhen({
    required String date,
    required String day,
    required String time,
    required String weekday,
  });

  /// patientApp.updateNow
  ///
  /// In ar, this message translates to:
  /// **'حدّث الآن'**
  String get patientAppUpdateNow;

  /// patientApp.updateText
  ///
  /// In ar, this message translates to:
  /// **'هذه النسخة قديمة ولم تعد تتصل بالعيادات.'**
  String get patientAppUpdateText;

  /// patientApp.updateTitle
  ///
  /// In ar, this message translates to:
  /// **'حدّث التطبيق'**
  String get patientAppUpdateTitle;

  /// patientApp.verified
  ///
  /// In ar, this message translates to:
  /// **'طبيب موثّق'**
  String get patientAppVerified;

  /// patientApp.viewerAtClinic
  ///
  /// In ar, this message translates to:
  /// **'وافقت في العيادة يوم {date}'**
  String patientAppViewerAtClinic({required String date});

  /// patientApp.viewerByPhone
  ///
  /// In ar, this message translates to:
  /// **'وافقت من هاتفك يوم {date}'**
  String patientAppViewerByPhone({required String date});

  /// patientApp.viewerEnd
  ///
  /// In ar, this message translates to:
  /// **'أنهِ'**
  String get patientAppViewerEnd;

  /// patientApp.viewerEndConfirm
  ///
  /// In ar, this message translates to:
  /// **'أغلقه الآن'**
  String get patientAppViewerEndConfirm;

  /// patientApp.viewerEndText
  ///
  /// In ar, this message translates to:
  /// **'يُغلق حالًا. يظهر في الحساب الآخر أن الملف مغلق، ولا يُذكر أنك أغلقته ولا متى.'**
  String get patientAppViewerEndText;

  /// patientApp.viewerEndTitle
  ///
  /// In ar, this message translates to:
  /// **'تغلق ملفك عن {name}؟'**
  String patientAppViewerEndTitle({required String name});

  /// patientApp.viewerUnnamed
  ///
  /// In ar, this message translates to:
  /// **'{who, select, child {من جعلك من أولاده} parent {من جعلك من والديه} spouse {من جعلك شريك حياته} sibling {من جعلك من إخوته} other {من جعلك من أقاربه}}'**
  String patientAppViewerUnnamed({required String who});

  /// patientApp.viewersAdd
  ///
  /// In ar, this message translates to:
  /// **'أضف شخصًا'**
  String get patientAppViewersAdd;

  /// patientApp.viewersGive
  ///
  /// In ar, this message translates to:
  /// **'أعطِ رمزًا'**
  String get patientAppViewersGive;

  /// patientApp.viewersNone
  ///
  /// In ar, this message translates to:
  /// **'لا أحد غيرك يرى ملفك'**
  String get patientAppViewersNone;

  /// patientApp.viewersNoneText
  ///
  /// In ar, this message translates to:
  /// **'إن أردت أن يتابع أحد من عائلتك أوراقك، أعطه رمزًا.'**
  String get patientAppViewersNoneText;

  /// patientApp.viewersOnly
  ///
  /// In ar, this message translates to:
  /// **'لا يرى ملفك أحد غيرهم من عائلتك.'**
  String get patientAppViewersOnly;

  /// patientApp.viewersTitle
  ///
  /// In ar, this message translates to:
  /// **'من يرى ملفي من عائلتي'**
  String get patientAppViewersTitle;

  /// patientApp.visitOver
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {انتهت زيارتك} f {انتهت زيارة {name}} other {انتهت زيارة {name}}}'**
  String patientAppVisitOver({required String name, required String who});

  /// patientApp.visitOverPapers
  ///
  /// In ar, this message translates to:
  /// **'أصدرت العيادة أوراقًا من هذه الزيارة.'**
  String get patientAppVisitOverPapers;

  /// patientApp.visitOverText
  ///
  /// In ar, this message translates to:
  /// **'إن أصدرت العيادة أوراقًا تجدها في «ملفي».'**
  String get patientAppVisitOverText;

  /// patientApp.visitPapers
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} ورقة من هذه الزيارة} one {ورقة واحدة من هذه الزيارة} two {ورقتان من هذه الزيارة} few {{count} أوراق من هذه الزيارة} many {{count} ورقة من هذه الزيارة} other {{count} ورقة من هذه الزيارة}}'**
  String patientAppVisitPapers({required num count});

  /// patientApp.visitPapersTitle
  ///
  /// In ar, this message translates to:
  /// **'أوراق هذه الزيارة'**
  String get patientAppVisitPapersTitle;

  /// patientApp.weekday
  ///
  /// In ar, this message translates to:
  /// **'{day, select, mon {الاثنين} tue {الثلاثاء} wed {الأربعاء} thu {الخميس} fri {الجمعة} sat {السبت} other {الأحد}}'**
  String patientAppWeekday({required String day});

  /// patientApp.welcomeBook
  ///
  /// In ar, this message translates to:
  /// **'احجز لك ولعائلتك'**
  String get patientAppWelcomeBook;

  /// patientApp.welcomeBookText
  ///
  /// In ar, this message translates to:
  /// **'من هاتف واحد'**
  String get patientAppWelcomeBookText;

  /// patientApp.welcomeBrowse
  ///
  /// In ar, this message translates to:
  /// **'تصفّح الأطباء دون حساب'**
  String get patientAppWelcomeBrowse;

  /// patientApp.welcomePapers
  ///
  /// In ar, this message translates to:
  /// **'وصفاتك وتقاريرك معك'**
  String get patientAppWelcomePapers;

  /// patientApp.welcomePapersText
  ///
  /// In ar, this message translates to:
  /// **'تصل حين تصدرها العيادة'**
  String get patientAppWelcomePapersText;

  /// patientApp.welcomeStart
  ///
  /// In ar, this message translates to:
  /// **'ابدأ برقم هاتفك'**
  String get patientAppWelcomeStart;

  /// patientApp.welcomeTitle
  ///
  /// In ar, this message translates to:
  /// **'دورك وأوراقك الطبية على هاتفك'**
  String get patientAppWelcomeTitle;

  /// patientApp.welcomeTurn
  ///
  /// In ar, this message translates to:
  /// **'انتظر في بيتك'**
  String get patientAppWelcomeTurn;

  /// patientApp.welcomeTurnText
  ///
  /// In ar, this message translates to:
  /// **'يصلك تنبيه حين يقترب دورك'**
  String get patientAppWelcomeTurnText;

  /// patientApp.whoTitle
  ///
  /// In ar, this message translates to:
  /// **'لمن الموعد؟'**
  String get patientAppWhoTitle;

  /// patientApp.withdrawAsk
  ///
  /// In ar, this message translates to:
  /// **'تسحب طلب الموعد؟'**
  String get patientAppWithdrawAsk;

  /// patientApp.withdrawAskText
  ///
  /// In ar, this message translates to:
  /// **'{when} مع {doctor}. يعود الوقت متاحًا لغيرك.'**
  String patientAppWithdrawAskText({
    required String doctor,
    required String when,
  });

  /// patientApp.withdrawMove
  ///
  /// In ar, this message translates to:
  /// **'اسحب طلب النقل'**
  String get patientAppWithdrawMove;

  /// patientApp.withdrawRequest
  ///
  /// In ar, this message translates to:
  /// **'اسحب الطلب'**
  String get patientAppWithdrawRequest;

  /// patientApp.yearNone
  ///
  /// In ar, this message translates to:
  /// **'اكتب السنة من أربع خانات'**
  String get patientAppYearNone;

  /// patientFile.add
  ///
  /// In ar, this message translates to:
  /// **'أضف'**
  String get patientFileAdd;

  /// patientFile.addAllergy
  ///
  /// In ar, this message translates to:
  /// **'أضف حساسية'**
  String get patientFileAddAllergy;

  /// patientFile.addChronic
  ///
  /// In ar, this message translates to:
  /// **'أضف مرضًا'**
  String get patientFileAddChronic;

  /// patientFile.addMedicine
  ///
  /// In ar, this message translates to:
  /// **'أضف دواء'**
  String get patientFileAddMedicine;

  /// patientFile.all
  ///
  /// In ar, this message translates to:
  /// **'الكل'**
  String get patientFileAll;

  /// patientFile.askAllergies
  ///
  /// In ar, this message translates to:
  /// **'هل عند {name} حساسية من دواء أو طعام؟'**
  String patientFileAskAllergies({required String name});

  /// patientFile.askBlood
  ///
  /// In ar, this message translates to:
  /// **'ما زمرة دم {name}؟'**
  String patientFileAskBlood({required String name});

  /// patientFile.askChronic
  ///
  /// In ar, this message translates to:
  /// **'هل عند {name} مرض دائم يتابعه طبيب؟'**
  String patientFileAskChronic({required String name});

  /// patientFile.askMedicines
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {هل تأخذ {name} دواء بانتظام الآن؟} other {هل يأخذ {name} دواء بانتظام الآن؟}}'**
  String patientFileAskMedicines({required String name, required String sex});

  /// patientFile.bookFollowUp
  ///
  /// In ar, this message translates to:
  /// **'احجز المراجعة'**
  String get patientFileBookFollowUp;

  /// patientFile.brokenText
  ///
  /// In ar, this message translates to:
  /// **'وصلت ناقصة فلم نعرضها. جرّب مرة أخرى.'**
  String get patientFileBrokenText;

  /// patientFile.brokenTitle
  ///
  /// In ar, this message translates to:
  /// **'لم تُفتح الورقة'**
  String get patientFileBrokenTitle;

  /// patientFile.callClinic
  ///
  /// In ar, this message translates to:
  /// **'اتصل بالعيادة'**
  String get patientFileCallClinic;

  /// patientFile.cancelledReplacedText
  ///
  /// In ar, this message translates to:
  /// **'لا تستعملها. حلّت محلها ورقة أحدث.'**
  String get patientFileCancelledReplacedText;

  /// patientFile.cancelledText
  ///
  /// In ar, this message translates to:
  /// **'لا تستعملها.'**
  String get patientFileCancelledText;

  /// patientFile.cancelledTitle
  ///
  /// In ar, this message translates to:
  /// **'ألغت العيادة هذه الورقة'**
  String get patientFileCancelledTitle;

  /// patientFile.closedAsk
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {اطلب موافقتها} other {اطلب موافقته}}'**
  String patientFileClosedAsk({required String sex});

  /// patientFile.closedOwnText
  ///
  /// In ar, this message translates to:
  /// **'اسأل الاستقبال في عيادتك ليفتحه لك.'**
  String get patientFileClosedOwnText;

  /// patientFile.closedOwnTitle
  ///
  /// In ar, this message translates to:
  /// **'ملفك الطبي مغلق'**
  String get patientFileClosedOwnTitle;

  /// patientFile.closedText
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {ترى مواعيدها. أوراقها تُفتح حين توافق هي.} other {ترى مواعيده. أوراقه تُفتح حين يوافق هو.}}'**
  String patientFileClosedText({required String sex});

  /// patientFile.closedTitle
  ///
  /// In ar, this message translates to:
  /// **'ملف {name} الطبي مغلق'**
  String patientFileClosedTitle({required String name});

  /// patientFile.day
  ///
  /// In ar, this message translates to:
  /// **'{weekday, select, mon {الاثنين} tue {الثلاثاء} wed {الأربعاء} thu {الخميس} fri {الجمعة} sat {السبت} other {الأحد}} {date}'**
  String patientFileDay({required String date, required String weekday});

  /// patientFile.downloadAgain
  ///
  /// In ar, this message translates to:
  /// **'أعد التنزيل'**
  String get patientFileDownloadAgain;

  /// patientFile.editedBefore
  ///
  /// In ar, this message translates to:
  /// **'{field, select, found {تغيّر ما وجده الطبيب.} todo {تغيّر ما عليك فعله.} other {تغيّرت المراجعة.}} كان المكتوب: {before}'**
  String patientFileEditedBefore({
    required String before,
    required String field,
  });

  /// patientFile.editedChanged
  ///
  /// In ar, this message translates to:
  /// **'{field, select, found {تغيّر ما وجده الطبيب.} todo {تغيّر ما عليك فعله.} other {تغيّرت المراجعة.}}'**
  String patientFileEditedChanged({required String field});

  /// patientFile.editedTitle
  ///
  /// In ar, this message translates to:
  /// **'عُدّل يوم {date}'**
  String patientFileEditedTitle({required String date});

  /// patientFile.emptyKindText
  ///
  /// In ar, this message translates to:
  /// **'اختر «الكل» لترى بقية الأوراق.'**
  String get patientFileEmptyKindText;

  /// patientFile.emptyKindTitle
  ///
  /// In ar, this message translates to:
  /// **'لا أوراق من هذا النوع'**
  String get patientFileEmptyKindTitle;

  /// patientFile.emptyText
  ///
  /// In ar, this message translates to:
  /// **'تظهر هنا الوصفات والتقارير حين تصدرها العيادة. ما سبق استعمال العيادة للتطبيق يظهر إن أظهره الطبيب.'**
  String get patientFileEmptyText;

  /// patientFile.emptyTitle
  ///
  /// In ar, this message translates to:
  /// **'لا أوراق بعد'**
  String get patientFileEmptyTitle;

  /// patientFile.exampleAllergy
  ///
  /// In ar, this message translates to:
  /// **'مثال: أسبرين'**
  String get patientFileExampleAllergy;

  /// patientFile.exampleChronic
  ///
  /// In ar, this message translates to:
  /// **'مثال: سكري'**
  String get patientFileExampleChronic;

  /// patientFile.exampleMedicine
  ///
  /// In ar, this message translates to:
  /// **'مثال: دواء الضغط'**
  String get patientFileExampleMedicine;

  /// patientFile.fetching
  ///
  /// In ar, this message translates to:
  /// **'ننزّل الورقة ونتأكد أنها كما أصدرتها العيادة.'**
  String get patientFileFetching;

  /// patientFile.findChart
  ///
  /// In ar, this message translates to:
  /// **'اعثر على ملف'**
  String get patientFileFindChart;

  /// patientFile.goBack
  ///
  /// In ar, this message translates to:
  /// **'تراجع'**
  String get patientFileGoBack;

  /// patientFile.goneText
  ///
  /// In ar, this message translates to:
  /// **'لم تعد متاحة على هذا الحساب. اسأل العيادة إن كنت تحتاجها.'**
  String get patientFileGoneText;

  /// patientFile.goneTitle
  ///
  /// In ar, this message translates to:
  /// **'لم تعد هذه الورقة ظاهرة'**
  String get patientFileGoneTitle;

  /// patientFile.healthAllergies
  ///
  /// In ar, this message translates to:
  /// **'الحساسية'**
  String get patientFileHealthAllergies;

  /// patientFile.healthBlankIntro
  ///
  /// In ar, this message translates to:
  /// **'معلومات قليلة تحميك: يراها الطبيب قبل أن يكتب دواء.'**
  String get patientFileHealthBlankIntro;

  /// patientFile.healthBlood
  ///
  /// In ar, this message translates to:
  /// **'زمرة الدم'**
  String get patientFileHealthBlood;

  /// patientFile.healthChronic
  ///
  /// In ar, this message translates to:
  /// **'أمراض مزمنة'**
  String get patientFileHealthChronic;

  /// patientFile.healthDifference
  ///
  /// In ar, this message translates to:
  /// **'«لا يوجد» غير «لا أعرف»، والطبيب يرى الفرق.'**
  String get patientFileHealthDifference;

  /// patientFile.healthFull
  ///
  /// In ar, this message translates to:
  /// **'لا تتسع القائمة لأكثر من هذا. الباقي يُقال للطبيب.'**
  String get patientFileHealthFull;

  /// patientFile.healthIntro
  ///
  /// In ar, this message translates to:
  /// **'تكتبها مرة واحدة، وتختار أي عيادة تراها.'**
  String get patientFileHealthIntro;

  /// patientFile.healthMedicines
  ///
  /// In ar, this message translates to:
  /// **'أدوية حالية'**
  String get patientFileHealthMedicines;

  /// patientFile.healthNeedItem
  ///
  /// In ar, this message translates to:
  /// **'اكتب ما هو، أو اختر جوابًا آخر.'**
  String get patientFileHealthNeedItem;

  /// patientFile.healthNoClinics
  ///
  /// In ar, this message translates to:
  /// **'تظهر هنا عيادات {name} بعد أول زيارة.'**
  String patientFileHealthNoClinics({required String name});

  /// patientFile.healthNone
  ///
  /// In ar, this message translates to:
  /// **'لا يوجد'**
  String get patientFileHealthNone;

  /// patientFile.healthNotSeen
  ///
  /// In ar, this message translates to:
  /// **'لا تراها'**
  String get patientFileHealthNotSeen;

  /// patientFile.healthPending
  ///
  /// In ar, this message translates to:
  /// **'التعديل محفوظ على هاتفك ويُرسل حين يعود الاتصال.'**
  String get patientFileHealthPending;

  /// patientFile.healthReadOnly
  ///
  /// In ar, this message translates to:
  /// **'كتبها صاحب الملف من حسابه، فتُقرأ هنا ولا تُعدّل.'**
  String get patientFileHealthReadOnly;

  /// patientFile.healthRefusedText
  ///
  /// In ar, this message translates to:
  /// **'لم تقبله العيادات. راجع المعلومات واكتبه من جديد.'**
  String get patientFileHealthRefusedText;

  /// patientFile.healthRefusedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يُحفظ آخر تعديل'**
  String get patientFileHealthRefusedTitle;

  /// patientFile.healthSeen
  ///
  /// In ar, this message translates to:
  /// **'تراها'**
  String get patientFileHealthSeen;

  /// patientFile.healthTitle
  ///
  /// In ar, this message translates to:
  /// **'معلوماتي الصحية'**
  String get patientFileHealthTitle;

  /// patientFile.healthUnanswered
  ///
  /// In ar, this message translates to:
  /// **'لم تُجب بعد'**
  String get patientFileHealthUnanswered;

  /// patientFile.healthUnknown
  ///
  /// In ar, this message translates to:
  /// **'لا أعرف'**
  String get patientFileHealthUnknown;

  /// patientFile.healthWhoSees
  ///
  /// In ar, this message translates to:
  /// **'من يراها'**
  String get patientFileHealthWhoSees;

  /// patientFile.healthYes
  ///
  /// In ar, this message translates to:
  /// **'نعم'**
  String get patientFileHealthYes;

  /// patientFile.kindAttachments
  ///
  /// In ar, this message translates to:
  /// **'صور'**
  String get patientFileKindAttachments;

  /// patientFile.kindLeaves
  ///
  /// In ar, this message translates to:
  /// **'إجازات'**
  String get patientFileKindLeaves;

  /// patientFile.kindPrescriptions
  ///
  /// In ar, this message translates to:
  /// **'وصفات'**
  String get patientFileKindPrescriptions;

  /// patientFile.kindReferrals
  ///
  /// In ar, this message translates to:
  /// **'إحالات'**
  String get patientFileKindReferrals;

  /// patientFile.kindReports
  ///
  /// In ar, this message translates to:
  /// **'تقارير'**
  String get patientFileKindReports;

  /// patientFile.kindSummaries
  ///
  /// In ar, this message translates to:
  /// **'ملخصات'**
  String get patientFileKindSummaries;

  /// patientFile.kindTeeth
  ///
  /// In ar, this message translates to:
  /// **'الأسنان'**
  String get patientFileKindTeeth;

  /// patientFile.kindsLabel
  ///
  /// In ar, this message translates to:
  /// **'نوع الورقة'**
  String get patientFileKindsLabel;

  /// patientFile.listNote
  ///
  /// In ar, this message translates to:
  /// **'أوراق كل العيادات في قائمة واحدة، الأحدث أولًا.'**
  String get patientFileListNote;

  /// patientFile.lockedText
  ///
  /// In ar, this message translates to:
  /// **'يُقفل بعد خمس دقائق من الخروج.'**
  String get patientFileLockedText;

  /// patientFile.lockedTitle
  ///
  /// In ar, this message translates to:
  /// **'ملفك مقفل'**
  String get patientFileLockedTitle;

  /// patientFile.mouthBy
  ///
  /// In ar, this message translates to:
  /// **'كما سجّله الطبيب يوم {date} · {doctor} · {clinic}'**
  String patientFileMouthBy({
    required String clinic,
    required String date,
    required String doctor,
  });

  /// patientFile.mouthFailedText
  ///
  /// In ar, this message translates to:
  /// **'لم يصل الرد من الخادم. ملفك محفوظ.'**
  String get patientFileMouthFailedText;

  /// patientFile.mouthFailedTitle
  ///
  /// In ar, this message translates to:
  /// **'تعذّر فتح المخطط'**
  String get patientFileMouthFailedTitle;

  /// patientFile.mouthFetching
  ///
  /// In ar, this message translates to:
  /// **'يُفتح مخطط الأسنان'**
  String get patientFileMouthFetching;

  /// patientFile.mouthGoneTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يعد هذا المخطط متاحًا'**
  String get patientFileMouthGoneTitle;

  /// patientFile.mouthHas
  ///
  /// In ar, this message translates to:
  /// **'ما في الفم من قبل'**
  String get patientFileMouthHas;

  /// patientFile.mouthHint
  ///
  /// In ar, this message translates to:
  /// **'اضغط أي سن لتعرف ما فيه وما هو مخطط له.'**
  String get patientFileMouthHint;

  /// patientFile.mouthKind
  ///
  /// In ar, this message translates to:
  /// **'{kind, select, found {يحتاج علاجًا} watch {نراقبه} has {عولج} gone {سن غير موجود} plan {علاج مخطط له} other {قلع مخطط له}}'**
  String patientFileMouthKind({required String kind});

  /// patientFile.mouthLeft
  ///
  /// In ar, this message translates to:
  /// **'{to, select, son {يسار ابنك} daughter {يسار ابنتك} other {يسارك}}'**
  String patientFileMouthLeft({required String to});

  /// patientFile.mouthNeeds
  ///
  /// In ar, this message translates to:
  /// **'يحتاج متابعة أو علاجًا'**
  String get patientFileMouthNeeds;

  /// patientFile.mouthNewer
  ///
  /// In ar, this message translates to:
  /// **'أرسل طبيبك نسخة أحدث من هذا المخطط.'**
  String get patientFileMouthNewer;

  /// patientFile.mouthNewerOffline
  ///
  /// In ar, this message translates to:
  /// **'أرسل طبيبك نسخة أحدث من هذا المخطط. اتصل بالإنترنت لتراها.'**
  String get patientFileMouthNewerOffline;

  /// patientFile.mouthNoPlan
  ///
  /// In ar, this message translates to:
  /// **'لا علاج مخطط له الآن.'**
  String get patientFileMouthNoPlan;

  /// patientFile.mouthNote
  ///
  /// In ar, this message translates to:
  /// **'هذا ما سُجّل حتى ذلك اليوم. إن كان عندك سؤال فاسأل طبيبك في موعدك القادم.'**
  String get patientFileMouthNote;

  /// patientFile.mouthNothing
  ///
  /// In ar, this message translates to:
  /// **'لا شيء مسجّل على الأسنان.'**
  String get patientFileMouthNothing;

  /// patientFile.mouthNothingOn
  ///
  /// In ar, this message translates to:
  /// **'لا شيء مسجّل على هذا السن.'**
  String get patientFileMouthNothingOn;

  /// patientFile.mouthOfflineText
  ///
  /// In ar, this message translates to:
  /// **'لم تفتح هذا المخطط من قبل على هذا الهاتف. افتحه مرة مع اتصال، فيبقى محفوظًا عندك.'**
  String get patientFileMouthOfflineText;

  /// patientFile.mouthOfflineTitle
  ///
  /// In ar, this message translates to:
  /// **'يحتاج المخطط اتصالًا'**
  String get patientFileMouthOfflineTitle;

  /// patientFile.mouthPlan
  ///
  /// In ar, this message translates to:
  /// **'مخطط له: {what}'**
  String patientFileMouthPlan({required String what});

  /// patientFile.mouthRight
  ///
  /// In ar, this message translates to:
  /// **'{to, select, son {يمين ابنك} daughter {يمين ابنتك} other {يمينك}}'**
  String patientFileMouthRight({required String to});

  /// patientFile.mouthShowNewer
  ///
  /// In ar, this message translates to:
  /// **'اعرض الأحدث'**
  String get patientFileMouthShowNewer;

  /// patientFile.mouthTooth
  ///
  /// In ar, this message translates to:
  /// **'السن {number}'**
  String patientFileMouthTooth({required String number});

  /// patientFile.mouthWhole
  ///
  /// In ar, this message translates to:
  /// **'الفم كله'**
  String get patientFileMouthWhole;

  /// patientFile.mouthWithdrawnText
  ///
  /// In ar, this message translates to:
  /// **'سحبته العيادة. إن أردت أن تعرف السبب فاسأل طبيبك.'**
  String get patientFileMouthWithdrawnText;

  /// patientFile.needsConnection
  ///
  /// In ar, this message translates to:
  /// **'تحتاج اتصالًا'**
  String get patientFileNeedsConnection;

  /// patientFile.noLinkText
  ///
  /// In ar, this message translates to:
  /// **'يُنشأ عند أول زيارة، أو اعثر على ملف سابق.'**
  String get patientFileNoLinkText;

  /// patientFile.noLinkTitle
  ///
  /// In ar, this message translates to:
  /// **'لا ملف ل{name} في أي عيادة'**
  String patientFileNoLinkTitle({required String name});

  /// patientFile.offlineNote
  ///
  /// In ar, this message translates to:
  /// **'الأوراق التي فتحتها من قبل تُقرأ دون اتصال.'**
  String get patientFileOfflineNote;

  /// patientFile.offlinePaperText
  ///
  /// In ar, this message translates to:
  /// **'لم تفتحها على هذا الهاتف من قبل. اتصل بالإنترنت لتنزيلها.'**
  String get patientFileOfflinePaperText;

  /// patientFile.offlinePaperTitle
  ///
  /// In ar, this message translates to:
  /// **'تحتاج الورقة اتصالًا'**
  String get patientFileOfflinePaperTitle;

  /// patientFile.offlineSaved
  ///
  /// In ar, this message translates to:
  /// **'لا اتصال. ترى ما حُفظ على هاتفك {day, select, today {اليوم} other {يوم}} {when}.'**
  String patientFileOfflineSaved({required String day, required String when});

  /// patientFile.openReplacement
  ///
  /// In ar, this message translates to:
  /// **'{kind, select, prescription {افتح الوصفة الصالحة} other {افتح الورقة الصالحة}}'**
  String patientFileOpenReplacement({required String kind});

  /// patientFile.openingsEmptyText
  ///
  /// In ar, this message translates to:
  /// **'يظهر هنا كل من فتحه في عياداتك.'**
  String get patientFileOpeningsEmptyText;

  /// patientFile.openingsEmptyTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يفتح أحد هذا الملف بعد'**
  String get patientFileOpeningsEmptyTitle;

  /// patientFile.openingsMissing
  ///
  /// In ar, this message translates to:
  /// **'لم نصل إلى {clinics}، فسجلها ناقص هنا.'**
  String patientFileOpeningsMissing({required String clinics});

  /// patientFile.openingsMonth
  ///
  /// In ar, this message translates to:
  /// **'{month, select, m1 {كانون الثاني} m2 {شباط} m3 {آذار} m4 {نيسان} m5 {أيار} m6 {حزيران} m7 {تموز} m8 {آب} m9 {أيلول} m10 {تشرين الأول} m11 {تشرين الثاني} other {كانون الأول}} {year}'**
  String patientFileOpeningsMonth({
    required String month,
    required String year,
  });

  /// patientFile.openingsNote
  ///
  /// In ar, this message translates to:
  /// **'آخر اثني عشر شهرًا. نذكر الدور لا الاسم. اسأل العيادة إن استغربت فتحًا.'**
  String get patientFileOpeningsNote;

  /// patientFile.openingsOlder
  ///
  /// In ar, this message translates to:
  /// **'اعرض الأقدم'**
  String get patientFileOpeningsOlder;

  /// patientFile.openingsTitle
  ///
  /// In ar, this message translates to:
  /// **'من فتح ملفي في العيادة'**
  String get patientFileOpeningsTitle;

  /// patientFile.pageLabel
  ///
  /// In ar, this message translates to:
  /// **'صورة الورقة، الصفحة {page} من {pages}'**
  String patientFilePageLabel({required String page, required String pages});

  /// patientFile.paperAttachment
  ///
  /// In ar, this message translates to:
  /// **'مرفق من العيادة'**
  String get patientFilePaperAttachment;

  /// patientFile.paperLeave
  ///
  /// In ar, this message translates to:
  /// **'إجازة مرضية'**
  String get patientFilePaperLeave;

  /// patientFile.paperPrescription
  ///
  /// In ar, this message translates to:
  /// **'وصفة طبية'**
  String get patientFilePaperPrescription;

  /// patientFile.paperReferral
  ///
  /// In ar, this message translates to:
  /// **'إحالة إلى طبيب'**
  String get patientFilePaperReferral;

  /// patientFile.paperReport
  ///
  /// In ar, this message translates to:
  /// **'تقرير طبي'**
  String get patientFilePaperReport;

  /// patientFile.paperSummary
  ///
  /// In ar, this message translates to:
  /// **'ملخص الزيارة'**
  String get patientFilePaperSummary;

  /// patientFile.paperTeeth
  ///
  /// In ar, this message translates to:
  /// **'{to, select, self {مخطط أسناني} unknown {مخطط الأسنان} other {مخطط أسنان {name}}}'**
  String patientFilePaperTeeth({required String name, required String to});

  /// patientFile.paperUnknown
  ///
  /// In ar, this message translates to:
  /// **'حدّث التطبيق لترى هذه الورقة'**
  String get patientFilePaperUnknown;

  /// patientFile.partClosed
  ///
  /// In ar, this message translates to:
  /// **'أوراق {clinics} تُفتح بعد موافقة صاحب الملف.'**
  String patientFilePartClosed({required String clinics});

  /// patientFile.peopleLabel
  ///
  /// In ar, this message translates to:
  /// **'الأشخاص'**
  String get patientFilePeopleLabel;

  /// patientFile.pharmacyNumber
  ///
  /// In ar, this message translates to:
  /// **'رقم {number}'**
  String patientFilePharmacyNumber({required String number});

  /// patientFile.pharmacyQuantity
  ///
  /// In ar, this message translates to:
  /// **'الكمية {quantity}'**
  String patientFilePharmacyQuantity({required String quantity});

  /// patientFile.pharmacyTitle
  ///
  /// In ar, this message translates to:
  /// **'وصفة {name}'**
  String patientFilePharmacyTitle({required String name});

  /// patientFile.pictureLabel
  ///
  /// In ar, this message translates to:
  /// **'صورة أضافتها العيادة'**
  String get patientFilePictureLabel;

  /// patientFile.removeItem
  ///
  /// In ar, this message translates to:
  /// **'أزل {item}'**
  String patientFileRemoveItem({required String item});

  /// patientFile.roleAccountant
  ///
  /// In ar, this message translates to:
  /// **'محاسب'**
  String get patientFileRoleAccountant;

  /// patientFile.roleAssistant
  ///
  /// In ar, this message translates to:
  /// **'مساعد طبيب'**
  String get patientFileRoleAssistant;

  /// patientFile.roleDoctor
  ///
  /// In ar, this message translates to:
  /// **'طبيب'**
  String get patientFileRoleDoctor;

  /// patientFile.roleOwner
  ///
  /// In ar, this message translates to:
  /// **'صاحب العيادة'**
  String get patientFileRoleOwner;

  /// patientFile.roleReception
  ///
  /// In ar, this message translates to:
  /// **'استقبال'**
  String get patientFileRoleReception;

  /// patientFile.roleSupport
  ///
  /// In ar, this message translates to:
  /// **'دعم شفاء الفني'**
  String get patientFileRoleSupport;

  /// patientFile.save
  ///
  /// In ar, this message translates to:
  /// **'احفظ'**
  String get patientFileSave;

  /// patientFile.saved
  ///
  /// In ar, this message translates to:
  /// **'حُفظت'**
  String get patientFileSaved;

  /// patientFile.savedSent
  ///
  /// In ar, this message translates to:
  /// **'حُفظت، وأُرسلت إلى {clinics}'**
  String patientFileSavedSent({required String clinics});

  /// patientFile.share
  ///
  /// In ar, this message translates to:
  /// **'مشاركة'**
  String get patientFileShare;

  /// patientFile.shareGo
  ///
  /// In ar, this message translates to:
  /// **'اختر أين ترسلها'**
  String get patientFileShareGo;

  /// patientFile.shareText
  ///
  /// In ar, this message translates to:
  /// **'بعد الإرسال لا نستطيع السحب، ويقرأ الورقة كل من تصله.'**
  String get patientFileShareText;

  /// patientFile.shareTitle
  ///
  /// In ar, this message translates to:
  /// **'مشاركة {kind, select, prescription {الوصفة} leave {الإجازة} report {التقرير} referral {الإحالة} summary {الملخص} other {المرفق}} خارج التطبيق؟'**
  String patientFileShareTitle({required String kind});

  /// patientFile.sharingIntro
  ///
  /// In ar, this message translates to:
  /// **'المعلومات الصحية التي كتبتها عن {name}.'**
  String patientFileSharingIntro({required String name});

  /// patientFile.sharingNeedsConnection
  ///
  /// In ar, this message translates to:
  /// **'تغيير المشاركة يحتاج اتصالًا.'**
  String get patientFileSharingNeedsConnection;

  /// patientFile.sharingNote
  ///
  /// In ar, this message translates to:
  /// **'عند العيادة تظهر «ذكره المريض» حتى يؤكدها طبيب.'**
  String get patientFileSharingNote;

  /// patientFile.sharingTitle
  ///
  /// In ar, this message translates to:
  /// **'من يراها'**
  String get patientFileSharingTitle;

  /// patientFile.showPharmacy
  ///
  /// In ar, this message translates to:
  /// **'أظهرها للصيدلي'**
  String get patientFileShowPharmacy;

  /// patientFile.slowText
  ///
  /// In ar, this message translates to:
  /// **'ما زالت العيادة تجهّزها. جرّب بعد قليل.'**
  String get patientFileSlowText;

  /// patientFile.stayLitNote
  ///
  /// In ar, this message translates to:
  /// **'تبقى الشاشة مضاءة هنا'**
  String get patientFileStayLitNote;

  /// patientFile.stopGo
  ///
  /// In ar, this message translates to:
  /// **'أوقف المشاركة'**
  String get patientFileStopGo;

  /// patientFile.stopText
  ///
  /// In ar, this message translates to:
  /// **'لا تصلها تعديلاتك بعد الآن. ما وصلها من قبل يبقى في ملف {name} عندها.'**
  String patientFileStopText({required String name});

  /// patientFile.stopTitle
  ///
  /// In ar, this message translates to:
  /// **'توقف المشاركة مع {clinic}؟'**
  String patientFileStopTitle({required String clinic});

  /// patientFile.summaryFollowUp
  ///
  /// In ar, this message translates to:
  /// **'المراجعة'**
  String get patientFileSummaryFollowUp;

  /// patientFile.summaryFound
  ///
  /// In ar, this message translates to:
  /// **'ما وجده الطبيب'**
  String get patientFileSummaryFound;

  /// patientFile.summaryTodo
  ///
  /// In ar, this message translates to:
  /// **'ما عليك فعله'**
  String get patientFileSummaryTodo;

  /// patientFile.supportNote
  ///
  /// In ar, this message translates to:
  /// **'قراءة فقط بطلب من العيادة'**
  String get patientFileSupportNote;

  /// patientFile.title
  ///
  /// In ar, this message translates to:
  /// **'ملفي الطبي'**
  String get patientFileTitle;

  /// patientFile.unavailableText
  ///
  /// In ar, this message translates to:
  /// **'ترى من أوراقها ما حُفظ على هاتفك فقط.'**
  String get patientFileUnavailableText;

  /// patientFile.understood
  ///
  /// In ar, this message translates to:
  /// **'فهمت'**
  String get patientFileUnderstood;

  /// patientFile.unlock
  ///
  /// In ar, this message translates to:
  /// **'افتح ببصمتك أو قفل هاتفك'**
  String get patientFileUnlock;

  /// patientFile.unlockFailed
  ///
  /// In ar, this message translates to:
  /// **'لم يُفتح القفل. جرّب مرة أخرى.'**
  String get patientFileUnlockFailed;

  /// patientFile.unlockReason
  ///
  /// In ar, this message translates to:
  /// **'افتح ملفك الطبي'**
  String get patientFileUnlockReason;

  /// patientFile.updateGo
  ///
  /// In ar, this message translates to:
  /// **'حدّث التطبيق'**
  String get patientFileUpdateGo;

  /// patientFile.updateText
  ///
  /// In ar, this message translates to:
  /// **'نسخة التطبيق على هاتفك أقدم من أن تعرض هذا النوع من الأوراق. بقية ملفك تعمل كالمعتاد.'**
  String get patientFileUpdateText;

  /// patientFile.whoOpened
  ///
  /// In ar, this message translates to:
  /// **'من فتحه؟'**
  String get patientFileWhoOpened;

  /// patientFile.withdrawnText
  ///
  /// In ar, this message translates to:
  /// **'سحبتها العيادة. اسألها إن كنت تحتاجها.'**
  String get patientFileWithdrawnText;

  /// patientFile.zoomHint
  ///
  /// In ar, this message translates to:
  /// **'قرّب بإصبعين.'**
  String get patientFileZoomHint;

  /// patientPlan.accepted
  ///
  /// In ar, this message translates to:
  /// **'قبلته'**
  String get patientPlanAccepted;

  /// patientPlan.answerFor
  ///
  /// In ar, this message translates to:
  /// **'ردك على {treatment}'**
  String patientPlanAnswerFor({required String treatment});

  /// patientPlan.arrivedOver
  ///
  /// In ar, this message translates to:
  /// **'ما غيّرته بعده لم يصل إلى العيادة، ولم يعد تغييره ممكنًا من هنا. اتصل بها.'**
  String get patientPlanArrivedOver;

  /// patientPlan.arrivedText
  ///
  /// In ar, this message translates to:
  /// **'ما غيّرته بعده لم يصل إلى العيادة. راجعه ثم أرسله.'**
  String get patientPlanArrivedText;

  /// patientPlan.arrivedTitle
  ///
  /// In ar, this message translates to:
  /// **'وصل ردك الأول دون تعديلك'**
  String get patientPlanArrivedTitle;

  /// patientPlan.askNote
  ///
  /// In ar, this message translates to:
  /// **'الأسعار بعملتها كما كتبتها العيادة. عندك سؤال؟ اسأل طبيبك قبل أن ترد.'**
  String get patientPlanAskNote;

  /// patientPlan.backToEdit
  ///
  /// In ar, this message translates to:
  /// **'ارجع وعدّل'**
  String get patientPlanBackToEdit;

  /// patientPlan.bandAgain
  ///
  /// In ar, this message translates to:
  /// **'هذا أحدث عرض من طبيبك.'**
  String get patientPlanBandAgain;

  /// patientPlan.bandAgainAccepted
  ///
  /// In ar, this message translates to:
  /// **'هذا أحدث عرض من طبيبك. ما قبلته من قبل باقٍ بسعره، ونسألك عن الباقي فقط.'**
  String get patientPlanBandAgainAccepted;

  /// patientPlan.bandCallClinic
  ///
  /// In ar, this message translates to:
  /// **'لا يصل الرد إلى العيادة من التطبيق الآن. اتصل بها لترد على الخطة.'**
  String get patientPlanBandCallClinic;

  /// patientPlan.bandChanging
  ///
  /// In ar, this message translates to:
  /// **'غيّر ما تريد ثم أرسل. لا يتغير شيء قبل أن ترسل.'**
  String get patientPlanBandChanging;

  /// patientPlan.bandChild
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {أنت ترد عن {name} لأنها دون {age} سنة.} other {أنت ترد عن {name} لأنه دون {age} سنة.}}'**
  String patientPlanBandChild({
    required String age,
    required String name,
    required String sex,
  });

  /// patientPlan.bandCompleted
  ///
  /// In ar, this message translates to:
  /// **'انتهى العمل في هذه الخطة.'**
  String get patientPlanBandCompleted;

  /// patientPlan.bandExpired
  ///
  /// In ar, this message translates to:
  /// **'انتهى هذا العرض يوم {date}، فلم يعد يمكن قبوله. اطلب من العيادة عرضًا جديدًا إن كنت تريد العلاج.'**
  String patientPlanBandExpired({required String date});

  /// patientPlan.bandGuardianChild
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {تقرأ خطة {name} هنا. الرد عليها لأحد والديها: من هاتفه، أو في العيادة.} other {تقرأ خطة {name} هنا. الرد عليها لأحد والديه: من هاتفه، أو في العيادة.}}'**
  String patientPlanBandGuardianChild({
    required String name,
    required String sex,
  });

  /// patientPlan.bandGuardianSelf
  ///
  /// In ar, this message translates to:
  /// **'تقرأ خطتك هنا، ويرد عليها ولي أمرك: في العيادة، أو من هاتفه إن كان يرى ملفك. إن أتممت {age} سنة فأعطِ العيادة تاريخ ميلادك لترد بنفسك.'**
  String patientPlanBandGuardianSelf({required String age});

  /// patientPlan.bandKept
  ///
  /// In ar, this message translates to:
  /// **'هذا أحدث ما في خطتك. اختياراتك باقية لما لم يتغيّر، لكنها لم تُرسل. راجع ما تغيّر.'**
  String get patientPlanBandKept;

  /// patientPlan.bandKeptUnsure
  ///
  /// In ar, this message translates to:
  /// **'هذا أحدث ما في خطتك. اختياراتك باقية لما لم يتغيّر. راجع ما تغيّر ثم أرسلها.'**
  String get patientPlanBandKeptUnsure;

  /// patientPlan.bandNewer
  ///
  /// In ar, this message translates to:
  /// **'غيّرت العيادة هذا العرض، فلم يعد يمكن الرد عليه. اطلب العرض الجديد من العيادة.'**
  String get patientPlanBandNewer;

  /// patientPlan.bandOther
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, f {هذه خطة {name}. تقرؤها، والرد عليها لها وحدها من هاتفها.} other {هذه خطة {name}. تقرؤها، والرد عليها له وحده من هاتفه.}}'**
  String patientPlanBandOther({required String name, required String sex});

  /// patientPlan.bandPartExpired
  ///
  /// In ar, this message translates to:
  /// **'انتهى عرض ما لم تقبله يوم {date}. اطلب من العيادة عرضًا جديدًا إن كنت تريده.'**
  String patientPlanBandPartExpired({required String date});

  /// patientPlan.bandSent
  ///
  /// In ar, this message translates to:
  /// **'وصل ردك إلى العيادة. يمكنك تغييره ما دام العلاج لم يُنجز ولم يدخل في فاتورة.'**
  String get patientPlanBandSent;

  /// patientPlan.bandSentOver
  ///
  /// In ar, this message translates to:
  /// **'وصل ردك إلى العيادة. لتغييره الآن اتصل بها.'**
  String get patientPlanBandSentOver;

  /// patientPlan.bandStopped
  ///
  /// In ar, this message translates to:
  /// **'أوقفت العيادة هذه الخطة.'**
  String get patientPlanBandStopped;

  /// patientPlan.bandStoppedDone
  ///
  /// In ar, this message translates to:
  /// **'أوقفت العيادة هذه الخطة. ما أُنجز منها باقٍ هنا.'**
  String get patientPlanBandStoppedDone;

  /// patientPlan.bandUnproven
  ///
  /// In ar, this message translates to:
  /// **'تقرأ الخطة الآن. لترد عليها أثبت أن هذا الرقم معك برمز ترسله من واتساب.'**
  String get patientPlanBandUnproven;

  /// patientPlan.beforeDiscount
  ///
  /// In ar, this message translates to:
  /// **'قبل الحسم {price}'**
  String patientPlanBeforeDiscount({required String price});

  /// patientPlan.bookedAt
  ///
  /// In ar, this message translates to:
  /// **'موعده يوم {date} الساعة {time}'**
  String patientPlanBookedAt({required String date, required String time});

  /// patientPlan.callClinic
  ///
  /// In ar, this message translates to:
  /// **'اتصل بالعيادة'**
  String get patientPlanCallClinic;

  /// patientPlan.cancelled
  ///
  /// In ar, this message translates to:
  /// **'أُلغي'**
  String get patientPlanCancelled;

  /// patientPlan.change
  ///
  /// In ar, this message translates to:
  /// **'غيّر ردي'**
  String get patientPlanChange;

  /// patientPlan.changeFor
  ///
  /// In ar, this message translates to:
  /// **'غيّر ردك على {treatment}'**
  String patientPlanChangeFor({required String treatment});

  /// patientPlan.charged
  ///
  /// In ar, this message translates to:
  /// **'حُسب في فاتورة'**
  String get patientPlanCharged;

  /// patientPlan.choice
  ///
  /// In ar, this message translates to:
  /// **'لهذا المكان أكثر من حل.'**
  String get patientPlanChoice;

  /// patientPlan.choiceAsk
  ///
  /// In ar, this message translates to:
  /// **'لهذا المكان أكثر من حل. اختر واحدًا، أو اسأل طبيبك.'**
  String get patientPlanChoiceAsk;

  /// patientPlan.chosen
  ///
  /// In ar, this message translates to:
  /// **'اخترت: {answer}'**
  String patientPlanChosen({required String answer});

  /// patientPlan.consentKind
  ///
  /// In ar, this message translates to:
  /// **'موافقات'**
  String get patientPlanConsentKind;

  /// patientPlan.consentPaper
  ///
  /// In ar, this message translates to:
  /// **'موافقة على علاج'**
  String get patientPlanConsentPaper;

  /// patientPlan.declined
  ///
  /// In ar, this message translates to:
  /// **'لم تقبله'**
  String get patientPlanDeclined;

  /// patientPlan.done
  ///
  /// In ar, this message translates to:
  /// **'أُنجز'**
  String get patientPlanDone;

  /// patientPlan.doneOn
  ///
  /// In ar, this message translates to:
  /// **'أُنجز {date}'**
  String patientPlanDoneOn({required String date});

  /// patientPlan.expiredItem
  ///
  /// In ar, this message translates to:
  /// **'انتهى عرضه'**
  String get patientPlanExpiredItem;

  /// patientPlan.failed
  ///
  /// In ar, this message translates to:
  /// **'لم يؤكد الخادم وصول ردك. أعد الإرسال، ولن يصل مرتين.'**
  String get patientPlanFailed;

  /// patientPlan.failedText
  ///
  /// In ar, this message translates to:
  /// **'لم نستطع فتحها الآن. ملفك محفوظ.'**
  String get patientPlanFailedText;

  /// patientPlan.failedTitle
  ///
  /// In ar, this message translates to:
  /// **'تعذّر فتح الخطة'**
  String get patientPlanFailedTitle;

  /// patientPlan.fetching
  ///
  /// In ar, this message translates to:
  /// **'تُفتح خطة العلاج'**
  String get patientPlanFetching;

  /// patientPlan.footHint
  ///
  /// In ar, this message translates to:
  /// **'رد على ما تريد. ما تتركه يبقى معروضًا عليك.'**
  String get patientPlanFootHint;

  /// patientPlan.footTold
  ///
  /// In ar, this message translates to:
  /// **'رددت على {told} من {all}، ولم تُرسل بعد'**
  String patientPlanFootTold({required String all, required String told});

  /// patientPlan.footUnsure
  ///
  /// In ar, this message translates to:
  /// **'لم نتأكد أن ردك وصل. راجعه وأعد إرساله.'**
  String get patientPlanFootUnsure;

  /// patientPlan.footUnsureOffline
  ///
  /// In ar, this message translates to:
  /// **'لم نتأكد أن ردك وصل. أعد إرساله حين يعود الاتصال.'**
  String get patientPlanFootUnsureOffline;

  /// patientPlan.goneTitle
  ///
  /// In ar, this message translates to:
  /// **'لم تعد هذه الخطة متاحة'**
  String get patientPlanGoneTitle;

  /// patientPlan.kind
  ///
  /// In ar, this message translates to:
  /// **'خطط العلاج'**
  String get patientPlanKind;

  /// patientPlan.lastBooked
  ///
  /// In ar, this message translates to:
  /// **'موعدك {date} الساعة {time} يبقى محجوزًا. اتصل بالعيادة إن أردت إلغاءه.'**
  String patientPlanLastBooked({required String date, required String time});

  /// patientPlan.lastBookedFor
  ///
  /// In ar, this message translates to:
  /// **'الموعد يوم {date} الساعة {time} يبقى محجوزًا. اتصل بالعيادة إن أردت إلغاءه.'**
  String patientPlanLastBookedFor({required String date, required String time});

  /// patientPlan.lastFor
  ///
  /// In ar, this message translates to:
  /// **'ترد عن {name}.'**
  String patientPlanLastFor({required String name});

  /// patientPlan.lastLater
  ///
  /// In ar, this message translates to:
  /// **'لم تقرر بعد'**
  String get patientPlanLastLater;

  /// patientPlan.lastLaterUntil
  ///
  /// In ar, this message translates to:
  /// **'يبقى معروضًا عليك حتى {date}.'**
  String patientPlanLastLaterUntil({required String date});

  /// patientPlan.lastNo
  ///
  /// In ar, this message translates to:
  /// **'لا تريد'**
  String get patientPlanLastNo;

  /// patientPlan.lastNoConsent
  ///
  /// In ar, this message translates to:
  /// **'ليس هذا موافقة على إجراء العلاج. تسألك العيادة عنها قبل البدء.'**
  String get patientPlanLastNoConsent;

  /// patientPlan.lastNothingBooked
  ///
  /// In ar, this message translates to:
  /// **'لا يُحجز موعد.'**
  String get patientPlanLastNothingBooked;

  /// patientPlan.lastNothingNewBooked
  ///
  /// In ar, this message translates to:
  /// **'لا يُحجز موعد جديد.'**
  String get patientPlanLastNothingNewBooked;

  /// patientPlan.lastNothingPaid
  ///
  /// In ar, this message translates to:
  /// **'لا يُدفع شيء الآن.'**
  String get patientPlanLastNothingPaid;

  /// patientPlan.lastTitle
  ///
  /// In ar, this message translates to:
  /// **'راجع ردك'**
  String get patientPlanLastTitle;

  /// patientPlan.lastYes
  ///
  /// In ar, this message translates to:
  /// **'تقبل'**
  String get patientPlanLastYes;

  /// patientPlan.lastYesFor
  ///
  /// In ar, this message translates to:
  /// **'تقبل له'**
  String get patientPlanLastYesFor;

  /// patientPlan.lastYesForHer
  ///
  /// In ar, this message translates to:
  /// **'تقبل لها'**
  String get patientPlanLastYesForHer;

  /// patientPlan.leaveAsIs
  ///
  /// In ar, this message translates to:
  /// **'اترك ردي كما كان'**
  String get patientPlanLeaveAsIs;

  /// patientPlan.lockFailed
  ///
  /// In ar, this message translates to:
  /// **'لم يُفتح القفل، فلم يُرسل ردك. اختياراتك باقية.'**
  String get patientPlanLockFailed;

  /// patientPlan.lockGo
  ///
  /// In ar, this message translates to:
  /// **'أكّد ببصمتك أو قفل هاتفك'**
  String get patientPlanLockGo;

  /// patientPlan.lockHead
  ///
  /// In ar, this message translates to:
  /// **'نتأكد أنك أنت'**
  String get patientPlanLockHead;

  /// patientPlan.lockReason
  ///
  /// In ar, this message translates to:
  /// **'أكّد ردك على خطة العلاج'**
  String get patientPlanLockReason;

  /// patientPlan.lockText
  ///
  /// In ar, this message translates to:
  /// **'طلبتَ قفل ملفك الطبي، فنسألك مرة أخرى قبل إرسال ردك. لم يُرسل شيء بعد.'**
  String get patientPlanLockText;

  /// patientPlan.lockTitle
  ///
  /// In ar, this message translates to:
  /// **'تأكيد ردك'**
  String get patientPlanLockTitle;

  /// patientPlan.lost
  ///
  /// In ar, this message translates to:
  /// **'انقطع الاتصال، ولم نتأكد أن ردك وصل. أعد الإرسال، ولن يصل مرتين.'**
  String get patientPlanLost;

  /// patientPlan.markExpired
  ///
  /// In ar, this message translates to:
  /// **'انتهى العرض'**
  String get patientPlanMarkExpired;

  /// patientPlan.markNew
  ///
  /// In ar, this message translates to:
  /// **'جديد'**
  String get patientPlanMarkNew;

  /// patientPlan.markPrice
  ///
  /// In ar, this message translates to:
  /// **'كان {was}، صار {now}'**
  String patientPlanMarkPrice({required String now, required String was});

  /// patientPlan.markWaits
  ///
  /// In ar, this message translates to:
  /// **'تنتظر ردك'**
  String get patientPlanMarkWaits;

  /// patientPlan.no
  ///
  /// In ar, this message translates to:
  /// **'لا أريده'**
  String get patientPlanNo;

  /// patientPlan.noneOfMany
  ///
  /// In ar, this message translates to:
  /// **'لا أريد أيًّا منها'**
  String get patientPlanNoneOfMany;

  /// patientPlan.noneOfTwo
  ///
  /// In ar, this message translates to:
  /// **'لا أريد أيًّا منهما'**
  String get patientPlanNoneOfTwo;

  /// patientPlan.offlineKept
  ///
  /// In ar, this message translates to:
  /// **'اختياراتك باقية هنا ولم تُرسل.'**
  String get patientPlanOfflineKept;

  /// patientPlan.offlineSuffix
  ///
  /// In ar, this message translates to:
  /// **'الرد يحتاج اتصالًا.'**
  String get patientPlanOfflineSuffix;

  /// patientPlan.offlineText
  ///
  /// In ar, this message translates to:
  /// **'لم تفتح هذه الخطة من قبل على هذا الهاتف. افتحها مرة مع اتصال، فتبقى محفوظة عندك.'**
  String get patientPlanOfflineText;

  /// patientPlan.offlineTitle
  ///
  /// In ar, this message translates to:
  /// **'تحتاج الخطة اتصالًا'**
  String get patientPlanOfflineTitle;

  /// patientPlan.phaseNamed
  ///
  /// In ar, this message translates to:
  /// **'{phase}: {name}'**
  String patientPlanPhaseNamed({required String name, required String phase});

  /// patientPlan.phaseNth
  ///
  /// In ar, this message translates to:
  /// **'المرحلة {nth, select, p1 {الأولى} p2 {الثانية} p3 {الثالثة} p4 {الرابعة} p5 {الخامسة} p6 {السادسة} p7 {السابعة} p8 {الثامنة} p9 {التاسعة} p10 {العاشرة} other {{number}}}'**
  String patientPlanPhaseNth({required String nth, required String number});

  /// patientPlan.pricesNote
  ///
  /// In ar, this message translates to:
  /// **'الأسعار بعملتها كما كتبتها العيادة.'**
  String get patientPlanPricesNote;

  /// patientPlan.recommended
  ///
  /// In ar, this message translates to:
  /// **'يقترحه الطبيب'**
  String get patientPlanRecommended;

  /// patientPlan.refusedChanged
  ///
  /// In ar, this message translates to:
  /// **'أرسل طبيبك عرضًا أحدث وأنت تقرأ هذا. نُبقي اختياراتك لما لم يتغيّر، فراجعها ثم أرسلها.'**
  String get patientPlanRefusedChanged;

  /// patientPlan.refusedCharged
  ///
  /// In ar, this message translates to:
  /// **'حُسب علاج مما رددت عليه في فاتورة، فلم يعد يمكن تغيير الرد عليه هنا. نُبقي بقية اختياراتك، فراجعها ثم أرسلها.'**
  String get patientPlanRefusedCharged;

  /// patientPlan.refusedClinic
  ///
  /// In ar, this message translates to:
  /// **'لا تستطيع العيادة أن تأخذ ردك من التطبيق الآن. اتصل بها لترد على الخطة.'**
  String get patientPlanRefusedClinic;

  /// patientPlan.refusedDone
  ///
  /// In ar, this message translates to:
  /// **'أُنجز علاج مما رددت عليه وأنت تقرأ. نُبقي اختياراتك لما لم يتغيّر، فراجعها ثم أرسلها.'**
  String get patientPlanRefusedDone;

  /// patientPlan.refusedExpired
  ///
  /// In ar, this message translates to:
  /// **'انتهى هذا العرض يوم {date} قبل أن ترسل ردك. اطلب من العيادة عرضًا جديدًا إن كنت تريد العلاج.'**
  String patientPlanRefusedExpired({required String date});

  /// patientPlan.refusedNewer
  ///
  /// In ar, this message translates to:
  /// **'غيّرت العيادة هذا العرض وأنت تقرأ، فلم يعد يمكن الرد عليه. اطلب العرض الجديد من العيادة.'**
  String get patientPlanRefusedNewer;

  /// patientPlan.refusedReader
  ///
  /// In ar, this message translates to:
  /// **'لم يعد الرد على هذه الخطة ممكنًا من هذا الحساب. افتح الخطة لترى السبب.'**
  String get patientPlanRefusedReader;

  /// patientPlan.refusedStale
  ///
  /// In ar, this message translates to:
  /// **'سُجّل رد آخر على هذه الخطة وأنت تقرأ. نُبقي اختياراتك لما لم يتغيّر، فراجعها ثم أرسلها.'**
  String get patientPlanRefusedStale;

  /// patientPlan.refusedStopped
  ///
  /// In ar, this message translates to:
  /// **'أوقفت العيادة هذه الخطة وأنت تقرأ.'**
  String get patientPlanRefusedStopped;

  /// patientPlan.refusedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم يُرسل ردك'**
  String get patientPlanRefusedTitle;

  /// patientPlan.restValidUntil
  ///
  /// In ar, this message translates to:
  /// **'ما لم تقبله بعد صالح حتى {date}'**
  String patientPlanRestValidUntil({required String date});

  /// patientPlan.review
  ///
  /// In ar, this message translates to:
  /// **'راجع ردك وأرسله'**
  String get patientPlanReview;

  /// patientPlan.send
  ///
  /// In ar, this message translates to:
  /// **'أؤكد ردي'**
  String get patientPlanSend;

  /// patientPlan.sendAgain
  ///
  /// In ar, this message translates to:
  /// **'أعد الإرسال'**
  String get patientPlanSendAgain;

  /// patientPlan.sentBooked
  ///
  /// In ar, this message translates to:
  /// **'الموعد يوم {date} الساعة {time} ما زال محجوزًا. اتصل بالعيادة إن أردت إلغاءه.'**
  String patientPlanSentBooked({required String date, required String time});

  /// patientPlan.sentNone
  ///
  /// In ar, this message translates to:
  /// **'لم تقبل أي علاج، فلن يبدأ شيء. يمكنك أن تغيّر ردك قبل آخر يوم في العرض.'**
  String get patientPlanSentNone;

  /// patientPlan.sentOpen
  ///
  /// In ar, this message translates to:
  /// **'لم تقبل شيئًا بعد. ما لم تقرره يبقى معروضًا عليك حتى {date}.'**
  String patientPlanSentOpen({required String date});

  /// patientPlan.sentRest
  ///
  /// In ar, this message translates to:
  /// **'ما لم تقبله لن يبدأ. يمكنك أن تغيّر ردك قبل آخر يوم في العرض.'**
  String get patientPlanSentRest;

  /// patientPlan.sentRestOpen
  ///
  /// In ar, this message translates to:
  /// **'ما لم تقرره يبقى معروضًا عليك حتى {date}.'**
  String patientPlanSentRestOpen({required String date});

  /// patientPlan.sentSome
  ///
  /// In ar, this message translates to:
  /// **'ردك لا يحجز موعدًا ولا يدفع شيئًا. لتحجز اتصل بالعيادة، أو انتظر اتصالها.'**
  String get patientPlanSentSome;

  /// patientPlan.sentTitle
  ///
  /// In ar, this message translates to:
  /// **'وصل ردك إلى العيادة'**
  String get patientPlanSentTitle;

  /// patientPlan.showChange
  ///
  /// In ar, this message translates to:
  /// **'راجع ما غيّرته'**
  String get patientPlanShowChange;

  /// patientPlan.showNewest
  ///
  /// In ar, this message translates to:
  /// **'اعرض الأحدث'**
  String get patientPlanShowNewest;

  /// patientPlan.showPlan
  ///
  /// In ar, this message translates to:
  /// **'اعرض الخطة'**
  String get patientPlanShowPlan;

  /// patientPlan.sumAccepted
  ///
  /// In ar, this message translates to:
  /// **'ما قبلته'**
  String get patientPlanSumAccepted;

  /// patientPlan.sumAccepting
  ///
  /// In ar, this message translates to:
  /// **'ما تقبله'**
  String get patientPlanSumAccepting;

  /// patientPlan.sumDone
  ///
  /// In ar, this message translates to:
  /// **'مجموع ما أُنجز'**
  String get patientPlanSumDone;

  /// patientPlan.sumExpired
  ///
  /// In ar, this message translates to:
  /// **'ما انتهى عرضه'**
  String get patientPlanSumExpired;

  /// patientPlan.sumLast
  ///
  /// In ar, this message translates to:
  /// **'مجموع ما تقبله'**
  String get patientPlanSumLast;

  /// patientPlan.sumLastNow
  ///
  /// In ar, this message translates to:
  /// **'مجموع ما تقبله الآن'**
  String get patientPlanSumLastNow;

  /// patientPlan.sumNote
  ///
  /// In ar, this message translates to:
  /// **'محسوب فيه الحل الذي يقترحه الطبيب.'**
  String get patientPlanSumNote;

  /// patientPlan.sumPlan
  ///
  /// In ar, this message translates to:
  /// **'مجموع الخطة'**
  String get patientPlanSumPlan;

  /// patientPlan.sumTaken
  ///
  /// In ar, this message translates to:
  /// **'ما قبلته أو أُنجز'**
  String get patientPlanSumTaken;

  /// patientPlan.sumTakenWithNow
  ///
  /// In ar, this message translates to:
  /// **'ما قبلته من قبل أو أُنجز، مع ما تقبله الآن'**
  String get patientPlanSumTakenWithNow;

  /// patientPlan.sumWaiting
  ///
  /// In ar, this message translates to:
  /// **'ما لم تقرره بعد'**
  String get patientPlanSumWaiting;

  /// patientPlan.sumWithNow
  ///
  /// In ar, this message translates to:
  /// **'ما قبلته من قبل مع ما تقبله الآن'**
  String get patientPlanSumWithNow;

  /// patientPlan.teeth
  ///
  /// In ar, this message translates to:
  /// **'الأسنان {numbers}'**
  String patientPlanTeeth({required String numbers});

  /// patientPlan.title
  ///
  /// In ar, this message translates to:
  /// **'{to, select, other {خطة علاج {name}} self {خطة العلاج}}'**
  String patientPlanTitle({required String name, required String to});

  /// patientPlan.tooMany
  ///
  /// In ar, this message translates to:
  /// **'أرسلت مرات كثيرة. انتظر قليلًا ثم أعد الإرسال.'**
  String get patientPlanTooMany;

  /// patientPlan.tooth
  ///
  /// In ar, this message translates to:
  /// **'السن {number}'**
  String patientPlanTooth({required String number});

  /// patientPlan.unsent
  ///
  /// In ar, this message translates to:
  /// **'لا اتصال، فلم يُرسل ردك. أعد الإرسال حين يعود الاتصال.'**
  String get patientPlanUnsent;

  /// patientPlan.validUntil
  ///
  /// In ar, this message translates to:
  /// **'صالحة حتى {date}'**
  String patientPlanValidUntil({required String date});

  /// patientPlan.withdrawnText
  ///
  /// In ar, this message translates to:
  /// **'سحبتها العيادة. إن أردت أن تعرف السبب فاسأل طبيبك.'**
  String get patientPlanWithdrawnText;

  /// patientPlan.yes
  ///
  /// In ar, this message translates to:
  /// **'أقبل'**
  String get patientPlanYes;

  /// patientPlan.yesChoice
  ///
  /// In ar, this message translates to:
  /// **'أختار هذا'**
  String get patientPlanYesChoice;
}

class _AppWordsDelegate extends LocalizationsDelegate<AppWords> {
  const _AppWordsDelegate();

  @override
  Future<AppWords> load(Locale locale) {
    return SynchronousFuture<AppWords>(lookupAppWords(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppWordsDelegate old) => false;
}

AppWords lookupAppWords(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppWordsAr();
  }

  throw FlutterError(
    'AppWords.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
