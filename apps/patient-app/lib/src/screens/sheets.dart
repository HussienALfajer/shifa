import 'package:flutter/widgets.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Asks before something is ended or erased: [title], [body] below it, what
/// [confirm] does, and «تراجع». True when it was confirmed. [others] stand
/// between the two and close the question themselves.
Future<bool> confirmSheet(
  BuildContext context, {
  required String title,
  required List<Widget> body,
  required String confirm,
  bool danger = true,
  String? cancel,
  List<Widget> others = const [],
}) async {
  final navigator = Navigator.of(context);
  void yes() => navigator.pop(true);
  final answer = await showShifaBottomSheet<bool>(
    context,
    title: title,
    closeLabel: context.words.patientAppClose,
    builder: (context) => SheetBody(children: body),
    actions: [
      if (danger) MainButton.danger(confirm, yes) else MainButton(confirm, yes),
      ...others,
      MainButton.light(
        cancel ?? context.words.patientAppUndo,
        () => navigator.pop(false),
      ),
    ],
  );
  return answer ?? false;
}

/// What stands inside a panel from below.
class SheetBody extends StatelessWidget {
  /// The [children], 12 apart.
  const new({required this.children, super.key});

  /// From the top.
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsetsDirectional.symmetric(
      horizontal: context.shifa.spacing.space5,
      vertical: context.shifa.spacing.space3,
    ),
    child: Stacked(children: children),
  );
}
