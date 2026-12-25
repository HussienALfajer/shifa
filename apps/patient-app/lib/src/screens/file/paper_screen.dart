import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/opened_paper.dart';
import 'package:patient_app/src/app/papers.dart';
import 'package:patient_app/src/app/phone.dart';
import 'package:patient_app/src/app/phone_screen.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/search.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/papers/paper.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/file/file_words.dart';
import 'package:patient_app/src/screens/file/medical_page.dart';
import 'package:patient_app/src/screens/file/paper_pages.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// One paper: the document its clinic issued, the words of a summary, or a
/// picture (board `A11bFile`).
class PaperScreen extends StatelessWidget {
  /// The paper [id].
  const new({required this.id, super.key});

  /// Its id.
  final String id;

  @override
  Widget build(BuildContext context) => MedicalPage(
    title: context.words.patientFileTitle,
    builder: (_) => _Paper(id: id, key: ValueKey(id)),
  );
}

class _Paper extends ConsumerStatefulWidget {
  const new({required this.id, super.key});

  final String id;

  @override
  ConsumerState<_Paper> createState() => _PaperState();
}

class _PaperState extends ConsumerState<_Paper> with Pressing {
  /// The phone could not draw what arrived whole.
  bool _unreadable = false;

  /// What the list said of it, also once it has left the list: whom to ask.
  Paper? _listed;

  void _cannotDraw() => setState(() => _unreadable = true);

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final view = ref.watch(openedPaperProvider(widget.id));
    // The list already knows what it is, before its words are here.
    final listed = ref.watch(
      papersProvider.select(
        (loaded) => loaded.value?.items
            .where((paper) => paper.id == widget.id)
            .firstOrNull,
      ),
    );
    _listed = listed ?? _listed;
    final opened = view.paper;
    final paper = opened?.paper ?? _listed;
    final title = paper == null
        ? words.patientFileTitle
        : words.paperTitle(paper);
    final trouble = _unreadable ? PaperTrouble.broken : view.trouble;
    if (trouble != null) {
      return AppPage(
        title: title,
        fallback: Routes.file,
        children: [
          _Trouble(
            trouble,
            error: view.error,
            phone: opened?.clinicPhone ?? _clinicPhone(paper),
            onRetry: _again,
          ),
        ],
      );
    }
    if (opened == null || (opened.file != null && view.bytes == null)) {
      return AppPage(
        title: title,
        fallback: Routes.file,
        children: [if (view.loading) const _Fetching()],
      );
    }
    final share = [
      if (!opened.paper.cancelled &&
          (opened.summary != null || (opened.file?.canShare ?? false)))
        ShifaIconButton(
          glyph: ShifaGlyphs.share,
          label: words.patientFileShare,
          onPressed: busy ? null : () => unawaited(_share(view)),
        ),
    ];
    final summary = opened.summary;
    if (summary != null) {
      return AppPage(
        title: title,
        fallback: Routes.file,
        actions: share,
        foot: [
          MainButton.second(
            words.patientFileBookFollowUp,
            () => _bookFollowUp(opened.paper),
            glyph: ShifaGlyphs.calendarAdd,
          ),
        ],
        children: [
          _Line(opened.paper),
          if (opened.paper.editedAt != null) _Edited(opened.paper, summary),
          _SummaryWords(summary),
        ],
      );
    }
    return AppPage(
      title: title,
      fallback: Routes.file,
      actions: share,
      foot: _foot(opened),
      body: NearView(child: _document(opened, view)),
    );
  }

  /// The paper knows its doctor by name only: the search opens on them, for
  /// the person the paper is of.
  void _bookFollowUp(Paper paper) {
    ref.read(bookForProvider.notifier).person(paper.personId);
    ref
        .read(searchProvider.notifier)
        .look(SearchFor(text: paper.doctorName ?? paper.clinicName))
        .ignore();
    context.go(Routes.search);
  }

  /// By the link the paper came through.
  String? _clinicPhone(Paper? paper) => paper == null
      ? null
      : ref
            .read(familyProvider)
            .value
            ?.person(paper.personId)
            ?.links
            .where((link) => link.id == paper.linkId)
            .firstOrNull
            ?.clinicPhone;

  Widget _document(OpenedPaper opened, PaperView view) {
    final words = context.words;
    return Stacked(
      gap: context.shifa.spacing.space4,
      children: [
        _Line(opened.paper),
        if (opened.paper.cancelled)
          ShifaNotice(
            tone: ShifaStatusTone.danger,
            glyph: ShifaGlyphs.cancelled,
            title: words.patientFileCancelledTitle,
            text: opened.paper.replacedBy == null
                ? words.patientFileCancelledText
                : words.patientFileCancelledReplacedText,
          ),
        if (opened.file!.isPicture)
          AddedPicture(
            bytes: view.bytes!,
            label: words.patientFilePictureLabel,
            onUnreadable: _cannotDraw,
          )
        else
          PdfPages(
            // A new version is drawn anew.
            key: ValueKey(opened.file!.sha256),
            pdf: view.bytes!,
            onUnreadable: _cannotDraw,
          ),
        Say.small(words.patientFileZoomHint, centred: true),
      ],
    );
  }

  List<Widget> _foot(OpenedPaper opened) {
    final words = context.words;
    final paper = opened.paper;
    return [
      if (paper.replacedBy case final newer?)
        MainButton(
          words.patientFileOpenReplacement(kind: paper.kind.name),
          () => context.pushReplacement(Routes.paper(newer)),
        )
      else if (!paper.cancelled && opened.lines.isNotEmpty)
        MainButton(
          words.patientFileShowPharmacy,
          () => unawaited(context.push(Routes.pharmacy(paper.id))),
        ),
    ];
  }

  Future<void> _again() async {
    setState(() => _unreadable = false);
    await ref.read(openedPaperProvider(widget.id).notifier).retry();
  }

  /// Out of the app, once the patient has read what that means.
  Future<void> _share(PaperView view) async {
    final words = context.words;
    final opened = view.paper!;
    final tools = ref.read(paperToolsProvider);
    final yes = await confirmSheet(
      context,
      title: words.patientFileShareTitle(kind: opened.paper.kind.name),
      body: [Say(words.patientFileShareText)],
      confirm: words.patientFileShareGo,
      danger: false,
    );
    if (!yes || !mounted) return;
    await press(() async {
      if (opened.summary case final summary?) {
        await ref
            .read(phoneProvider)
            .share(_summaryText(opened.paper, summary));
      } else {
        final type = opened.file!.mediaType;
        await tools.share(
          view.bytes!,
          // Other apps show it: a number and no name.
          name:
              'shifa${opened.number == null ? '' : '-${opened.number}'}'
              '.${type.split('/').last}',
          mediaType: type,
        );
      }
    }, name: 'share');
  }

  String _summaryText(Paper paper, VisitSummary summary) {
    final words = context.words;
    return [
      '${words.paperTitle(paper)} · ${dateText(paper.day)}',
      [paper.doctorName, paper.clinicName].nonNulls.join(' · '),
      for (final (title, text) in _parts(words, summary)) '$title\n$text',
    ].join('\n\n');
  }
}

