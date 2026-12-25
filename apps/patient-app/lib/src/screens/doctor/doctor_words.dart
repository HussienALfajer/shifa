import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/doctors/pages.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/when.dart';

/// What the app says of doctors, prices and free times.
extension DoctorWords on AppWords {
  /// «عظمية»; empty for one a newer server knows.
  String specialtyName(Specialty? specialty) =>
      specialty == null ? '' : patientAppSpecialty(key: specialty.name);

  /// «مجمع النجار الطبي · فرع الشهباء».
  String clinicAt(String clinic, String? branch) =>
      [clinic, ?branch].where((part) => part.isNotEmpty).join(' · ');

  /// Where [doctor] works, in one line.
  String placeOf(Doctor doctor) => clinicAt(
    doctor.clinic,
    doctor.places.isEmpty ? null : doctor.places.join('، '),
  );

  /// «أقرب وقت: اليوم 17:15».
  String nextOf(Doctor doctor, DateTime now) =>
      doctor.online ? nearest(doctor.next, now) : patientAppPhoneOnly;

  /// See [nextOf].
  String nearest(Nearest? next, DateTime now) => switch (next) {
    Nearest(kind: NearestKind.slot, :final at?) => patientAppNextSlot(
      when: near(at, now),
    ),
    Nearest(kind: NearestKind.number, :final at?, :final number?) =>
      patientAppNextNumber(number: ltr('$number'), when: near(at, now)),
    Nearest(kind: NearestKind.full) => patientAppNextFull,
    Nearest(kind: NearestKind.none) => patientAppNextNone,
    _ => patientAppNextUnread,
  };

  /// «150,000 ل.س».
  String amount(int minor, String currency) =>
      patientAppMoney(amount: ltr(amountText(minor)), currency: currency);

  /// «150,000 ل.س», «مجانية», or that it is asked for at the clinic.
  String price(ShownFee fee) => !fee.known
      ? patientAppFeeAtClinic
      : fee.minor == 0
      ? patientAppFeeFree
      : amount(fee.minor!, fee.currency!);

  /// «المعاينة 150,000 ل.س».
  String feeLine(ShownFee fee) =>
      fee.known ? [?fee.name, price(fee)].join(' ') : patientAppFeeAsk;

  /// «15 دقيقة · 150,000 ل.س».
  String typeLine(VisitType type) => [
    '${patientAppMinutes(count: type.minutes)} · ${price(type.fee)}',
    if (type.bring case final bring?) patientAppBring(what: bring),
  ].join('. ');
}

/// «150,000» of 15000000 hundredths; «12.50» where there are some left.
String amountText(int minor) {
  final whole = '${minor.abs() ~/ 100}';
  final left = minor.abs() % 100;
  final grouped = StringBuffer(minor < 0 ? '-' : '');
  for (var i = 0; i < whole.length; i++) {
    if (i > 0 && (whole.length - i) % 3 == 0) grouped.write(',');
    grouped.write(whole[i]);
  }
  return left == 0 ? '$grouped' : '$grouped.${'$left'.padLeft(2, '0')}';
}
