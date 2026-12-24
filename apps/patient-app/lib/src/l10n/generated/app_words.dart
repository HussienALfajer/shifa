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
  /// **'{day, select, today {اليوم } tomorrow {غدًا } other {}}{weekday, select, mon {الاثنين} tue {الثلاثاء} wed {الأربعاء} thu {الخميس} fri {الجمعة} sat {السبت} other {الأحد}} {date} · {time}'**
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

  /// patientApp.licencesNote
  ///
  /// In ar, this message translates to:
  /// **'القائمة الكاملة تُولَّد من مكونات التطبيق.'**
  String get patientAppLicencesNote;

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
  /// **'لا اتصال. ما تراه محفوظ على هاتفك.'**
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
