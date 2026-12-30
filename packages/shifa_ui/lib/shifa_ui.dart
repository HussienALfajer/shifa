/// Shifa's Flutter design system for the patient app.
///
/// The design tokens generated from `packages/tokens`, the light and dark
/// `ShifaTheme` built from them, and Shifa's base widgets. Built on Flutter's
/// widgets layer, not on Material.
library;

// The generated constants are `Color` values; exporting the type lets a
// consumer use them without importing dart:ui itself.
export 'dart:ui' show Color;

export 'src/generated/tokens.g.dart';
export 'src/licences.dart';
export 'src/theme/avatar_colors.dart';
export 'src/theme/colors.dart';
export 'src/theme/metrics.dart';
export 'src/theme/status_colors.dart';
export 'src/theme/theme.dart';
export 'src/theme/typography.dart';
export 'src/widgets/app_bar.dart';
export 'src/widgets/appointment_card.dart';
export 'src/widgets/avatar.dart';
export 'src/widgets/badge.dart';
export 'src/widgets/booking.dart';
export 'src/widgets/bottom_sheet.dart';
export 'src/widgets/button.dart';
export 'src/widgets/call_view.dart';
export 'src/widgets/called_card.dart';
export 'src/widgets/card.dart';
export 'src/widgets/chip.dart';
export 'src/widgets/choice_bar.dart';
export 'src/widgets/code_cells.dart';
export 'src/widgets/doctor_card.dart';
export 'src/widgets/facts.dart';
export 'src/widgets/glyph.dart';
export 'src/widgets/icon_button.dart';
export 'src/widgets/list_item.dart';
export 'src/widgets/mouth/marks.dart' hide ToothBadge;
export 'src/widgets/mouth/mouth.dart';
export 'src/widgets/mouth/tooth_mark.dart' show ShifaToothLine;
export 'src/widgets/mouth/tooth_words.dart';
export 'src/widgets/notice.dart';
export 'src/widgets/option.dart';
export 'src/widgets/panel.dart';
export 'src/widgets/plan.dart';
export 'src/widgets/plan_parts.dart';
export 'src/widgets/qr_code.dart';
export 'src/widgets/row_list.dart';
export 'src/widgets/scan_frame.dart';
export 'src/widgets/segmented.dart';
export 'src/widgets/select.dart';
export 'src/widgets/signature.dart';
export 'src/widgets/skeleton.dart';
export 'src/widgets/snackbar.dart';
export 'src/widgets/spinner.dart';
export 'src/widgets/step_bar.dart';
export 'src/widgets/tab_bar.dart';
export 'src/widgets/text_field.dart';
export 'src/widgets/text_roles.dart' show stacksAt;
export 'src/widgets/toggles.dart';
export 'src/widgets/turn_card.dart';
