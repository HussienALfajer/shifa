import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// One day a patient may choose.
@immutable
class ShifaDay {
  /// The day [number] of its month.
  const new({
    required this.weekday,
    required this.number,
    required this.note,
    this.open = true,
  });

  /// «الخميس».
  final String weekday;

  /// «24».
  final String number;

  /// What it holds: «11 وقتًا», «عطلة», «اكتمل».
  final String note;

  /// False: nothing to choose there.
  final bool open;
}

/// The days of a booking, scrolling sideways; closed and full days stay in
/// their place, disabled, and say why. [padding] is the space at both ends.
class ShifaDayBar extends StatelessWidget {
  /// The [days] with [selected] chosen.
  const new({
    required this.days,
    required this.selected,
    required this.onSelected,
    this.padding = 0,
    super.key,
  });

  /// The days in order.
  final List<ShifaDay> days;

  /// The chosen one's place; null before a choice.
  final int? selected;

  /// Called with a day's place.
  final ValueChanged<int> onSelected;

  /// The space at both ends.
  final double padding;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    padding: EdgeInsetsDirectional.symmetric(horizontal: padding),
    child: Row(
      spacing: context.shifa.spacing.space2,
      children: [
        for (final (i, day) in days.indexed)
          _Day(
            day: day,
            selected: i == selected,
            onPressed: day.open ? () => onSelected(i) : null,
          ),
      ],
    ),
  );
}

class _Day extends StatelessWidget {
  const new({
    required this.day,
    required this.selected,
    required this.onPressed,
  });

  final ShifaDay day;
  final bool selected;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    return ShifaPressable(
      onPressed: onPressed,
      selected: selected,
      exclusive: true,
      builder: (context, state) {
        final fg = state.enabled ? c.textDefault : c.textMuted;
        final small = shifa.smallText.copyWith(color: fg);
        return AnimatedContainer(
          duration: ShifaMotion.duration(context, shifa.motion.fast),
          curve: shifa.motion.standard,
          constraints: const BoxConstraints(minWidth: ShifaTokens.width19),
          padding: EdgeInsetsDirectional.all(spacing.space2),
          decoration: BoxDecoration(
            color: !state.enabled
                ? c.bgSurfaceRaised
                : selected
                ? c.selectionStrong
                : state.pressed
                ? c.selectionSubtle
                : c.bgSurface,
            borderRadius: BorderRadius.circular(shifa.shapes.radiusControl),
            border: Border.all(
              color: state.focused
                  ? c.borderFocus
                  : selected
                  ? c.brandPrimary
                  : c.borderDefault,
              width: state.focused
                  ? shifa.shapes.borderFocus
                  : shifa.shapes.borderDefault,
            ),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(day.weekday, style: small),
              Text(
                day.number,
                style: shifa.typography.titleSm.copyWith(
                  color: fg,
                  fontFeatures: shifa.typography.paragraphData.fontFeatures,
                ),
              ),
              Text(day.note, style: small),
            ],
          ),
        );
      },
    );
  }
}

/// One time a patient may choose, «10:15»; not `open` when somebody took it
/// meanwhile, drawn struck through.
typedef ShifaTime = ({String time, bool open});

/// The times of one half of a day under its name, as many beside each other
/// as fit.
class ShifaTimeGrid extends StatelessWidget {
  /// The [times] under [title] with [selected] chosen.
  const new({
    required this.title,
    required this.times,
    required this.selected,
    required this.onSelected,
    this.takenLabel = 'محجوز',
    super.key,
  });

  /// «صباحًا».
  final String title;

  /// The times in order.
  final List<ShifaTime> times;

  /// The chosen time; null before a choice.
  final String? selected;

  /// Called with a time.
  final ValueChanged<String> onSelected;

  /// What a screen reader adds to a taken time.
  final String takenLabel;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final gap = shifa.spacing.space2;
    final letters = MediaQuery.textScalerOf(context)
        .scale(shifa.typography.paragraphMd.fontSize!);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: shifa.spacing.space3,
      children: [
        Semantics(header: true, child: Text(title, style: shifa.strongText)),
        LayoutBuilder(
          builder: (context, box) {
            // Five characters of a time and its insets, at least 80.
            final least = math.max<double>(
              ShifaTokens.width20,
              letters * 3 + shifa.spacing.space4,
            );
            final columns = math.max(
              1,
              ((box.maxWidth + gap) / (least + gap)).floor(),
            );
            final width = (box.maxWidth - gap * (columns - 1)) / columns;
            return Wrap(
              spacing: gap,
              runSpacing: gap,
              children: [
                for (final time in times)
                  SizedBox(
                    width: width.floorToDouble(),
                    child: _Time(
                      time: time,
                      selected: time.time == selected,
                      takenLabel: takenLabel,
                      onPressed: time.open ? () => onSelected(time.time) : null,
                    ),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}

class _Time extends StatelessWidget {
  const new({
    required this.time,
    required this.selected,
    required this.takenLabel,
    required this.onPressed,
  });

  final ShifaTime time;
  final bool selected;
  final String takenLabel;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    return ShifaPressable(
      onPressed: onPressed,
      selected: selected,
      exclusive: true,
      semanticHint: time.open ? null : takenLabel,
      builder: (context, state) {
        final (bg, fg, line) = !state.enabled
            ? (c.bgSurfaceRaised, c.textMuted, c.borderDefault)
            : selected
            ? (c.brandPrimary, c.brandOnPrimary, c.brandPrimary)
            : (
                state.pressed ? c.selectionSubtle : c.bgSurface,
                c.textDefault,
                c.borderStrong,
              );
        return AnimatedContainer(
          duration: ShifaMotion.duration(context, shifa.motion.fast),
          curve: shifa.motion.standard,
          constraints: BoxConstraints(minHeight: shifa.spacing.touchTarget),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(shifa.shapes.radiusInput),
            border: Border.all(
              color: state.focused ? c.borderFocus : line,
              width: state.focused
                  ? shifa.shapes.borderFocus
                  : shifa.shapes.borderDefault,
            ),
          ),
          child: Text(
            time.time,
            style: shifa.typography.labelMd.copyWith(
              color: fg,
              fontFeatures: shifa.typography.paragraphData.fontFeatures,
              decoration: state.enabled ? null : TextDecoration.lineThrough,
            ),
          ),
        );
      },
    );
  }
}
