import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';

/// The package that declares the fonts (`pubspec.yaml`); a [TextStyle] with
/// this package finds them from any app.
const _fontPackage = 'shifa_ui';

/// Digits of one width, so a number that changes does not move.
const _tabular = [FontFeature.tabularFigures()];

FontWeight _weight(int value) => FontWeight.values[value ~/ 100 - 1];

TextStyle _style(
  List<String> family,
  double size,
  int weight,
  double leading,
) => TextStyle(
  // The first family of the token is the one shifa_ui ships; the rest are
  // CSS fallbacks with no meaning on Flutter.
  fontFamily: family.first,
  package: _fontPackage,
  fontSize: size,
  fontWeight: _weight(weight),
  height: leading,
  leadingDistribution: TextLeadingDistribution.even,
);

/// The named text styles of the design language, from the generated tokens.
/// Sizes are the comfortable (touch) density. Colour is not part of a style:
/// widgets add the colour of their meaning.
@immutable
class ShifaTypography {
  /// Every named style; use [standard].
  const new({
    required this.titleDisplay,
    required this.titleLg,
    required this.titleMd,
    required this.titleSm,
    required this.turnNumber,
    required this.callNumber,
    required this.callTitle,
    required this.labelMd,
    required this.labelSm,
    required this.paragraphLg,
    required this.paragraphMd,
    required this.paragraphData,
    required this.paragraphCaption,
    required this.paragraphReading,
  });

  /// The styles of both themes (type does not change with the theme).
  static final standard = ShifaTypography(
    titleDisplay: _style(
      ShifaTokens.textStyleTitleDisplayFamily,
      ShifaTokens.textStyleTitleDisplaySize,
      ShifaTokens.textStyleTitleDisplayWeight,
      ShifaTokens.textStyleTitleDisplayLeading,
    ),
    titleLg: _style(
      ShifaTokens.textStyleTitleLgFamily,
      ShifaTokens.textStyleTitleLgSize,
      ShifaTokens.textStyleTitleLgWeight,
      ShifaTokens.textStyleTitleLgLeading,
    ),
    titleMd: _style(
      ShifaTokens.textStyleTitleMdFamily,
      ShifaTokens.textStyleTitleMdSize,
      ShifaTokens.textStyleTitleMdWeight,
      ShifaTokens.textStyleTitleMdLeading,
    ),
    titleSm: _style(
      ShifaTokens.textStyleTitleSmFamily,
      ShifaTokens.textStyleTitleSmSize,
      ShifaTokens.textStyleTitleSmWeight,
      ShifaTokens.textStyleTitleSmLeading,
    ),
    turnNumber: _style(
      ShifaTokens.textStyleTurnNumberFamily,
      ShifaTokens.textStyleTurnNumberSize,
      ShifaTokens.textStyleTurnNumberWeight,
      ShifaTokens.textStyleTurnNumberLeading,
    ).copyWith(fontFeatures: _tabular),
    callNumber: _style(
      ShifaTokens.textStyleCallNumberFamily,
      ShifaTokens.textStyleCallNumberSize,
      ShifaTokens.textStyleCallNumberWeight,
      ShifaTokens.textStyleCallNumberLeading,
    ).copyWith(fontFeatures: _tabular),
    callTitle: _style(
      ShifaTokens.textStyleCallTitleFamily,
      ShifaTokens.textStyleCallTitleSize,
      ShifaTokens.textStyleCallTitleWeight,
      ShifaTokens.textStyleCallTitleLeading,
    ),
    labelMd: _style(
      ShifaTokens.textStyleLabelMdFamily,
      ShifaDensityComfortable.textStyleLabelMdSize,
      ShifaTokens.textStyleLabelMdWeight,
      ShifaTokens.textStyleLabelMdLeading,
    ),
    labelSm: _style(
      ShifaTokens.textStyleLabelSmFamily,
      ShifaTokens.textStyleLabelSmSize,
      ShifaTokens.textStyleLabelSmWeight,
      ShifaTokens.textStyleLabelSmLeading,
    ),
    paragraphLg: _style(
      ShifaTokens.textStyleParagraphLgFamily,
      ShifaTokens.textStyleParagraphLgSize,
      ShifaTokens.textStyleParagraphLgWeight,
      ShifaTokens.textStyleParagraphLgLeading,
    ),
    paragraphMd: _style(
      ShifaTokens.textStyleParagraphMdFamily,
      ShifaDensityComfortable.textStyleParagraphMdSize,
      ShifaTokens.textStyleParagraphMdWeight,
      ShifaTokens.textStyleParagraphMdLeading,
    ),
    paragraphData: _style(
      ShifaTokens.textStyleParagraphDataFamily,
      ShifaDensityComfortable.textStyleParagraphDataSize,
      ShifaTokens.textStyleParagraphDataWeight,
      ShifaTokens.textStyleParagraphDataLeading,
    ).copyWith(fontFeatures: _tabular),
    paragraphCaption: _style(
      ShifaTokens.textStyleParagraphCaptionFamily,
      ShifaTokens.textStyleParagraphCaptionSize,
      ShifaTokens.textStyleParagraphCaptionWeight,
      ShifaTokens.textStyleParagraphCaptionLeading,
    ),
    paragraphReading: _style(
      ShifaTokens.textStyleParagraphReadingFamily,
      ShifaTokens.textStyleParagraphReadingSize,
      ShifaTokens.textStyleParagraphReadingWeight,
      ShifaTokens.textStyleParagraphReadingLeading,
    ),
  );

