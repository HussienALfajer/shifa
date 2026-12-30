import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/papers/mouth.dart';
import 'package:patient_app/src/data/papers/plan.dart';

/// What a paper is.
enum PaperKind {
  /// «وصفة طبية».
  prescription,

  /// «إجازة مرضية».
  leave,

  /// «تقرير طبي».
  report,

  /// «إحالة إلى طبيب».
  referral,

  /// «ملخص الزيارة»: words, not a file.
  summary,

  /// A picture or a document the clinic added.
  attachment,

  /// «مخطط أسناني»: a mouth, not a file.
  teeth,

  /// «خطة العلاج»: read and answered here, not a file.
  plan,

  /// «موافقة على علاج»: signed at the clinic, a file.
  consent,

  /// Of a newer app: this one can only say so.
  unknown,
}

/// What a plan's row says beside its name.
enum PlanMark {
  /// «تنتظر ردك».
  waits,

  /// «انتهى العرض».
  expired,
}

/// A paper of «ملفي» as the list shows it.
@immutable
class Paper {
  /// The paper [id].
  const new({
    required this.id,
    required this.kind,
    required this.personId,
    required this.linkId,
    required this.clinicName,
    required this.day,
    this.title,
    this.doctorName,
    this.fresh = false,
    this.cancelled = false,
    this.replacedBy,
    this.editedAt,
    this.mark,
  });

  /// From the server's model.
  factory of(api.Paper paper) => Paper(
    id: paper.id,
    kind: _kindOf(paper.kind),
    title: paper.title,
    personId: paper.personId,
    linkId: paper.linkId,
    clinicName: paper.clinicName,
    doctorName: paper.doctorName,
    day: _dayOf(paper.date),
    fresh: paper.isNew,
    cancelled: paper.state == api.MyPaperState.cancelled,
    replacedBy: paper.replacedBy,
    editedAt: paper.editedAt,
    mark: _markOf(paper.mark),
  );

  /// From a row of the list as the server sent it. A kind that came after
  /// this version is a paper too: it never costs the patient the others.
  factory ofJson(Map<String, Object?> json) {
    if (_isListed(json)) return Paper.of(api.Paper.fromJson(json));
    final kind = isKnown(json) ? PaperKind.consent : PaperKind.unknown;
    return Paper.of(api.Paper.fromJson(asAttachment(json)))._as(kind);
  }

  /// [json] read as an attachment, whose fields every kind has; its mark and
  /// name are left to the version that knows them.
  static Map<String, Object?> asAttachment(Map<String, Object?> json) => {
    ...json,
    'kind': api.MyPaperKind.attachment.json,
    'title': null,
    'mark': null,
  };

  static bool _isListed(Map<String, Object?> json) =>
      api.MyPaperKind.values.any((kind) => kind.json == json['kind']);

  /// Whether this version knows the kind of a paper the server sent. The
  /// server names consents from B-02-09 on: the generated client does not.
  static bool isKnown(Map<String, Object?> json) =>
      _isListed(json) || json['kind'] == PaperKind.consent.name;

  /// The same paper of [kind].
  Paper _as(PaperKind kind) => Paper(
    id: id,
    kind: kind,
    personId: personId,
    linkId: linkId,
    clinicName: clinicName,
    doctorName: doctorName,
    day: day,
    fresh: fresh,
    cancelled: cancelled,
    replacedBy: replacedBy,
    editedAt: editedAt,
  );

  /// Its id.
  final String id;

  /// What it is.
  final PaperKind kind;

  /// An attachment's own name.
  final String? title;

  /// Whose it is.
  final String personId;

  /// The link to that person's chart: what the phone keeps of the paper goes
  /// with it.
  final String linkId;

  /// Where it was issued.
  final String clinicName;

  /// Who issued it; null of an attachment that no doctor added.
  final String? doctorName;

  /// The clinic's day it was issued; only its date is meant.
  final DateTime day;

  /// Not opened yet in the version it has now.
  final bool fresh;

  /// Void: it stays, marked.
  final bool cancelled;

  /// The paper that took a void one's place.
  final String? replacedBy;

  /// When a summary was last changed after it was sent, or a mouth or a plan
  /// sent again.
  final DateTime? editedAt;

  /// Of a plan.
  final PlanMark? mark;

  /// Whether this is what was sent after [kept], which the patient had. Null
  /// is the first one, and also the first after one was taken back.
  bool isAfter(Paper kept) => switch ((editedAt, kept.editedAt)) {
    (null, _) => false,
    (_, null) => true,
    (final now?, final before?) => now.isAfter(before),
  };
}

/// The file of a paper.
@immutable
class PaperFile {
  /// A file whose bytes have the hash [sha256].
  const new({
    required this.mediaType,
    required this.sha256,
    required this.canShare,
  });

  /// `application/pdf`, `image/jpeg`.
  final String mediaType;

  /// Of the exact bytes; null while the clinic's server still makes them.
  final String? sha256;

  /// Not of a void paper.
  final bool canShare;

  /// Whether it is a picture, not a document.
  bool get isPicture => mediaType.startsWith('image/');
}

/// A line of a prescription, as the pharmacist reads it.
@immutable
class MedicineLine {
  /// The medicine [name].
  const new({
    required this.name,
    required this.directions,
    this.strength,
    this.form,
    this.quantity,
  });

  /// «Paracetamol».
  final String name;

  /// «500 mg».
  final String? strength;

