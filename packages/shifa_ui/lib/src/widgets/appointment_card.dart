import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/avatar.dart';
import 'package:shifa_ui/src/widgets/badge.dart';
import 'package:shifa_ui/src/widgets/card.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// An appointment: when, how it stands, whose it is, with whom and where.
class ShifaAppointmentCard extends StatelessWidget {
  /// The appointment at [when].
  const new({
    required this.when,
    required this.person,
    required this.doctor,
    required this.place,
    this.status,
    this.note,
    this.onPressed,
    super.key,
  });

  /// «غدًا الخميس 24/12 · 10:15».
  final String when;

  /// Whose appointment.
  final String person;

  /// The doctor and the specialty.
  final String doctor;

  /// The clinic and the branch.
  final String place;

  /// «أكّدت الحضور», «بانتظار موافقة العيادة».
  final ShifaBadge? status;

  /// One line on a quiet fill: «بانتظار الاتصال», what changed.
  final String? note;

  /// Opens it.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final note = this.note;
    return ShifaCard(
      padding: spacing.space4,
      onPressed: onPressed,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: spacing.space3,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: spacing.space3,
            runSpacing: spacing.space2,
            children: [
              Text(
                when,
                style: shifa.typography.titleSm.copyWith(
                  color: shifa.colors.textDefault,
                  fontFeatures: shifa.typography.paragraphData.fontFeatures,
                ),
              ),
              ?status,
            ],
          ),
          Row(
            children: [
              ShifaAvatar(
                name: person,
                size: ShifaAvatarSize.sm,
                decorative: true,
              ),
              SizedBox(width: spacing.space2),
              Expanded(
                child: Text(
                  person,
                  style: shifa.strongText.copyWith(
                    fontSize: shifa.typography.paragraphData.fontSize,
                  ),
                ),
              ),
            ],
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(doctor, style: shifa.quietText),
              Text(place, style: shifa.quietText),
            ],
          ),
          if (note != null)
            Container(
              padding: EdgeInsetsDirectional.symmetric(
                vertical: spacing.space2,
                horizontal: spacing.space3,
              ),
              decoration: BoxDecoration(
                color: shifa.colors.bgSurfaceRaised,
                borderRadius: BorderRadius.circular(shifa.shapes.radiusInput),
              ),
              child: Text(
                note,
                style: shifa.typography.paragraphData.copyWith(
                  color: shifa.colors.textDefault,
                ),
              ),
            ),
        ],
      ),
    );
  }
}
