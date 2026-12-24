import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/avatar.dart';
import 'package:shifa_ui/src/widgets/badge.dart';
import 'package:shifa_ui/src/widgets/card.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// A doctor in the search and among the favourites: who, what, where, and
/// the nearest time. The heart is its own button, beside the card's.
class ShifaDoctorCard extends StatelessWidget {
  /// The card of [name].
  const new({
    required this.name,
    required this.specialty,
    required this.place,
    required this.next,
    this.status,
    this.favourite = false,
    this.onFavourite,
    this.onPressed,
    super.key,
  });

  /// With the title: «د. سامر حداد».
  final String name;

  /// «طب عام».
  final String specialty;

  /// The clinic, the branch and the city.
  final String place;

  /// «أقرب وقت: اليوم 17:15», or «الحجز بالهاتف فقط».
  final String next;

  /// «طبيب موثّق».
  final ShifaBadge? status;

  /// Whether the person keeps this doctor.
  final bool favourite;

  /// Called with the new state; null shows no heart.
  final ValueChanged<bool>? onFavourite;

  /// Opens the doctor's page.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final onFavourite = this.onFavourite;
    final card = ShifaCard(
      padding: spacing.space4,
      onPressed: onPressed,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: spacing.space3,
        children: [
          Row(
            children: [
              ShifaAvatar(
                name: name,
                size: ShifaAvatarSize.lg,
                decorative: true,
              ),
              SizedBox(width: spacing.space3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name, style: shifa.strongText),
                    Text(specialty, style: shifa.quietText),
                  ],
                ),
              ),
              if (onFavourite != null)
                SizedBox(width: spacing.touchTarget + spacing.space3),
            ],
          ),
          Text(place, style: shifa.quietText),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: spacing.space3,
            runSpacing: spacing.space2,
            children: [
              Text(
                next,
                style: shifa.strongText.copyWith(
                  fontSize: shifa.typography.paragraphData.fontSize,
                ),
              ),
              ?status,
            ],
          ),
        ],
      ),
    );
    if (onFavourite == null) return card;
    return Stack(
      children: [
        card,
        PositionedDirectional(
          top: spacing.space5,
          end: spacing.space4,
          child: ShifaFavouriteButton(
            selected: favourite,
            onSelected: onFavourite,
          ),
        ),
      ],
    );
  }
}

/// The heart that keeps a doctor: a tinted circle when kept, so the state is
/// not the shape's colour alone, and a name that says what a press does.
class ShifaFavouriteButton extends StatelessWidget {
  /// The heart, kept when [selected].
  const new({
    required this.selected,
    required this.onSelected,
    this.addLabel = 'أضف إلى المفضلة',
    this.removeLabel = 'أزل من المفضلة',
    super.key,
  });

  /// Kept or not.
  final bool selected;

  /// Called with the new state; null disables it.
  final ValueChanged<bool>? onSelected;

  /// Its name while not kept.
  final String addLabel;

  /// Its name while kept.
  final String removeLabel;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final onSelected = this.onSelected;
    return ShifaPressable(
      onPressed: onSelected == null ? null : () => onSelected(!selected),
      semanticLabel: selected ? removeLabel : addLabel,
      builder: (context, state) => AnimatedContainer(
        duration: ShifaMotion.duration(context, shifa.motion.fast),
        curve: shifa.motion.standard,
        width: shifa.spacing.touchTarget,
        height: shifa.spacing.touchTarget,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: selected
              ? c.selectionStrong
              : state.pressed
              ? c.selectionDefault
              : c.selectionStrong.withValues(alpha: 0),
          border: state.focused
              ? Border.all(
                  color: c.borderFocus,
                  width: shifa.shapes.borderFocus,
                )
              : null,
        ),
        child: ShifaGlyph(
          ShifaGlyphs.heart,
          size: shifa.spacing.space6,
          color: state.enabled ? c.textDefault : c.textDisabled,
        ),
      ),
    );
  }
}
