import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/file_lock.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/phone_screen.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Hides the app in the list of open apps while any medical page is seen
/// (criterion 5).
final medicalCoverProvider = Provider<MedicalCover>(
  (ref) => MedicalCover(ref.watch(phoneScreenProvider)),
);

/// See [medicalCoverProvider].
class MedicalCover {
  /// Tells [_screen].
  new(this._screen);

  final PhoneScreen _screen;
  final _seen = <Object>{};

  /// [page] is seen now, or [seen] no longer.
  void tell(Object page, {required bool seen}) {
    final before = _seen.isNotEmpty;
    if (seen) {
      _seen.add(page);
    } else {
      _seen.remove(page);
    }
    final now = _seen.isNotEmpty;
    if (now != before) _screen.cover(on: now).ignore();
  }
}

/// A page of the medical file: locked first when the patient wants it so
/// (criteria 5, 42), and hidden in the list of open apps while it is seen.
/// Nothing of [builder] is made, read or asked for before it is open.
class MedicalPage extends ConsumerStatefulWidget {
  /// The page [builder] makes, called [title] while it is locked.
  const new({
    required this.title,
    required this.builder,
    this.root = false,
    this.fallback = Routes.file,
    super.key,
  });

  /// The bar's title while it is locked.
  final String title;

  /// The page.
  final WidgetBuilder builder;

  /// A tab: nothing to go back to.
  final bool root;

  /// Where back leads when nothing is behind this page.
  final String fallback;

  @override
  ConsumerState<MedicalPage> createState() => _MedicalPageState();
}

class _MedicalPageState extends ConsumerState<MedicalPage> {
  late final MedicalCover _cover = ref.read(medicalCoverProvider);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Off for a tab that is not open and for a screen under another one.
    _cover.tell(this, seen: TickerMode.valuesOf(context).enabled);
  }

  @override
  void dispose() {
    _cover.tell(this, seen: false);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final wanted = ref.watch(fileLockSettingProvider);
    final locked = ref.watch(fileLockProvider);
    // The store has not said yet whether a lock is wanted.
    if (wanted == null) {
      return AppPage(
        title: widget.title,
        root: widget.root,
        fallback: widget.fallback,
        children: const [Shapes()],
      );
    }
    if (wanted && locked) {
      return _Locked(
        title: widget.title,
        root: widget.root,
        fallback: widget.fallback,
      );
    }
    return Builder(builder: widget.builder);
  }
}

class _Locked extends ConsumerStatefulWidget {
  const new({required this.title, required this.root, required this.fallback});

  final String title;
  final bool root;
  final String fallback;

  @override
  ConsumerState<_Locked> createState() => _LockedState();
}

class _LockedState extends ConsumerState<_Locked> {
  bool _asking = false;
  bool _failed = false;

  Future<void> _unlock() async {
    final lock = ref.read(phoneLockProvider);
    final reason = context.words.patientFileUnlockReason;
    setState(() {
      _asking = true;
      _failed = false;
    });
    // Whoever takes the phone's lock off knew its code: there is nothing left
    // to ask, and the file must not be shut for good.
    final open = !await lock.available() || await lock.unlock(reason);
    if (!mounted) return;
    if (open) return ref.read(fileLockProvider.notifier).unlock();
    setState(() {
      _asking = false;
      _failed = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: widget.title,
      root: widget.root,
      fallback: widget.fallback,
      centred: true,
      foot: [
        MainButton(
          words.patientFileUnlock,
          () => unawaited(_unlock()),
          busy: _asking,
        ),
      ],
      children: [
        OneThing(
          glyph: ShifaGlyphs.fingerprint,
          title: words.patientFileLockedTitle,
          lines: [if (!_failed) words.patientFileLockedText],
        ),
        // In place of the line about the lock: both do not fit a small phone.
        if (_failed)
          Semantics(
            liveRegion: true,
            child: Say(words.patientFileUnlockFailed),
          ),
      ],
    );
  }
}
