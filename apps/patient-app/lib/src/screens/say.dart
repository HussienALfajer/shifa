import 'package:flutter/widgets.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The roles text has on a screen (the drawings' classes).
enum _Role { title, heading, body, strong, quiet, small }

/// A piece of text in one of the app's roles.
class Say extends StatelessWidget {
  /// 16: what the screen explains.
  const new(this.text, {this.centred = false, super.key}) : _role = _Role.body;

  /// 25: the one thing a screen says.
  const new title(this.text, {this.centred = false, super.key})
    : _role = _Role.title;

  /// 20: the name of a part.
  const new heading(this.text, {this.centred = false, super.key})
    : _role = _Role.heading;

  /// 16 and heavy: a name, a figure.
  const new strong(this.text, {this.centred = false, super.key})
    : _role = _Role.strong;

  /// 15 and quiet: a detail.
  const new quiet(this.text, {this.centred = false, super.key})
    : _role = _Role.quiet;

  /// 12 and quiet: a note.
  const new small(this.text, {this.centred = false, super.key})
    : _role = _Role.small;

  /// The words.
  final String text;

  /// In the middle of the line.
  final bool centred;

  final _Role _role;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final type = shifa.typography;
    // Inside a filled panel the text takes the panel's colour.
    final around = DefaultTextStyle.of(context).style.color;
    final filled = around == shifa.colors.brandOnPrimary;
    final on = filled ? around : shifa.colors.textDefault;
    final quiet = filled ? around : shifa.colors.textMuted;
    final words = Text(
      text,
      textAlign: centred ? TextAlign.center : null,
      style: switch (_role) {
        _Role.title => type.titleMd.copyWith(color: on),
        _Role.heading => type.titleSm.copyWith(color: on),
        _Role.body => type.paragraphMd.copyWith(color: on),
        _Role.strong => type.paragraphMd.copyWith(
          color: on,
          fontWeight: type.titleSm.fontWeight,
          fontFeatures: type.paragraphData.fontFeatures,
        ),
        _Role.quiet => type.paragraphData.copyWith(color: quiet),
        _Role.small => type.paragraphCaption.copyWith(color: quiet),
      },
    );
    return switch (_role) {
      _Role.title || _Role.heading => Semantics(header: true, child: words),
      _ => words,
    };
  }
}