/// «ريم · د. سامر حداد · 16/12/2026».
class _Line extends ConsumerWidget {
  const new(this.paper);

  final Paper paper;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final person = ref.watch(familyProvider).value?.person(paper.personId);
    return Say.quiet(
      [
        ?person?.name.given,
        ?paper.doctorName,
        paper.clinicName,
        ltr(dateText(paper.day)),
      ].join(' · '),
    );
  }
}

List<(String, String)> _parts(AppWords words, VisitSummary summary) => [
  if (summary.found.isNotEmpty) (words.patientFileSummaryFound, summary.found),
  if (summary.todo.isNotEmpty) (words.patientFileSummaryTodo, summary.todo),
  if (summary.followUp.isNotEmpty)
    (words.patientFileSummaryFollowUp, summary.followUp),
];

class _SummaryWords extends StatelessWidget {
  const new(this.summary);

  final VisitSummary summary;

  @override
  Widget build(BuildContext context) => ShifaCard(
    child: Stacked(
      gap: context.shifa.spacing.space5,
      children: [
        for (final (title, text) in _parts(context.words, summary))
          Stacked(
            gap: context.shifa.spacing.space1,
            children: [Say.strong(title), Say(text)],
          ),
      ],
    ),
  );
}

/// «عُدّل يوم …», and what it said before.
class _Edited extends StatelessWidget {
  const new(this.paper, this.summary);

  final Paper paper;
  final VisitSummary summary;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return ShifaNotice(
      tone: ShifaStatusTone.info,
      title: words.patientFileEditedTitle(
        date: ltr(dateText(clinicTime(paper.editedAt!))),
      ),
      text: [
        for (final change in summary.changed)
          if (change.before.isEmpty)
            words.patientFileEditedChanged(field: change.part.name)
          else
            words.patientFileEditedBefore(
              field: change.part.name,
              before: change.before,
            ),
      ].join('\n'),
    );
  }
}

class _Fetching extends StatelessWidget {
  const new();

  @override
  Widget build(BuildContext context) {
    final spacing = context.shifa.spacing;
    return Semantics(
      liveRegion: true,
      child: ShifaCard(
        child: SizedBox(
          width: double.infinity,
          child: Column(
            spacing: spacing.space3,
            children: [
              ShifaSpinner(size: spacing.space6),
              Say(context.words.patientFileFetching, centred: true),
            ],
          ),
        ),
      ),
    );
  }
}

/// Why a paper is not shown, and what can be done about it.
class _Trouble extends ConsumerWidget {
  const new(
    this.trouble, {
    required this.error,
    required this.phone,
    required this.onRetry,
  });

  final PaperTrouble trouble;
  final AppError? error;

  /// The clinic's, when it is known.
  final String? phone;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final again = MainButton(
      words.patientFileDownloadAgain,
      () => unawaited(onRetry()),
    );
    switch (trouble) {
      case PaperTrouble.withdrawn || PaperTrouble.gone:
        final phone = this.phone;
        return ShifaEmptyState(
          glyph: ShifaGlyphs.eyeOff,
          title: words.patientFileGoneTitle,
          text: trouble == PaperTrouble.withdrawn
              ? words.patientFileWithdrawnText
              : words.patientFileGoneText,
          action: phone == null
              ? null
              : MainButton.second(
                  words.patientFileCallClinic,
                  () => unawaited(_call(ref.read(phoneProvider), phone)),
                  glyph: ShifaGlyphs.phone,
                ),
        );
      case PaperTrouble.offline:
        return ShifaEmptyState(
          glyph: ShifaGlyphs.offline,
          title: words.patientFileOfflinePaperTitle,
          text: words.patientFileOfflinePaperText,
          action: again,
        );
      case PaperTrouble.broken || PaperTrouble.slow:
        return ShifaEmptyState(
          glyph: ShifaGlyphs.warning,
          title: words.patientFileBrokenTitle,
          text: trouble == PaperTrouble.broken
              ? words.patientFileBrokenText
              : words.patientFileSlowText,
          action: again,
        );
      case PaperTrouble.failed:
        return FailedNotice(
          error: error ?? const ServerError(),
          onRetry: onRetry,
        );
    }
  }

  static Future<void> _call(Phone phone, String number) =>
      phone.open(Uri(scheme: 'tel', path: number));
}
