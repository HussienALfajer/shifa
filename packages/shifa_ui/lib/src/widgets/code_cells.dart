import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/text_field.dart';

/// A code in cells, one character in each, left to right in Arabic too: the
/// code a family member shows. An empty cell shows a dot. The cells narrow
/// on a small phone and their characters stay inside at any text size.
class ShifaCodeCells extends StatelessWidget {
  /// The cells of [code].
  const new({
    required this.code,
    this.length = 6,
    this.label = 'الرمز',
    this.active = false,
    this.error = false,
    super.key,
  });

  /// What is known of the code; shorter than [length] while typing.
  final String code;

  /// How many cells.
  final int length;

  /// What a screen reader calls it; the characters are read one by one.
  final String label;

  /// The next empty cell is outlined: it is being typed.
  final bool active;

  /// The code is wrong: the cells are outlined in brick.
  final bool error;

  /// What an empty cell shows.
  static const _empty = '·';

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final gap = shifa.spacing.space2;
    final characters = code.characters.toList();
    return Semantics(
      label: label,
      value: characters.join(' '),
      excludeSemantics: true,
      child: LayoutBuilder(
        builder: (context, box) {
          final width = math.min(
            ShifaDensityComfortable.sizeControlMd,
            (box.maxWidth - gap * (length - 1)) / length,
          );
          return Row(
            textDirection: TextDirection.ltr,
            mainAxisAlignment: MainAxisAlignment.center,
            spacing: gap,
            children: [
              for (var i = 0; i < length; i++)
                _cell(
                  context,
                  width,
                  i < characters.length ? characters[i] : _empty,
                  next: active && i == math.min(characters.length, length - 1),
                ),
            ],
          );
        },
      ),
    );
  }

  Widget _cell(
    BuildContext context,
    double width,
    String character, {
    required bool next,
  }) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final title = shifa.typography.titleMd;
    return Container(
      width: width,
      height: ShifaDensityComfortable.sizeControlLg,
      alignment: Alignment.center,
      padding: EdgeInsets.all(shifa.spacing.space1),
      decoration: BoxDecoration(
        color: c.bgSurfaceRaised,
        borderRadius: BorderRadius.circular(shifa.shapes.radiusInput),
        border: error || next
            ? Border.all(
                color: error ? shifa.status.danger.fg : c.borderFocus,
                width: shifa.shapes.borderFocus,
              )
            : null,
      ),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          character,
          // Android's own monospace: a code is told apart by its characters'
          // shapes, 0 from O (the last family of the token).
          style: TextStyle(
            fontFamily: ShifaTokens.fontFamilyMono.last,
            fontSize: title.fontSize,
            fontWeight: title.fontWeight,
            height: title.height,
            color: c.textDefault,
          ),
        ),
      ),
    );
  }
}

/// Typing a code into [ShifaCodeCells]: the keyboard of digits, the phone's
/// own offer of the code that arrived, and Arabic digits turned Western.
/// Calls [onCompleted] when the last cell is filled.
class ShifaCodeField extends StatefulWidget {
  /// A field for a code of [length] digits.
  const new({
    required this.onCompleted,
    this.length = 6,
    this.label = 'رمز التحقق',
    this.error,
    this.enabled = true,
    this.autofocus = false,
    this.controller,
    super.key,
  });

  /// Called with the whole code.
  final ValueChanged<String> onCompleted;

  /// How many digits.
  final int length;

  /// Its name.
  final String label;

  /// What is wrong: «الرمز غير صحيح».
  final String? error;

  /// False while the code is being checked.
  final bool enabled;

  /// Take focus when first shown.
  final bool autofocus;

  /// The text; the field makes its own when null.
  final TextEditingController? controller;

  @override
  State<ShifaCodeField> createState() => _ShifaCodeFieldState();
}

class _ShifaCodeFieldState extends State<ShifaCodeField> {
  final TextEditingController _own = TextEditingController();
  final FocusNode _focus = FocusNode();

  TextEditingController get _controller => widget.controller ?? _own;

  void _activate() {
    if (!widget.enabled) return;
    _controller.selection = TextSelection.collapsed(
      offset: _controller.text.length,
    );
    _focus.requestFocus();
  }

  @override
  void dispose() {
    _own.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final error = widget.error;
    final hidden = shifa.colors.bgApp.withValues(alpha: 0);
    return MergeSemantics(
      child: Semantics(
        label: widget.label,
        hint: error,
        enabled: widget.enabled,
        onTap: widget.enabled ? _activate : null,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: shifa.spacing.space2,
          children: [
            GestureDetector(
              behavior: HitTestBehavior.opaque,
              excludeFromSemantics: true,
              onTap: _activate,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  // The real field, unseen: the cells show its text.
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: EditableText(
                      controller: _controller,
                      focusNode: _focus,
                      readOnly: !widget.enabled,
                      autofocus: widget.autofocus,
                      style: shifa.typography.titleMd.copyWith(color: hidden),
                      cursorColor: hidden,
                      backgroundCursorColor: hidden,
                      showCursor: false,
                      rendererIgnoresPointer: true,
                      enableInteractiveSelection: false,
                      keyboardType: TextInputType.number,
                      textInputAction: TextInputAction.done,
                      autofillHints: const [AutofillHints.oneTimeCode],
                      inputFormatters: [
                        const ShifaWesternDigitsFormatter(),
                        FilteringTextInputFormatter.digitsOnly,
                        LengthLimitingTextInputFormatter(widget.length),
                      ],
                      onChanged: (code) {
                        if (code.length == widget.length) {
                          widget.onCompleted(code);
                        }
                      },
                    ),
                  ),
                  ExcludeSemantics(
                    child: ListenableBuilder(
                      listenable: Listenable.merge([_controller, _focus]),
                      builder: (context, _) => ShifaCodeCells(
                        code: _controller.text,
                        length: widget.length,
                        active: _focus.hasFocus,
                        error: error != null,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            if (error != null)
              ExcludeSemantics(
                child: Text(
                  error,
                  textAlign: TextAlign.center,
                  style: shifa.typography.paragraphData.copyWith(
                    color: shifa.status.danger.fg,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