  /// 44/700: queue numbers.
  final TextStyle titleDisplay;

  /// 31/600.
  final TextStyle titleLg;

  /// 25/600.
  final TextStyle titleMd;

  /// 20/600: app bar and sheet titles.
  final TextStyle titleSm;

  /// 88/700 with tabular digits: my number on the live screen.
  final TextStyle turnNumber;

  /// 120/700 with tabular digits: my number while I am called.
  final TextStyle callNumber;

  /// 31/600 at 1.35: «حان دورك».
  final TextStyle callTitle;

  /// 16/500: buttons.
  final TextStyle labelMd;

  /// 14/500: field labels, chips.
  final TextStyle labelSm;

  /// 18/400.
  final TextStyle paragraphLg;

  /// 16/400: body text.
  final TextStyle paragraphMd;

  /// 15/400 with tabular digits: dates, times, numbers.
  final TextStyle paragraphData;

  /// 12/400: captions only.
  final TextStyle paragraphCaption;

  /// 18/400 Naskh at 1.8: long reading text.
  final TextStyle paragraphReading;

  List<TextStyle> get _values => [
    titleDisplay,
    titleLg,
    titleMd,
    titleSm,
    turnNumber,
    callNumber,
    callTitle,
    labelMd,
    labelSm,
    paragraphLg,
    paragraphMd,
    paragraphData,
    paragraphCaption,
    paragraphReading,
  ];

  /// The styles a fraction [t] of the way to [other].
  ShifaTypography lerp(ShifaTypography other, double t) {
    final a = _values;
    final b = other._values;
    final c = [
      for (var i = 0; i < a.length; i++) TextStyle.lerp(a[i], b[i], t)!,
    ];
    var i = 0;
    TextStyle next() => c[i++];
    // In the order of [_values].
    return ShifaTypography(
      titleDisplay: next(),
      titleLg: next(),
      titleMd: next(),
      titleSm: next(),
      turnNumber: next(),
      callNumber: next(),
      callTitle: next(),
      labelMd: next(),
      labelSm: next(),
      paragraphLg: next(),
      paragraphMd: next(),
      paragraphData: next(),
      paragraphCaption: next(),
      paragraphReading: next(),
    );
  }

  @override
  bool operator ==(Object other) =>
      other is ShifaTypography && listEquals(_values, other._values);

  @override
  int get hashCode => Object.hashAll(_values);
}
