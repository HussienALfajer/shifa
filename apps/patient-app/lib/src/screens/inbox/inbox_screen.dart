import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/inbox.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/data/inbox/inbox.dart';
import 'package:patient_app/src/notices/notice_ways.dart';
import 'package:patient_app/src/notices/notice_words.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «الإشعارات», under the bell: every message to the account, whichever way
/// it came (board `A11bInbox`).
class InboxScreen extends ConsumerStatefulWidget {
  /// The inbox.
  const new({super.key});

  @override
  ConsumerState<InboxScreen> createState() => _InboxScreenState();
}

class _InboxScreenState extends ConsumerState<InboxScreen> with Pressing {
  /// What came after the newest page, and where it goes on.
  final _older = <InboxLine>[];
  String? _cursor;
  bool _turned = false;

  /// Read on this screen, before the server says so.
  final _read = <String>{};
  bool _allRead = false;

  @override
  void initState() {
    super.initState();
    // It was read when the app opened, maybe hours ago.
    unawaited(
      Future.microtask(() async {
        if (mounted) await ref.read(inboxProvider.notifier).refresh();
      }),
    );
  }

  Future<void> _more(String cursor) => press(name: 'more', () async {
    final page = InboxPage.fromJson(
      await ref.read(inboxRepositoryProvider).page(cursor: cursor),
    );
    if (!mounted) return;
    setState(() {
      _older.addAll(page.lines);
      _cursor = page.cursor;
      _turned = true;
    });
  });

  Future<void> _readAll() async {
    final done = await press(
      ref.read(inboxProvider.notifier).readLine,
      name: 'read',
    );
    if (done && mounted) setState(() => _allRead = true);
  }

  void _open(InboxLine line) {
    if (_isNew(line)) {
      setState(() => _read.add(line.id));
      // Without a connection it is unread again next time: no harm.
      ref.read(inboxProvider.notifier).readLine(line.id).ignore();
    }
    if (wayOf(line) case final way?) unawaited(context.push(way));
  }

  bool _isNew(InboxLine line) =>
      !line.read && !_allRead && !_read.contains(line.id);

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final loaded = ref.watch(inboxProvider);
    return LoadedPage<InboxPage>(
      title: words.patientAppInboxTitle,
      loaded: loaded,
      onRetry: ref.read(inboxProvider.notifier).refresh,
      builder: (context, page) {
        // A page the older ones already overlap after a new message came.
        final seen = {for (final line in page.lines) line.id};
        final lines = [
          ...page.lines,
          ..._older.where((line) => !seen.contains(line.id)),
        ];
        final unread = lines.any(_isNew) || (page.unread > 0 && !_allRead);
        return AppPage(
          title: words.patientAppInboxTitle,
          actions: [
            if (unread && ref.watch(onlineProvider))
              IntrinsicWidth(
                child: ShifaButton(
                  label: words.patientAppInboxReadAll,
                  variant: ShifaButtonVariant.ghost,
                  loading: pressed == 'read',
                  onPressed: _readAll,
                ),
              ),
          ],
          children: [
            if (loaded.stale) AsOf(loaded, now: ref.read(nowProvider)()),
            if (ref.watch(thisPhoneProvider).off) const _Off(),
            if (lines.isEmpty)
              ShifaEmptyState(
                glyph: ShifaGlyphs.bell,
                title: words.patientAppInboxEmpty,
                text: words.patientAppInboxEmptyText,
              )
            else ...[
              ..._groups(lines),
              if (_turned ? _cursor : page.cursor case final cursor?)
                MainButton.second(
                  words.patientAppInboxMore,
                  () => _more(cursor),
                  busy: pressed == 'more',
                ),
              Say.small(
                words.patientAppInboxKept(
                  months: words.patientAppMonths(count: 12),
                ),
              ),
            ],
          ],
        );
      },
    );
  }

  List<Widget> _groups(List<InboxLine> lines) {
    final words = context.words;
    final start = clinicDayStart(ref.read(nowProvider)());
    final today = lines.where((line) => !line.at.isBefore(start)).toList();
    final older = lines.skip(today.length).toList();
    return [
      for (final (title, group) in [
        (words.patientAppInboxToday, today),
        (words.patientAppInboxOlder, older),
      ])
        if (group.isNotEmpty)
          Stacked(
            children: [
              Say.heading(title),
              ShifaRowList(rows: [for (final line in group) _row(line)]),
            ],
          ),
    ];
  }

  Widget _row(InboxLine line) {
    final words = context.words;
    final now = ref.read(nowProvider)();
    final person = ref.watch(
      familyProvider.select((family) => family.value?.person(line.personId)),
    );
    final said = words.notice(line, NoticePerson(person), now: now);
    return ShifaRow(
      title: said.title,
      subtitle: said.text.isEmpty ? null : said.text,
      detail: [
        words.past(line.at, now),
        if (line.onWhatsApp) words.patientAppInboxAlsoWhatsApp,
      ].join(' · '),
      leading: ShifaIconBox(
        line.event == InboxEvent.booked && line.number != null
            ? ShifaGlyphs.clock
            : _glyphOf(line.event),
      ),
      chevron: false,
      end: _isNew(line) ? const _New() : null,
      onPressed: () => _open(line),
    );
  }

  static ShifaGlyphData _glyphOf(InboxEvent event) => switch (event) {
    InboxEvent.near || InboxEvent.called => ShifaGlyphs.bellRing,
    InboxEvent.delay ||
    InboxEvent.delayCleared ||
    InboxEvent.turnBack => ShifaGlyphs.clock,
    InboxEvent.leaveNow => ShifaGlyphs.route,
    InboxEvent.cancelled || InboxEvent.declined => ShifaGlyphs.cancelled,
    InboxEvent.unanswered => ShifaGlyphs.hourglass,
    InboxEvent.installment => ShifaGlyphs.banknote,
    InboxEvent.paper => ShifaGlyphs.document,
    InboxEvent.access => ShifaGlyphs.eye,
    InboxEvent.chartPhone => ShifaGlyphs.phone,
    InboxEvent.newDevice || InboxEvent.openingAsked => ShifaGlyphs.device,
    InboxEvent.deletionAsked => ShifaGlyphs.hourglass,
    _ => ShifaGlyphs.calendar,
  };
}

/// The dot of a line that was not read.
class _New extends StatelessWidget {
  const new();

  @override
  Widget build(BuildContext context) {
    final size = context.shifa.spacing.space2;
    return Semantics(
      label: context.words.patientAppInboxUnread,
      child: SizedBox.square(
        dimension: size,
        child: DecoratedBox(
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: context.shifa.colors.brandPrimary,
          ),
        ),
      ),
    );
  }
}

/// The phone shows no notifications: what comes is seen only here.
class _Off extends StatelessWidget {
  const new();

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return Stacked(
      children: [
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.bell,
          title: words.patientAppInboxOffTitle,
          text: words.patientAppInboxOffText,
        ),
        MainButton(
          words.patientAppInboxTurnOn,
          () => unawaited(context.push(Routes.notices)),
        ),
      ],
    );
  }
}
