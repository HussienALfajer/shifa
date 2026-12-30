import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/papers.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/papers/paper.dart';
import 'package:patient_app/src/screens/file/file_people.dart';
import 'package:patient_app/src/screens/file/file_words.dart';
import 'package:patient_app/src/screens/file/medical_page.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «ملفي»: every clinic's papers in one list (board `A11bFile`).
class FileTab extends StatelessWidget {
  /// The fourth tab.
  const new({super.key});

  @override
  Widget build(BuildContext context) => MedicalPage(
    title: context.words.patientFileTitle,
    root: true,
    builder: (_) => const _Papers(),
  );
}

class _Papers extends ConsumerStatefulWidget {
  const new();

  @override
  ConsumerState<_Papers> createState() => _PapersState();
}

class _PapersState extends ConsumerState<_Papers> {
  /// Whose papers: `null` until somebody was chosen, then the holder's.
  String? _personId;
  bool _everyone = false;
  PaperKind? _kind;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return LoadedPage<Family>(
      title: words.patientFileTitle,
      root: true,
      loaded: ref.watch(familyProvider),
      onRetry: ref.read(familyProvider.notifier).refresh,
      builder: _page,
    );
  }

  Widget _page(BuildContext context, Family family) {
    final words = context.words;
    final loaded = ref.watch(papersProvider);
    final everyone = _everyone && family.people.length > 1;
    final person = everyone
        ? null
        : family.person(_personId) ??
              family.holder ??
              family.people.firstOrNull;
    return AppPage(
      title: words.patientFileTitle,
      root: true,
      lazy: true,
      band: words.savedBand(loaded.savedAt, ref.watch(nowProvider)()),
      actions: [
        if (person != null && person.hasOpenFile) _WhoOpened(person: person),
      ],
      children: [
        PeopleBar(
          family: family,
          selected: person,
          onPerson: (one) => _show(one.id),
          onAll: () => _show(null),
        ),
        ..._content(family, person, loaded),
      ],
    );
  }

  /// The person [id]'s papers; everybody's when null.
  void _show(String? id) => setState(() {
    _everyone = id == null;
    _personId = id;
    _kind = null;
  });

  List<Widget> _content(
    Family family,
    FamilyPerson? person,
    Loaded<PaperList> loaded,
  ) {
    if (person != null && !person.hasOpenFile) {
      return [ClosedFile(person: person)];
    }
    final value = loaded.value;
    if (value == null) {
      return [
        if (loaded.failed)
          FailedNotice(
            error: loaded.error!,
            onRetry: ref.read(papersProvider.notifier).refresh,
          )
        else
          const Shapes(count: 2),
      ];
    }
    final words = context.words;
    final online = ref.watch(onlineProvider);
    final theirs = [
      for (final paper in value.items)
        if (person == null
            ? family.person(paper.personId) != null
            : paper.personId == person.id)
          paper,
    ];
    // Few have a paper of these: their filters come with the first one.
    final kinds = [
      for (final kind in _kinds)
        if (!_rare.contains(kind) || theirs.any((paper) => paper.kind == kind))
          kind,
    ];
    final chosen = kinds.contains(_kind) ? _kind : null;
    final waiting = [
      if (person != null)
        for (final link in person.links)
          if (link.file == FileAccess.needsConsent) link.clinicName,
    ];
    return [
      if (value.failed.isNotEmpty)
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          title: words.patientAppMissingClinics(
            clinics: value.failed.join('، '),
          ),
          text: words.patientFileUnavailableText,
        ),
      if (theirs.isEmpty)
        ShifaEmptyState(
          glyph: ShifaGlyphs.document,
          title: words.patientFileEmptyTitle,
          text: words.patientFileEmptyText,
        )
      else ...[
        ShifaChoiceBar(
          label: words.patientFileKindsLabel,
          choices: [
            ShifaChoice(words.patientFileAll),
            for (final kind in kinds) ShifaChoice(words.paperKinds(kind)),
          ],
          selected: chosen == null ? 0 : kinds.indexOf(chosen) + 1,
          onSelected: (i) =>
              setState(() => _kind = i == 0 ? null : kinds[i - 1]),
        ),
        ..._days(
          [
            for (final paper in theirs)
              if (chosen == null || paper.kind == chosen) paper,
          ],
          online: online,
          kept: value.kept,
          family: family,
          isNamed: person == null,
        ),
        Say.small(
          online ? words.patientFileListNote : words.patientFileOfflineNote,
        ),
      ],
      if (waiting.isNotEmpty)
        Say.quiet(words.patientFilePartClosed(clinics: waiting.join('، '))),
    ];
  }

  /// The filters, as they are drawn.
  static const List<PaperKind> _kinds = [
    PaperKind.prescription,
    PaperKind.report,
    PaperKind.leave,
    PaperKind.referral,
    PaperKind.summary,
    PaperKind.teeth,
    PaperKind.plan,
    PaperKind.consent,
    PaperKind.attachment,
  ];

  static const Set<PaperKind> _rare = {PaperKind.plan, PaperKind.consent};

  List<Widget> _days(
    List<Paper> papers, {
    required bool online,
    required Set<String> kept,
    required Family family,
    required bool isNamed,
  }) {
    final words = context.words;
    if (papers.isEmpty) {
      return [
        ShifaEmptyState(
          glyph: ShifaGlyphs.document,
          title: words.patientFileEmptyKindTitle,
          text: words.patientFileEmptyKindText,
        ),
      ];
    }
    final days = <DateTime, List<Paper>>{};
    for (final paper in papers) {
      (days[paper.day] ??= []).add(paper);
    }
    return [
      for (final MapEntry(key: day, value: ofDay) in days.entries)
        Stacked(
          children: [
            Say.heading(words.weekdayDate(day)),
            ShifaRowList(
              rows: [
                for (final paper in ofDay)
                  _PaperRow(
                    paper: paper,
                    // A void one says that it is void, before anything else.
                    needsConnection:
                        !online && !paper.cancelled && !kept.contains(paper.id),
                    person: family.person(paper.personId),
                    isNamed: isNamed,
                  ),
              ],
            ),
          ],
        ),
    ];
  }
}

