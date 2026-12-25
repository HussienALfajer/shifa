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

  /// patientApp.changeTime
  ///
  /// In ar, this message translates to:
  /// **'غيّر الوقت'**
  String get patientAppChangeTime;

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
  /// **'يمسحه موظف الاستقبال فتدخل حالًا.'**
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

  /// patientApp.dayTimes
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, zero {{count} وقت} one {وقت واحد} two {وقتان} few {{count} أوقات} many {{count} وقتًا} other {{count} وقت}}'**
  String patientAppDayTimes({required num count});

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

  /// patientApp.endedText
  ///
  /// In ar, this message translates to:
  /// **'خرج هذا الهاتف من حسابك، ومحونا منه أوراقك.'**
  String get patientAppEndedText;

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
  /// **'{sex, select, f {صارت {name} بالغة، والموافقة صارت لها. ما زلت ترى مواعيدها وتحجز لها.} other {صار {name} بالغًا، والموافقة صارت له. ما زلت ترى مواعيده وتحجز له.}}'**
  String patientAppFileClosedGrown({required String name, required String sex});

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
  /// **'يكتب الموظف اسمك وسنة ميلادك من الهوية. إن طابقا الحساب يُفتح هنا حالًا.'**
  String get patientAppIdentityText;

  /// patientApp.identityTitle
  ///
  /// In ar, this message translates to:
  /// **'أرِ الاستقبال هويتك وهذا الرمز'**
  String get patientAppIdentityTitle;

  /// patientApp.inboxOpen
  ///
  /// In ar, this message translates to:
  /// **'افتح الإشعارات'**
  String get patientAppInboxOpen;

  /// patientApp.inboxTitle
  ///
  /// In ar, this message translates to:
  /// **'الإشعارات'**
  String get patientAppInboxTitle;

  /// patientApp.landmark
  ///
  /// In ar, this message translates to:
  /// **'قرب {place}'**
  String patientAppLandmark({required String place});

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
  /// **'لم تجب: {clinics}'**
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

  /// patientApp.notYetText
  ///
  /// In ar, this message translates to:
  /// **'يصل في نسخة قادمة من التطبيق.'**
  String get patientAppNotYetText;

  /// patientApp.notYetTitle
  ///
  /// In ar, this message translates to:
  /// **'هذا القسم لم يجهز بعد'**
  String get patientAppNotYetTitle;

  /// patientApp.notificationsNotYetText
  ///
  /// In ar, this message translates to:
  /// **'تصل الإشعارات في نسخة قادمة من التطبيق.'**
  String get patientAppNotificationsNotYetText;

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

  /// patientApp.openAppointment
  ///
  /// In ar, this message translates to:
  /// **'افتح الموعد'**
  String get patientAppOpenAppointment;

  /// patientApp.openFile
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {افتح ملفي} f {افتح ملفها} other {افتح ملفه}}'**
  String patientAppOpenFile({required String who});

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

  /// patientApp.openingLabel
  ///
  /// In ar, this message translates to:
  /// **'يفتح التطبيق'**
  String get patientAppOpeningLabel;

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

  /// patientApp.phoneNoWhatsApp
  ///
  /// In ar, this message translates to:
  /// **'ليس عندي واتساب'**
  String get patientAppPhoneNoWhatsApp;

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

  /// patientApp.phoneTitle
  ///
  /// In ar, this message translates to:
  /// **'رقم هاتفك'**
  String get patientAppPhoneTitle;

  /// patientApp.privacyAgree
  ///
  /// In ar, this message translates to:
  /// **'أوافق وأتابع'**
  String get patientAppPrivacyAgree;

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

  /// patientApp.recoverIntro
  ///
  /// In ar, this message translates to:
  /// **'إن ذهب رقمك القديم فحسابك ما زال محفوظًا. ننقله إلى هذا الرقم بعد أن يتأكد الاستقبال من هويتك.'**
  String get patientAppRecoverIntro;

  /// patientApp.recoverNotEmpty
  ///
  /// In ar, this message translates to:
  /// **'في هذا الحساب مواعيد أو عائلة، فلا ينتقل إليه حساب آخر.'**
  String get patientAppRecoverNotEmpty;

  /// patientApp.recoverPhone
  ///
  /// In ar, this message translates to:
  /// **'رقمك القديم'**
  String get patientAppRecoverPhone;

  /// patientApp.recoverScan
  ///
  /// In ar, this message translates to:
  /// **'يكتب الموظف اسمك وسنة ميلادك من الهوية. إن طابقا حسابك القديم ينتقل إلى هنا حالًا.'**
  String get patientAppRecoverScan;

  /// patientApp.recoverText
  ///
  /// In ar, this message translates to:
  /// **'تعود عائلتك وأوراقك، ويُغلق الحساب عن الرقم القديم.'**
  String get patientAppRecoverText;

  /// patientApp.recoverTitle
  ///
  /// In ar, this message translates to:
  /// **'استعد حسابك القديم'**
  String get patientAppRecoverTitle;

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

  /// patientApp.searchArea
  ///
  /// In ar, this message translates to:
  /// **'المنطقة'**
  String get patientAppSearchArea;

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

  /// patientApp.shareTitle
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {أول حجز لك من التطبيق هنا} other {أول حجز لـ{name} من التطبيق هنا}}'**
  String patientAppShareTitle({required String name, required String who});

  /// patientApp.shareUnknown
  ///
  /// In ar, this message translates to:
  /// **'غير معروف'**
  String get patientAppShareUnknown;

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
  /// **'{sex, select, f {تصير {name} بالغة يوم {date}} other {يصير {name} بالغًا يوم {date}}}'**
  String patientAppSoonAdultTitle({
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

  /// patientApp.undo
  ///
  /// In ar, this message translates to:
  /// **'تراجع'**
  String get patientAppUndo;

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

  /// patientApp.yearNone
  ///
  /// In ar, this message translates to:
  /// **'اكتب السنة من أربع خانات'**
  String get patientAppYearNone;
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
