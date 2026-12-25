import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';

/// The call on the home screen: where to go, on the brand's green, announced
/// at once by a screen reader.
class ShifaCalledCard extends StatelessWidget {
  /// Says [title] and [detail].
  const new({required this.title, required this.detail, super.key});

  /// «تفضّل إلى العيادة 2».
  final String title;

  /// Whose turn, the number and the doctor.
  final String detail;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final on = shifa.colors.brandOnPrimary;
    return Semantics(
      container: true,
      liveRegion: true,
      child: MergeSemantics(
        child: Container(
          padding: EdgeInsetsDirectional.all(spacing.space5),
          decoration: BoxDecoration(
            color: shifa.colors.brandPrimary,
            borderRadius: BorderRadius.circular(shifa.shapes.radiusSurface),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            spacing: spacing.space2,
            children: [
              Text(title, style: shifa.typography.titleLg.copyWith(color: on)),
              Text(
                detail,
                style: shifa.typography.paragraphMd.copyWith(color: on),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