  /// «حبوب».
  final String? form;

  /// «حبة كل 8 ساعات».
  final String directions;

  /// How many.
  final int? quantity;
}

/// A part of a visit's summary.
enum SummaryPart {
  /// «ما وجده الطبيب».
  found,

  /// «ما عليك فعله».
  todo,

  /// «المراجعة».
  followUp,
}

/// What a doctor wrote for the patient after a visit.
@immutable
class VisitSummary {
  /// Its three parts, and what [changed] since it was first sent.
  const new({
    required this.found,
    required this.todo,
    required this.followUp,
    this.changed = const [],
  });

  /// What the doctor found.
  final String found;

  /// What the patient should do.
  final String todo;

  /// When to come again.
  final String followUp;

  /// The parts that were changed, with what they said before.
  final List<({SummaryPart part, String before})> changed;
}

/// One paper, opened.
@immutable
class OpenedPaper {
  /// Everything about [paper].
  const new({
    required this.paper,
    this.number,
    this.clinicPhone,
    this.file,
    this.lines = const [],
    this.summary,
    this.mouth,
    this.plan,
  });

  /// From what the server sent, or the phone kept of it.
  factory ofJson(Map<String, Object?> json) {
    if (Paper._isListed(json)) {
      return OpenedPaper._of(api.PaperDetail.fromJson(json), null);
    }
    return OpenedPaper._of(
      api.PaperDetail.fromJson(Paper.asAttachment(json)),
      Paper.isKnown(json) ? PaperKind.consent : PaperKind.unknown,
    );
  }

  /// [kind] in place of the one the server's model has.
  factory _of(api.PaperDetail detail, PaperKind? kind) => OpenedPaper(
    paper: Paper(
      id: detail.id,
      kind: kind ?? _kindOf(detail.kind),
      title: detail.title,
      personId: detail.personId,
      linkId: detail.linkId,
      clinicName: detail.clinicName,
      doctorName: detail.doctorName,
      day: _dayOf(detail.date),
      fresh: detail.isNew,
      cancelled: detail.state == api.MyPaperState.cancelled,
      replacedBy: detail.replacedBy,
      editedAt: detail.editedAt,
      mark: _markOf(detail.mark),
    ),
    number: detail.number,
    clinicPhone: detail.clinicPhone,
    file: switch (detail.file) {
      null => null,
      final file => PaperFile(
        mediaType: file.mime.toJson(),
        sha256: file.sha256,
        canShare: file.canShare,
      ),
    },
    lines: [
      for (final line in detail.lines)
        MedicineLine(
          name: line.name,
          strength: line.strength,
          form: line.form,
          directions: line.directions,
          quantity: line.quantity,
        ),
    ],
    summary: switch (detail.summary) {
      null => null,
      final words => VisitSummary(
        found: words.found,
        todo: words.todo,
        followUp: words.followUp,
        changed: [
          for (final change in words.changed)
            (
              part: switch (change.field) {
                api.SummaryField.found => SummaryPart.found,
                api.SummaryField.todo => SummaryPart.todo,
                api.SummaryField.followUp => SummaryPart.followUp,
              },
              before: change.before,
            ),
        ],
      ),
    },
    mouth: switch (detail.mouth) {
      null => null,
      final copy => MouthCopy.of(copy),
    },
    plan: switch (detail.plan) {
      null => null,
      final copy => TreatmentPlan.of(copy),
    },
  );

  /// The paper.
  final Paper paper;

  /// «2026-000123».
  final String? number;

  /// Where the clinic answers.
  final String? clinicPhone;

  /// Null of a summary, a mouth and a plan.
  final PaperFile? file;

  /// Of a prescription.
  final List<MedicineLine> lines;

  /// Of a summary.
  final VisitSummary? summary;

  /// Of the kind [PaperKind.teeth].
  final MouthCopy? mouth;

  /// Of the kind [PaperKind.plan].
  final TreatmentPlan? plan;
}

/// Everything clinics released to the account.
@immutable
class PaperList {
  /// The [items], newest first.
  const new({
    required this.items,
    this.closed = const {},
    this.failed = const [],
    this.kept = const {},
  });

  /// The papers, newest first, over every clinic.
  final List<Paper> items;

  /// People with a chart whose file is not open.
  final Set<String> closed;

  /// Clinics that did not answer: of theirs, only what the phone kept.
  final List<String> failed;

  /// The papers that open without a connection.
  final Set<String> kept;
}

PaperKind _kindOf(api.MyPaperKind kind) => switch (kind) {
  api.MyPaperKind.prescription => PaperKind.prescription,
  api.MyPaperKind.sickLeave => PaperKind.leave,
  api.MyPaperKind.report => PaperKind.report,
  api.MyPaperKind.referral => PaperKind.referral,
  api.MyPaperKind.summary => PaperKind.summary,
  api.MyPaperKind.attachment => PaperKind.attachment,
  api.MyPaperKind.teeth => PaperKind.teeth,
  api.MyPaperKind.plan => PaperKind.plan,
};

PlanMark? _markOf(api.PaperMark? mark) => switch (mark) {
  api.PaperMark.waitsForAnswer => PlanMark.waits,
  api.PaperMark.expired => PlanMark.expired,
  // The row says that it is new by [Paper.fresh], as of every paper.
  api.PaperMark.valueNew || null => null,
};

DateTime _dayOf(String date) => DateTime.parse('${date}T00:00:00Z');
