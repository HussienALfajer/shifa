import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/avatar_colors.dart';
import 'package:shifa_ui/src/theme/theme.dart';

/// The five sizes of an avatar (the web Avatar's).
enum ShifaAvatarSize {
  /// 24: a dense row.
  xs(ShifaTokens.sizeAvatarXs, ShifaTokens.fontSize100),

  /// 32: a chip, a line of a card.
  sm(ShifaTokens.sizeAvatarSm, ShifaTokens.fontSize200),

  /// 40: beside a name.
  md(ShifaTokens.sizeAvatarMd, ShifaTokens.fontSize250),

  /// 56: a doctor's card.
  lg(ShifaTokens.sizeAvatarLg, ShifaTokens.fontSize400),

  /// 80: the head of a page.
  xl(ShifaTokens.sizeAvatarXl, ShifaTokens.fontSize600);

  new(this.side, this.letters);

  /// The circle's diameter.
  final double side;

  /// The size of the initials.
  final double letters;
}

/// Titles that come before a name and are not part of it.
const _titles = {'د.', 'د', 'أ.', 'م.', 'Dr.', 'Dr'};
final _latin = RegExp('^[A-Za-z]');

/// The first letters of the first and last names, as on the web: titles and
/// «ال» skipped, a space between Arabic letters, two capitals in Latin.
String shifaInitials(String name) {
  final words = name
      .split(RegExp(r'\s+'))
      .where((word) => word.isNotEmpty && !_titles.contains(word))
      .map((w) => w.startsWith('ال') && w.length > 2 ? w.substring(2) : w)
      .toList();
  if (words.isEmpty) return '';
  final letters = [
    words.first.substring(0, 1),
    if (words.length > 1) words.last.substring(0, 1),
  ];
  return _latin.hasMatch(words.first)
      ? letters.join().toUpperCase()
      : letters.join(' ');
}

/// The place of [name]'s hue in the six: the web's FNV-1a over its
/// characters, so one person has one colour on every screen of Shifa.
int shifaAvatarHue(String name) {
  var hash = 0x811c9dc5;
  for (final rune in name.trim().runes) {
    hash ^= rune;
    hash = (hash * 0x01000193) & 0xffffffff;
  }
  return hash % 6;
}

/// A person's initials on their hue (OD-64). It never grows with the text
/// size: the name beside it does. A screen reader hears [name] unless
/// [decorative] (the name is already written beside it).
class ShifaAvatar extends StatelessWidget {
  /// The avatar of [name].
  const new({
    required this.name,
    this.size = ShifaAvatarSize.md,
    this.decorative = false,
    super.key,
  });

  /// The person's full name.
  final String name;

  /// How large.
  final ShifaAvatarSize size;

  /// True beside the written name.
  final bool decorative;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final ShifaAvatarTone(:fg, :bg) =
        shifa.avatars.hues[shifaAvatarHue(name) % shifa.avatars.hues.length];
    final circle = Container(
      width: size.side,
      height: size.side,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
      child: Text(
        shifaInitials(name),
        maxLines: 1,
        softWrap: false,
        textScaler: TextScaler.noScaling,
        style: shifa.typography.titleSm.copyWith(
          color: fg,
          fontSize: size.letters,
          height: 1,
        ),
      ),
    );
    if (decorative) return ExcludeSemantics(child: circle);
    return Semantics(
      label: name,
      image: true,
      excludeSemantics: true,
      child: circle,
    );
  }
}
