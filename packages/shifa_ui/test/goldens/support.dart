// One golden image per widget and state group: every state in Arabic RTL,
// light beside dark.
import 'dart:async';

import 'package:alchemist/alchemist.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The width of a widget on the 390 px phone (16 px margins).
const phoneContent = 358.0;

/// Both themes, light first.
final bothThemes = [
  ('light', ShifaThemeData.light()),
  ('dark', ShifaThemeData.dark()),
];

/// A golden test of [states] (name → widget) for the widget [fileName],
/// each drawn in every theme of [themes] (light beside dark by default),
/// right to left. [whilePerforming] holds an interaction (a press) while the
/// image is taken; [keyboardFocus] shows focus as a keyboard user sees it.
/// Animations are off, so the frame shows each state's final look.
/// [textScales] draws every state again at each text size; [pumpBefore] waits
/// for what takes longer than a few frames.
///
/// Like alchemist's `goldenTest`, it registers a test while `main` runs.
///
/// With neither golden config on (Windows and macOS without
/// `SHIFA_PLATFORM_GOLDENS=1`), alchemist would register a test with no
/// variant, which fails; the test is skipped with [goldensOffReason] instead
/// (slice 0.4-10, audit 0.4 F1).
void shifaGoldenTest(
  String description, {
  required String fileName,
  required Map<String, Widget> states,
  double width = phoneContent,
  double? height,
  Interaction? whilePerforming,
  bool keyboardFocus = false,
  List<(String, ShifaThemeData)>? themes,
  List<double> textScales = const [1],
  PumpAction? pumpBefore,
}) {
  final config = AlchemistConfig.current();
  final goldensOn =
      config.platformGoldensConfig.enabled || config.ciGoldensConfig.enabled;
  if (!goldensOn) {
    test(description, () {}, skip: goldensOffReason, tags: const ['golden']);
    return;
  }
  _register(
    description,
    fileName: fileName,
    states: states,
    width: width,
    height: height,
    whilePerforming: whilePerforming,
    keyboardFocus: keyboardFocus,
    themes: themes,
    textScales: textScales,
    pumpBefore: pumpBefore,
  );
}

/// Why golden tests are skipped outside Linux.
const goldensOffReason =
    'CI goldens are the Linux images, compared on Linux only; elsewhere run '
    '`node packages/shifa_ui/scripts/goldens.mjs` (Docker) to compare them.';

void _register(
  String description, {
  required String fileName,
  required Map<String, Widget> states,
  required double width,
  required double? height,
  required Interaction? whilePerforming,
  required bool keyboardFocus,
  required List<(String, ShifaThemeData)>? themes,
  required List<double> textScales,
  required PumpAction? pumpBefore,
}) => unawaited(
  goldenTest(
    description,
    fileName: fileName,
    // A spinner would turn for ever: a few frames, not "until it settles".
    pumpBeforeTest: pumpBefore ?? pumpNTimes(3),
    whilePerforming: whilePerforming,
    builder: () {
      if (keyboardFocus) {
        FocusManager.instance.highlightStrategy =
            FocusHighlightStrategy.alwaysTraditional;
        addTearDown(
          () => FocusManager.instance.highlightStrategy =
              FocusHighlightStrategy.automatic,
        );
      }
      final shown = themes ?? bothThemes;
      return GoldenTestGroup(
        columns: shown.length,
        children: [
          for (final MapEntry(key: name, value: widget) in states.entries)
            for (final scale in textScales)
              for (final (themeName, theme) in shown)
                GoldenTestScenario(
                  name: scale == 1
                      ? '$name · $themeName'
                      : '$name · $themeName · ×$scale',
                  child: _onPhone(theme, width, height, scale, widget),
                ),
        ],
      );
    },
  ),
);

/// Holds a finger on every widget [finder] finds while the image is taken.
Interaction pressAll(Finder finder) => press(finder);

/// Answers alchemist's table for its child: the table asks for heights in
/// advance to choose the column's width, which a LayoutBuilder (the figures
/// of a turn, the grid of times) cannot tell. The width is fixed anyway.
class _NoIntrinsics extends SingleChildRenderObjectWidget {
  const new({super.child});

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderNoIntrinsics();
}

class _RenderNoIntrinsics extends RenderProxyBox {
  @override
  double computeMinIntrinsicHeight(double width) => 0;

  @override
  double computeMaxIntrinsicHeight(double width) => 0;

  @override
  double computeMinIntrinsicWidth(double height) => 0;

  @override
  double computeMaxIntrinsicWidth(double height) => 0;
}

Widget _onPhone(
  ShifaThemeData theme,
  double width,
  double? height,
  double textScale,
  Widget child,
) => Builder(
  builder: (context) => MediaQuery(
    data: MediaQuery.of(context).copyWith(
      disableAnimations: true,
      textScaler: textScale == 1 ? null : TextScaler.linear(textScale),
    ),
    child: Localizations(
      locale: const Locale('ar'),
      delegates: const [GlobalWidgetsLocalizations.delegate],
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: ShifaTheme(
          data: theme,
          child: ColoredBox(
            color: theme.colors.bgApp,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: SizedBox(
                width: width,
                height: height,
                child: _NoIntrinsics(child: child),
              ),
            ),
          ),
        ),
      ),
    ),
  ),
);
