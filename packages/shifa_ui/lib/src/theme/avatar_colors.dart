import 'dart:ui' show Color;

import 'package:flutter/foundation.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';

/// One hue of the initials avatars: the letters and the circle behind them.
@immutable
class ShifaAvatarTone {
  /// Letters in [fg] on [bg].
  const new({required this.fg, required this.bg});

  /// The initials.
  final Color fg;

  /// The circle.
  final Color bg;

  /// The pair a fraction [t] of the way to [other].
  ShifaAvatarTone lerp(ShifaAvatarTone other, double t) => ShifaAvatarTone(
    fg: Color.lerp(fg, other.fg, t)!,
    bg: Color.lerp(bg, other.bg, t)!,
  );

  @override
  bool operator ==(Object other) =>
      other is ShifaAvatarTone && other.fg == fg && other.bg == bg;

  @override
  int get hashCode => Object.hash(fg, bg);
}

/// The six hues of people's avatars, in the order the name's hash picks them
/// (green, gold, blue, violet, cyan, sand; as the web Avatar, OD-64). They
/// have no meaning and none is red.
@immutable
class ShifaAvatarColors {
  /// The hues of one theme; use [light] or [dark].
  const new(this.hues);

  /// The hues of the light theme.
  static const light = ShifaAvatarColors([
    ShifaAvatarTone(
      fg: ShifaColorsLight.colorAvatarGreenFg,
      bg: ShifaColorsLight.colorAvatarGreenBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsLight.colorAvatarGoldFg,
      bg: ShifaColorsLight.colorAvatarGoldBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsLight.colorAvatarBlueFg,
      bg: ShifaColorsLight.colorAvatarBlueBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsLight.colorAvatarVioletFg,
      bg: ShifaColorsLight.colorAvatarVioletBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsLight.colorAvatarCyanFg,
      bg: ShifaColorsLight.colorAvatarCyanBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsLight.colorAvatarSandFg,
      bg: ShifaColorsLight.colorAvatarSandBg,
    ),
  ]);

  /// The hues of the dark theme.
  static const dark = ShifaAvatarColors([
    ShifaAvatarTone(
      fg: ShifaColorsDark.colorAvatarGreenFg,
      bg: ShifaColorsDark.colorAvatarGreenBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsDark.colorAvatarGoldFg,
      bg: ShifaColorsDark.colorAvatarGoldBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsDark.colorAvatarBlueFg,
      bg: ShifaColorsDark.colorAvatarBlueBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsDark.colorAvatarVioletFg,
      bg: ShifaColorsDark.colorAvatarVioletBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsDark.colorAvatarCyanFg,
      bg: ShifaColorsDark.colorAvatarCyanBg,
    ),
    ShifaAvatarTone(
      fg: ShifaColorsDark.colorAvatarSandFg,
      bg: ShifaColorsDark.colorAvatarSandBg,
    ),
  ]);

  /// Six hues.
  final List<ShifaAvatarTone> hues;

  /// The hues a fraction [t] of the way to [other].
  ShifaAvatarColors lerp(ShifaAvatarColors other, double t) =>
      ShifaAvatarColors([
        for (var i = 0; i < hues.length; i++) hues[i].lerp(other.hues[i], t),
      ]);

  @override
  bool operator ==(Object other) =>
      other is ShifaAvatarColors && listEquals(hues, other.hues);

  @override
  int get hashCode => Object.hashAll(hues);
}
