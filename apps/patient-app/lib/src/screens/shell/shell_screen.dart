import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The frame of the app's five main screens (criterion 36): the open tab and
/// the bar below it. Each tab keeps its place while another is open.
class ShellScreen extends StatelessWidget {
  /// The frame around [tabs].
  const new({required this.tabs, super.key});

  /// The open tab, and the way to the others.
  final StatefulNavigationShell tabs;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final current = tabs.currentIndex;
    return PopScope(
      // Android's back leaves the app from the home only.
      canPop: current == 0,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) tabs.goBranch(0);
      },
      child: Column(
        children: [
          Expanded(
            // The bar clears the system's bottom inset, not the tab above it.
            child: MediaQuery.removePadding(
              context: context,
              removeBottom: true,
              child: tabs,
            ),
          ),
          ShifaTabBar(
            label: words.patientAppTabsLabel,
            selected: current,
            onSelected: (i) => tabs.goBranch(i, initialLocation: i == current),
            tabs: [
              ShifaTab(glyph: ShifaGlyphs.home, label: words.patientAppTabHome),
              ShifaTab(
                glyph: ShifaGlyphs.calendar,
                label: words.patientAppTabAppointments,
              ),
              ShifaTab(
                glyph: ShifaGlyphs.search,
                label: words.patientAppTabSearch,
              ),
              ShifaTab(
                glyph: ShifaGlyphs.document,
                label: words.patientAppTabFile,
              ),
              ShifaTab(
                glyph: ShifaGlyphs.person,
                label: words.patientAppTabAccount,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// The top of a tab: its bar, the band while there is no connection, and what
/// scrolls below.
class TabFrame extends ConsumerWidget {
  /// A tab titled [title].
  const new({
    required this.title,
    required this.child,
    this.actions = const [],
    super.key,
  });

  /// The bar's title.
  final String title;

  /// The bar's buttons.
  final List<Widget> actions;

  /// The screen.
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final spacing = context.shifa.spacing;
    return Column(
      children: [
        ShifaAppBar(title: title, actions: actions),
        if (!ref.watch(onlineProvider))
          ShifaOfflineBand(text: context.words.patientAppOfflineBand),
        Expanded(
          child: SingleChildScrollView(
            padding: EdgeInsetsDirectional.symmetric(
              horizontal: spacing.space4,
              vertical: spacing.space5,
            ),
            child: SizedBox(width: double.infinity, child: child),
          ),
        ),
      ],
    );
  }
}
