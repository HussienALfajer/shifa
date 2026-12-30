import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/parts.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

export 'package:patient_app/src/screens/parts.dart';

/// The way back from a screen: to the one before, or to [fallback] when the
/// app was opened right here (a notification, a link).
void goBack(BuildContext context, {String fallback = Routes.home}) {
  if (context.canPop()) {
    context.pop();
  } else {
    context.go(fallback);
  }
}

/// A screen of the app: its bar, the band while there is no connection, what
/// scrolls, and the actions that stay at the foot.
class AppPage extends ConsumerWidget {
  /// A screen titled [title].
  const new({
    this.children = const [],
    this.body,
    this.title = '',
    this.root = false,
    this.fallback = Routes.home,
    this.onBack,
    this.actions = const [],
    this.foot = const [],
    this.footFollows = false,
    this.centred = false,
    this.band,
    this.lazy = false,
    super.key,
  });

  /// The bar's title; a screen without one has no bar.
  final String title;

  /// A tab: nothing to go back to.
  final bool root;

  /// Where back leads when nothing is behind this screen.
  final String fallback;

  /// In place of going to the screen before.
  final VoidCallback? onBack;

  /// The bar's buttons.
  final List<Widget> actions;

  /// What scrolls, 20 apart.
  final List<Widget> children;

  /// In place of [children]: what moves by itself, such as a paper that is
  /// brought nearer with two fingers.
  final Widget? body;

  /// Buttons and lines that stay below, the main one first.
  final List<Widget> foot;

  /// At twice the text size the [foot] comes after what scrolls: on a small
  /// phone it would cover what must be read before it is pressed.
  final bool footFollows;

  /// In the middle of the screen, for one that says a single thing.
  final bool centred;

  /// The band's words while there is no connection; ours without them.
  final String? band;

  /// For a list that may be long: only what is seen is laid out.
  final bool lazy;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final onBack = this.onBack;
    final follows = footFollows && stacksAt(context);
    final stays = foot.isNotEmpty && !follows;
    final page = Padding(
      padding: EdgeInsets.only(bottom: keyboard),
      child: Column(
        children: [
          if (title.isNotEmpty)
            ShifaAppBar(
              title: title,
              actions: actions,
              backLabel: context.words.patientAppBack,
              onBack: root
                  ? null
                  : onBack ?? () => goBack(context, fallback: fallback),
            ),
          if (!ref.watch(onlineProvider))
            ShifaOfflineBand(text: band ?? context.words.patientAppOfflineBand),
          Expanded(
            child: MediaQuery(
              data: MediaQuery.of(context)
                  .removeViewInsets(removeBottom: true)
                  .removePadding(
                    removeTop: title.isNotEmpty,
                    removeBottom: stays || keyboard > 0,
                  ),
              child: _Messages(
                child:
                    body ??
                    _Body(
                      centred: centred,
                      lazy: lazy,
                      children: [
                        ...children,
                        if (follows && foot.isNotEmpty)
                          Stacked(
                            gap: context.shifa.spacing.space2,
                            children: foot,
                          ),
                      ],
                    ),
              ),
            ),
          ),
          if (stays) PageFoot(children: foot),
        ],
      ),
    );
    if (onBack == null) return page;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) onBack();
      },
      child: page,
    );
  }
}

class _Body extends StatelessWidget {
  const new({
    required this.children,
    required this.centred,
    required this.lazy,
  });

  final List<Widget> children;
  final bool centred;
  final bool lazy;

  @override
  Widget build(BuildContext context) {
    final spacing = context.shifa.spacing;
    final insets = MediaQuery.paddingOf(context);
    final padding = EdgeInsetsDirectional.only(
      start: spacing.space4,
      end: spacing.space4,
      top: spacing.space5 + insets.top,
      bottom: spacing.space6 + insets.bottom,
    );
    if (lazy) {
      return ListView.separated(
        padding: padding,
        itemCount: children.length,
        itemBuilder: (_, i) => children[i],
        separatorBuilder: (_, _) => SizedBox(height: spacing.space5),
      );
    }
    return LayoutBuilder(
      builder: (context, box) => SingleChildScrollView(
        padding: padding,
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minWidth: double.infinity,
            minHeight: centred
                ? (box.maxHeight - padding.vertical).clamp(0, double.infinity)
                : 0,
          ),
          child: Column(
            mainAxisAlignment: centred
                ? MainAxisAlignment.center
                : MainAxisAlignment.start,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: spacing.space5,
            children: children,
          ),
        ),
      ),
    );
  }
}

/// Shows the app's messages above what stays at the foot, while this screen
/// is the one that is seen.
class _Messages extends StatelessWidget {
  const new({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => ShifaSnackbarHost(
    child: Consumer(
      builder: (context, ref, child) {
        ref.listen(messageProvider, (_, message) {
          if (message == null) return;
          // After the frame: the screen that spoke may be closing.
          WidgetsBinding.instance
            ..addPostFrameCallback((_) {
              if (context.mounted) _show(context, message);
            })
            ..scheduleFrame();
        });
        return child!;
      },
      child: child,
    ),
  );

  static void _show(BuildContext context, Message message) {
    // The tabs and screens under this one are still there, unseen.
    if (!TickerMode.valuesOf(context).enabled) return;
    if (!(ModalRoute.of(context)?.isCurrent ?? true)) return;
    ShifaSnackbar.show(
      context,
      message: message.text,
      tone: message.tone,
      actionLabel: message.actionLabel,
      onAction: message.onAction,
      duration: message.duration,
    );
  }
}

/// The buttons that stay at the foot of a screen.
class PageFoot extends StatelessWidget {
  /// The main one first.
  const new({required this.children, super.key});

  /// Buttons and lines.
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    // At twice the text size three buttons would leave no room for the
    // screen itself: the foot then scrolls too.
    return ConstrainedBox(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(context).height / 2,
      ),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: shifa.colors.bgApp,
          border: Border(
            top: BorderSide(
              color: shifa.colors.borderDefault,
              width: shifa.shapes.borderDefault,
            ),
          ),
        ),
        child: SingleChildScrollView(
          padding: EdgeInsetsDirectional.only(
            start: spacing.space4,
            end: spacing.space4,
            top: spacing.space3,
            bottom: spacing.space4 + MediaQuery.paddingOf(context).bottom,
          ),
          child: SizedBox(
            width: double.infinity,
            child: Stacked(gap: spacing.space2, children: children),
          ),
        ),
      ),
    );
  }
}
