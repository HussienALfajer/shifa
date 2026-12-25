import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/phone_screen.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Brings everything in it nearer with two fingers; one finger moves it.
class NearView extends StatelessWidget {
  /// Around [child], as wide as the screen.
  const new({required this.child, super.key});

  /// What is looked at.
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final spacing = context.shifa.spacing;
    return LayoutBuilder(
      builder: (context, box) => InteractiveViewer(
        constrained: false,
        minScale: 1,
        maxScale: 5,
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minWidth: box.maxWidth,
            maxWidth: box.maxWidth,
            minHeight: box.maxHeight,
          ),
          child: Padding(
            padding: EdgeInsetsDirectional.symmetric(
              horizontal: spacing.space4,
              vertical: spacing.space5,
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

/// The pages of a PDF, drawn by the phone itself, each on white paper.
class PdfPages extends ConsumerStatefulWidget {
  /// The pages of [pdf]; [onUnreadable] when the phone cannot draw it.
  const new({required this.pdf, required this.onUnreadable, super.key});

  /// Its bytes, checked before.
  final Uint8List pdf;

  /// It is no PDF this phone can draw.
  final VoidCallback onUnreadable;

  @override
  ConsumerState<PdfPages> createState() => _PdfPagesState();
}

class _PdfPagesState extends ConsumerState<PdfPages> {
  /// The drawn ones, from the first; [_count] of them in all.
  final _pictures = <ui.Image>[];
  int? _count;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    final across = MediaQuery.sizeOf(context).width;
    unawaited(_draw((across * MediaQuery.devicePixelRatioOf(context)).round()));
  }

  Future<void> _draw(int screen) async {
    final tools = ref.read(paperToolsProvider);
    try {
      for (var i = 0; i < (_count ?? 1); i++) {
        // Sharper than the screen, to be brought nearer; a long document
        // stays at the screen's width, for the phone's memory.
        final long = (_count ?? 1) > 3;
        final page = await tools.page(
          widget.pdf,
          index: i,
          width: long ? screen : math.max(screen, 1600),
        );
        if (!mounted) return page.picture.dispose();
        setState(() {
          _count = page.pages;
          _pictures.add(page.picture);
        });
      }
    } on Object {
      if (mounted) widget.onUnreadable();
    }
  }

  @override
  void dispose() {
    for (final picture in _pictures) {
      picture.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final count = _count;
    if (count == null) return const ShifaSkeletonCard(avatar: false, lines: 6);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: context.shifa.spacing.space4,
      children: [
        for (var i = 0; i < count; i++)
          if (i < _pictures.length)
            Semantics(
              image: true,
              label: words.patientFilePageLabel(
                page: '${i + 1}',
                pages: '$count',
              ),
              child: AspectRatio(
                aspectRatio: _pictures[i].width / _pictures[i].height,
                child: _Sheet(
                  child: RawImage(image: _pictures[i], fit: BoxFit.contain),
                ),
              ),
            )
          else
            const ShifaSkeletonCard(avatar: false, lines: 6),
      ],
    );
  }
}

/// A picture the clinic added.
class AddedPicture extends StatelessWidget {
  /// The picture in [bytes], called [label]; [onUnreadable] when it is none.
  const new({
    required this.bytes,
    required this.label,
    required this.onUnreadable,
    super.key,
  });

  /// Its bytes, checked before.
  final Uint8List bytes;

  /// What a screen reader calls it.
  final String label;

  /// It cannot be shown.
  final VoidCallback onUnreadable;

  /// Pixels across, at most: enough to bring near, and no more than a phone
  /// with little memory holds.
  static const _widest = 2400;

  @override
  Widget build(BuildContext context) => _Sheet(
    child: Image.memory(
      bytes,
      cacheWidth: _widest,
      fit: BoxFit.contain,
      semanticLabel: label,
      errorBuilder: (_, _, _) {
        WidgetsBinding.instance.addPostFrameCallback((_) => onUnreadable());
        return const SizedBox.shrink();
      },
    ),
  );
}

/// The edge of a paper, seen on a light ground and on a dark one.
class _Sheet extends StatelessWidget {
  const new({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return DecoratedBox(
      position: DecorationPosition.foreground,
      decoration: BoxDecoration(
        border: Border.all(
          color: shifa.colors.borderDefault,
          width: shifa.shapes.borderDefault,
        ),
      ),
      child: child,
    );
  }
}
