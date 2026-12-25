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

  /// patientApp.bookFor
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {احجز موعدًا} f {احجز لها} other {احجز له}}'**
  String patientAppBookFor({required String who});

  /// patientApp.born
  ///
  /// In ar, this message translates to:
  /// **'تولد {date}'**
  String patientAppBorn({required String date});

  /// patientApp.callClinic
  ///
  /// In ar, this message translates to:
  /// **'اتصل بالعيادة'**
  String get patientAppCallClinic;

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

  /// patientApp.name
  ///
  /// In ar, this message translates to:
  /// **'شفاء'**
  String get patientAppName;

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

  /// patientApp.noFileText
  ///
  /// In ar, this message translates to:
  /// **'{who, select, self {تستطيع الحجز الآن. تنشئ العيادة ملفك عند أول زيارة.} f {تستطيع الحجز لها الآن. تنشئ العيادة ملفها عند أول زيارة.} other {تستطيع الحجز له الآن. تنشئ العيادة ملفه عند أول زيارة.}}'**
  String patientAppNoFileText({required String who});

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
