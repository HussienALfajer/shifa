/// Reads what people type: a whole name in one field, a date as written here.
library;

/// The longest part of a name the server takes.
const _longestPart = 40;

/// First words that never stand alone, «عبد الرحمن», «أبو بكر».
const _begins = {'عبد', 'أبو', 'ابو', 'أم', 'ام', 'آل', 'ال', 'بن', 'ابن'};

/// Second words that belong to the one before, «نور الدين», «عبد الله».
const _ends = {'الدين', 'الله', 'الإسلام', 'الاسلام', 'الزهراء'};

/// «ريم أحمد العلي» in its parts: hers, her father's and the family's. Null
/// for a single word, or for what is no name.
({String given, String? father, String family})? nameParts(String typed) {
  // The stretching mark is decoration, and the server takes letters only.
  final words = typed.replaceAll('ـ', '').trim().split(RegExp(r'\s+'));
  final names = <String>[];
  var joins = false;
  for (final word in words) {
    if (names.isNotEmpty && (joins || _ends.contains(word))) {
      names.last = '${names.last} $word';
    } else {
      names.add(word);
    }
    joins = _begins.contains(word);
  }
  if (names.length < 2) return null;
  final given = names.first;
  final father = names.length > 2 ? names[1] : null;
  final family = names.sublist(father == null ? 1 : 2).join(' ');
  final parts = [given, ?father, family];
  if (parts.any((part) => part.length > _longestPart || !_isName(part))) {
    return null;
  }
  return (given: given, father: father, family: family);
}

/// Arabic or Latin letters with their marks, spaces, hyphens, apostrophes.
bool _isName(String part) =>
    RegExp(r"^[\p{L}\p{M} '’-]+$", unicode: true).hasMatch(part) &&
    RegExp(r'\p{L}', unicode: true).hasMatch(part);

/// «14/03/1992» as «1992-03-14»; null when there was no such day, or not yet
/// by [today], which is the clinics' day.
String? birthDateOf(String typed, DateTime today) {
  final parts = typed.trim().split(RegExp(r'[/\-. ]+'));
  if (parts.length != 3) return null;
  final numbers = [for (final part in parts) int.tryParse(part)];
  final [day, month, year] = numbers;
  if (day == null || month == null || year == null || year < 1900) return null;
  final date = DateTime.utc(year, month, day);
  if (date.month != month || date.day != day) return null;
  if (date.isAfter(DateTime.utc(today.year, today.month, today.day))) {
    return null;
  }
  return date.toIso8601String().substring(0, 10);
}

/// «14/03/1992» of a day kept as a date.
String typedDateOf(DateTime date) =>
    '${'${date.day}'.padLeft(2, '0')}/${'${date.month}'.padLeft(2, '0')}/'
    '${date.year}';
