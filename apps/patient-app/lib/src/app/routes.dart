/// The app's addresses. They hold no name, phone or id of a person: a
/// notification or another app may show them.
abstract final class Routes {
  /// «الرئيسية».
  static const home = '/';

  /// «مواعيدي».
  static const appointments = '/appointments';

  /// «بحث».
  static const search = '/search';

  /// «ملفي».
  static const file = '/file';

  /// «حسابي».
  static const account = '/account';

  /// «عن التطبيق».
  static const about = '/account/about';

  /// «رخص البرامج».
  static const licences = '/account/about/licences';

  /// One package's licence.
  static String licenceOf(String package) =>
      '$licences/${Uri.encodeComponent(package)}';

  /// «الإشعارات».
  static const inbox = '/inbox';

  /// The first moment of a cold start.
  static const opening = '/opening';

  /// The store did not open.
  static const failed = '/failed';

  /// This version is too old.
  static const update = '/update';

  /// The server is being worked on.
  static const maintenance = '/maintenance';

  /// The session is over.
  static const signedOut = '/signed-out';

  /// The kept appointments, behind [update] and [maintenance].
  static const saved = '/saved';
}
