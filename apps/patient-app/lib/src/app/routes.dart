/// The app's addresses. They hold no name, phone or id of a person: a
/// notification or another app may show them.
abstract final class Routes {
  /// «الرئيسية».
  static const home = '/';

  /// «مواعيدي».
  static const appointments = '/appointments';

  /// «بحث».
  static const search = '/search';

  /// «المفضلة».
  static const favourites = '/favourites';

  static const _doctor = '/doctor';
  static const _clinic = '/clinic';

  /// The page of the doctor [slug] of the clinic at [address]: both are
  /// public, as on the site. [branch] for one who works in several.
  static String doctor(String address, String slug, {String? branch}) =>
      '$_doctor/$address/$slug${branch == null ? '' : '?branch=$branch'}';

  /// The page of the clinic at [address]: what its link and its code open.
  static String clinic(String address) => '$_clinic/$address';

  /// One appointment.
  static String appointment(String id) => '$appointments/$id';

  /// Its live turn, on its day.
  static String turn(String id) => '${appointment(id)}/turn';

  /// Another time for it.
  static String moveAppointment(String id) => '${appointment(id)}/move';

  /// «سجّل وصولك», by the code on the waiting room's screen.
  static String checkIn(String id) => '${turn(id)}/arrive';

  /// Booking, whichever step.
  static const book = '/book';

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

  /// One paper of «ملفي» (A-11b-06).
  static String paper(String id) => '$file/paper/$id';

  /// «المظهر».
  static const look = '/account/look';

  /// How notifications stand on this phone.
  static const notices = '/account/notices';

  /// «دليل البطارية».
  static const battery = '/account/notices/battery';

  /// «أجهزتي».
  static const devices = '/account/devices';

  /// «قفل ملفي الطبي».
  static const lock = '/account/lock';

  /// The same, offered once the first chart is linked.
  static const lockOffer = '/start/lock';

  /// «رقم هاتفي».
  static const phone = '/account/phone';

  /// The account's own number, proven from this phone.
  static const phoneProof = '/account/phone/proof';

  /// «الخصوصية».
  static const privacy = '/account/privacy';

  /// «حذف حسابي».
  static const delete = '/account/delete';

  /// «يُحذف حسابك يوم 6/1/2027», after its sessions ended.
  static const deleted = '/deleted';

  /// «ننبّهك حين يقترب الدور؟», after the first booking.
  static const _allowNotices = '/allow-notices';

  /// See above; it goes on to [to].
  static String allowNotices(String to) =>
      '$_allowNotices?to=${Uri.encodeQueryComponent(to)}';

  /// Its path alone.
  static const String allowNoticesPath = _allowNotices;

  /// The first screen without an account.
  static const welcome = '/welcome';

  /// «خصوصيتك», before the number is asked.
  static const startPrivacy = '/start/privacy';

  /// The whole privacy text.
  static const privacyText = '/privacy';

  /// The privacy text changed.
  static const reconsent = '/reconsent';

  /// Signing in, whichever step.
  static const signIn = '/sign-in';

  /// «عرّفنا بنفسك».
  static const me = '/start/me';

  /// «استعد حسابك القديم».
  static const recover = '/start/recover';

  /// The charts on the number, right after the first sign-in.
  static const found = '/start/found';

  /// The account is being deleted.
  static const restore = '/restore';

  /// «عائلتي».
  static const family = '/family';

  /// «فرد جديد».
  static const familyAdd = '/family/add';

  /// «ملفات على رقمك».
  static const charts = '/family/charts';

  /// «من صاحب هذا الملف؟» of one of them.
  static String chart(String id) => '$charts/$id';

  /// One person of the family.
  static String person(String id) => '/family/person/$id';

  /// Their data.
  static String personEdit(String id) => '${person(id)}/edit';

  /// The ways to an adult's consent.
  static String consent(String id) => '${person(id)}/consent';

  /// At reception.
  static String consentAtClinic(String id) => '${consent(id)}/clinic';

  /// By a code from their phone.
  static String consentCode(String id) => '${consent(id)}/code';

  /// «من يرى ملفي من عائلتي».
  static const viewers = '/file-viewers';

  /// A code for one of them.
  static const viewersGive = '/file-viewers/give';

  /// A prescription, for the pharmacist to read.
  static String pharmacy(String paperId) => '${paper(paperId)}/pharmacy';

  /// What was said of a person's health (A-11b-06).
  static String health(String personId) => '/file/health/$personId';

  /// One question of it: [topic] is the question's name, never an answer.
  static String healthTopic(String personId, String topic) =>
      '${health(personId)}/about/$topic';

  /// Which clinics see it.
  static String healthSharing(String personId) => '${health(personId)}/sharing';

  /// Who opened a person's file in the clinics (A-11b-06).
  static String openings(String personId) => '/file/openings/$personId';

  /// Open to everyone, signed in or not.
  static const List<String> always = [privacyText, about, deleted];

  /// Open without an account (criterion 60).
  static const List<String> ofGuests = [
    welcome,
    startPrivacy,
    signIn,
    search,
    _doctor,
    _clinic,
    book,
  ];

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
