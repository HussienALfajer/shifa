import 'package:flutter_test/flutter_test.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/core/typed.dart';

void main() {
  group('a name typed in one field', () {
    void reads(String typed, String given, String? father, String family) =>
        test(typed, () {
          final parts = nameParts(typed)!;
          expect(parts.given, given);
          expect(parts.father, father);
          expect(parts.family, family);
        });
    reads('ريم أحمد العلي', 'ريم', 'أحمد', 'العلي');
    reads(' ريم   العلي ', 'ريم', null, 'العلي');
    reads('عبد الرحمن أبو بكر الحلبي', 'عبد الرحمن', 'أبو بكر', 'الحلبي');
    reads('نور الدين عبد الله العمر', 'نور الدين', 'عبد الله', 'العمر');
    reads('ريم أحمد العلي الحسن', 'ريم', 'أحمد', 'العلي الحسن');
    reads('ريـــم العلي', 'ريم', null, 'العلي');

    test('is refused when it is one word, or none', () {
      for (final typed in ['', 'ريم', 'عبد الرحمن', 'ريم 123', '؟ ؟']) {
        expect(nameParts(typed), isNull, reason: typed);
      }
    });
  });

  test('a birth date is a day that was', () {
    final today = DateTime.utc(2026, 12, 20);
    expect(birthDateOf('14/03/1992', today), '1992-03-14');
    expect(birthDateOf('1-1-2020', today), '2020-01-01');
    expect(birthDateOf('20/12/2026', today), '2026-12-20');
    for (final typed in [
      '31/02/2021',
      '21/12/2026',
      '14/03',
      '1/1/92',
      '1/13/1992',
    ]) {
      expect(birthDateOf(typed, today), isNull, reason: typed);
    }
  });

  test('a mobile number of the two countries', () {
    for (final typed in [
      '0930000123',
      '0930 000 123',
      '930000123',
      '+963930000123',
      '00963 930 000 123',
    ]) {
      expect(
        mobileNumber(typed, PhoneCountry.syria),
        '+963930000123',
        reason: typed,
      );
    }
    expect(
      mobileNumber('0532 000 01 23', PhoneCountry.turkiye),
      '+905320000123',
    );
    for (final typed in ['0930012', '0212123456', '', '09300001234']) {
      expect(mobileNumber(typed, PhoneCountry.syria), isNull, reason: typed);
    }
  });

  test('a number is shown as people write it, left to right', () {
    expect(phoneText('+963930000123'), ltr('0930\u00a0000\u00a0123'));
    expect(phoneText('+963 ••• 123'), ltr('+963\u00a0•••\u00a0123'));
  });
}