class _PaperRow extends StatelessWidget {
  const new({
    required this.paper,
    required this.needsConnection,
    required this.person,
    required this.isNamed,
  });

  final Paper paper;
  final bool needsConnection;

  /// Whose it is.
  final FamilyPerson? person;

  /// Where everybody's papers are listed, with the person's first name.
  final bool isNamed;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final place = [
      paper.clinicName,
      if (isNamed) ?person?.name.given,
    ].join(' · ');
    void open() => unawaited(context.push(Routes.paper(paper.id)));
    if (needsConnection) {
      return ShifaRow(
        title: words.paperTitle(paper, of: person),
        subtitle: paper.doctorName,
        detail: place,
        leading: ShifaIconBox(paperGlyph(paper.kind)),
        end: Text(words.patientFileNeedsConnection),
        chevron: false,
        onPressed: open,
      );
    }
    return ShifaPaperRow(
      title: words.paperTitle(paper, of: person),
      doctor: paper.doctorName ?? '',
      clinic: place,
      glyph: paperGlyph(paper.kind),
      state: switch (paper) {
        Paper(cancelled: true) => ShifaPaperState.cancelled,
        // What is asked comes before that it is new.
        Paper(mark: PlanMark.waits) => ShifaPaperState.waiting,
        Paper(mark: PlanMark.expired) => ShifaPaperState.over,
        Paper(fresh: true) => ShifaPaperState.fresh,
        _ => ShifaPaperState.read,
      },
      askLabel: switch (paper.mark) {
        PlanMark.waits => words.patientPlanMarkWaits,
        PlanMark.expired => words.patientPlanMarkExpired,
        null => '',
      },
      onPressed: open,
    );
  }
}

/// The way to «من فتح ملفي».
class _WhoOpened extends StatelessWidget {
  const new({required this.person});

  final FamilyPerson person;

  @override
  Widget build(BuildContext context) {
    final label = context.words.patientFileWhoOpened;
    void open() => unawaited(context.push(Routes.openings(person.id)));
    // Beside words of twice the size there is no room for the title.
    if (MediaQuery.textScalerOf(context).scale(1) >= 1.5) {
      return ShifaIconButton(
        glyph: ShifaGlyphs.eye,
        label: label,
        onPressed: open,
      );
    }
    return ShifaButton(
      label: label,
      variant: ShifaButtonVariant.ghost,
      onPressed: open,
    );
  }
}
