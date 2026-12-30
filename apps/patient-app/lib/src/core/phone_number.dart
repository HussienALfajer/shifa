/// The countries whose numbers can hold an account (criterion 1).
enum PhoneCountry {
  /// Syria.
  syria('963', 9),

  /// Türkiye.
  turkiye('90', 10);

  new(this.code, this.digits);

  /// The calling code.
  final String code;

  /// The digits of a mobile number after it.
  final int digits;

  /// What a mobile number begins with after the calling code.
  String get first => switch (this) {
    PhoneCountry.syria => '9',
    PhoneCountry.turkiye => '5',
  };
}

/// A mobile number as typed, «0930 000 123», as «+963930000123»; null when it
/// is none. The country's own code may be typed too.
String? mobileNumber(String typed, PhoneCountry country) {
  var digits = typed.replaceAll(RegExp('[^0-9]'), '');
  if (digits.startsWith('00')) digits = digits.substring(2);
  if (digits.length > country.digits && digits.startsWith(country.code)) {
    digits = digits.substring(country.code.length);
  }
  if (digits.startsWith('0')) digits = digits.substring(1);
  if (digits.length != country.digits || !digits.startsWith(country.first)) {
    return null;
  }
  return '+${country.code}$digits';
}

/// «+963930000123» as people here write it, «0930 000 123»; a number of
/// another country stays as it is. Always read left to right.
String phoneText(String phone) {
  for (final country in PhoneCountry.values) {
    final prefix = '+${country.code}';
    if (!phone.startsWith(prefix)) continue;
    final local = '0${phone.substring(prefix.length)}';
    if (local.length < 8 || local.contains(RegExp('[^0-9]'))) break;
    final head = local.length == 10 && local.startsWith('09') ? 4 : 3;
    final parts = [
      local.substring(0, head),
      local.substring(head, head + 3),
      local.substring(head + 3),
    ];
    return ltr(parts.join('\u00a0'));
  }
  // Masked by the server, «+963 ••• ••• 123»: never broken over two lines.
  return ltr(phone.replaceAll(' ', '\u00a0'));
}

/// «+963930000100» in groups, «+963 930 000 100»: a number that anybody may
/// dial, whatever the country of their own.
String phoneAbroad(String phone) {
  for (final country in PhoneCountry.values) {
    final prefix = '+${country.code}';
    if (!phone.startsWith(prefix)) continue;
    final rest = phone.substring(prefix.length);
    if (rest.length != country.digits) break;
    return ltr(
      [
        prefix,
        rest.substring(0, 3),
        rest.substring(3, 6),
        rest.substring(6),
      ].join('\u00a0'),
    );
  }
  return ltr(phone);
}

/// [text] kept left to right inside an Arabic line: a number, a code.
String ltr(String text) => '\u2066$text\u2069';
