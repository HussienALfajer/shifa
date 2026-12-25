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

  /// patientApp.back
  ///
  /// In ar, this message translates to:
  /// **'رجوع'**
  String get patientAppBack;

  /// patientApp.contactUs
  ///
  /// In ar, this message translates to:
  /// **'اتصل بنا'**
  String get patientAppContactUs;

  /// patientApp.endedText
  ///
  /// In ar, this message translates to:
  /// **'خرج هذا الهاتف من حسابك، ومحونا منه أوراقك.'**
  String get patientAppEndedText;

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

  /// patientApp.goHome
  ///
  /// In ar, this message translates to:
  /// **'إلى الرئيسية'**
  String get patientAppGoHome;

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

  /// patientApp.name
  ///
  /// In ar, this message translates to:
  /// **'شفاء'**
  String get patientAppName;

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

  /// patientApp.retry
  ///
  /// In ar, this message translates to:
  /// **'أعد المحاولة'**
  String get patientAppRetry;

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

  /// patientApp.signInWithPhone
  ///
  /// In ar, this message translates to:
  /// **'ادخل برقم هاتفك'**
  String get patientAppSignInWithPhone;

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

  /// patientFile.askChronic
  ///
  /// In ar, this message translates to:
  /// **'هل عند {name} مرض دائم يتابعه طبيب؟'**
  String patientFileAskChronic({required String name});

  /// patientFile.askMedicines
  ///
  /// In ar, this message translates to:
  /// **'{sex, select, female {هل تأخذ {name} دواء بانتظام الآن؟} other {هل يأخذ {name} دواء بانتظام الآن؟}}'**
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
  /// **'{sex, select, female {اطلب موافقتها} other {اطلب موافقته}}'**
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
  /// **'{sex, select, female {ترى مواعيدها. أوراقها تُفتح حين توافق هي.} other {ترى مواعيده. أوراقه تُفتح حين يوافق هو.}}'**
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

  /// patientFile.failedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم نصل إلى ملفك'**
  String get patientFileFailedTitle;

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

  /// patientFile.guestText
  ///
  /// In ar, this message translates to:
  /// **'تجتمع هنا أوراقك وأوراق عائلتك من كل العيادات.'**
  String get patientFileGuestText;

  /// patientFile.guestTitle
  ///
  /// In ar, this message translates to:
  /// **'ادخل لترى ملفك الطبي'**
  String get patientFileGuestTitle;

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

  /// patientFile.openingsFailedTitle
  ///
  /// In ar, this message translates to:
  /// **'لم نصل إلى السجل'**
  String get patientFileOpeningsFailedTitle;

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

  /// patientFile.unavailableTitle
  ///
  /// In ar, this message translates to:
  /// **'لم نصل إلى {clinics}'**
  String patientFileUnavailableTitle({required String clinics});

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
