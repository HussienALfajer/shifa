import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';

/// The text roles of the patient app's sheet, each a named style with its
/// colour. Not exported: the widgets share them.
extension ShifaTextRoles on ShifaThemeData {
  /// 16/600: a name, a title of a row.
  TextStyle get strongText => typography.paragraphMd.copyWith(
    color: colors.textDefault,
    fontWeight: typography.titleSm.fontWeight,
    fontFeatures: typography.paragraphData.fontFeatures,
  );

  /// 15/400 quiet: a specialty, a place.
  TextStyle get quietText =>
      typography.paragraphData.copyWith(color: colors.textMuted);

  /// 12/400 quiet: a clinic under a paper.
  TextStyle get smallText =>
      typography.paragraphCaption.copyWith(color: colors.textMuted);
}

/// [size] of a glyph beside words, growing with them up to 1.4 times (the
/// sheet's big frames).
double glyphBeside(BuildContext context, double size) =>
    size * math.min(1.4, MediaQuery.textScalerOf(context).scale(1));

/// Whether text is so large that things side by side go one under another
/// (the sheet's big frames, drawn at twice the size).
bool stacksAt(BuildContext context) =>
    MediaQuery.textScalerOf(context).scale(1) >= 1.5;
