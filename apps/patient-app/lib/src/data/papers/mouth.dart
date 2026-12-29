import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Whom the words of a mouth speak to.
enum MouthReader {
  /// The patient.
  self,

  /// The parent of a boy.
  son,

  /// The parent of a girl.
  daughter,
}

/// A line about a tooth or the whole mouth, with its mark of the legend.
typedef MouthLine = ({ShifaToothKind kind, String text});

/// A tooth as the patient reads it.
@immutable
class PatientTooth {
  /// The tooth [number].
  const new({
    required this.number,
    required this.place,
    required this.words,
    this.beside = false,
    this.drawn = const ShifaToothMarks(),
    this.found = const [],
    this.has = const [],
    this.plan = const [],
    this.planKind = ShifaToothKind.plan,
  });

  /// Its FDI number, as on the paper: 11 to 48, a child's 51 to 85.
  final int number;

  /// An extra tooth beside [number]: it has words and no drawing.
  final bool beside;

  /// «ضرس تحت، يمينك».
  final String place;

  /// All of it in sentences; empty where nothing is recorded.
  final String words;

  /// What the drawing lays on it.
  final ShifaToothMarks drawn;

  /// What needs care.
  final List<MouthLine> found;

  /// What was there before.
  final List<MouthLine> has;

  /// What is planned, named shortly.
  final List<String> plan;

  /// Whether that is a treatment or an extraction.
  final ShifaToothKind planKind;

  /// Whether it is to be cared for.
  bool get needsCare => found.isNotEmpty || plan.isNotEmpty;

  /// Whether anything is recorded on it.
  bool get isTold => needsCare || has.isNotEmpty;

  /// The marks of the legend it has.
  Set<ShifaToothKind> get kinds => {
    for (final line in found) line.kind,
    for (final line in has) line.kind,
    if (plan.isNotEmpty) planKind,
  };
}

/// «مخطط أسناني»: the copy of one day that a dentist sent (spec B-01b,
/// criteria 12 and 13). Its sentences were written when it was sent.
@immutable
class MouthCopy {
  /// The mouth of [day].
  const new({
    required this.day,
    required this.doctorName,
    required this.clinicName,
    required this.reader,
    required this.teeth,
    required this.whole,
  });

  /// From the server's model.
  factory of(api.MouthCopy copy) => MouthCopy(
    day: DateTime.parse('${copy.takenOn}T00:00:00Z'),
    doctorName: copy.doctorName,
    clinicName: copy.clinicName,
    reader: switch (copy.to) {
      api.MouthListener.self => MouthReader.self,
      api.MouthListener.son => MouthReader.son,
      api.MouthListener.daughter => MouthReader.daughter,
    },
    teeth: [for (final tooth in copy.teeth) _toothOf(tooth)],
    whole: [
      for (final line in copy.whole)
        (
          kind: switch (line.kind) {
            api.MouthCopyWideKind.has => ShifaToothKind.has,
            api.MouthCopyWideKind.plan => ShifaToothKind.plan,
          },
          text: line.text,
        ),
    ],
  );

  /// The clinic's day it shows; only its date is meant.
  final DateTime day;

  /// Who sent it.
  final String doctorName;

  /// From where.
  final String clinicName;

  /// Whom it speaks to.
  final MouthReader reader;

  /// Every tooth that stands, from the patient's right to left, the upper
  /// ones first.
  final List<PatientTooth> teeth;

  /// What is for the whole mouth or an arch.
  final List<MouthLine> whole;

  /// The marks of the legend that are on this mouth, in the legend's order.
  List<ShifaToothKind> get kinds {
    final there = {
      for (final tooth in teeth) ...tooth.kinds,
      for (final line in whole) line.kind,
    };
    return [...ShifaToothKind.values.where(there.contains)];
  }
}

PatientTooth _toothOf(api.MouthCopyTooth tooth) {
  final found = switch (tooth.kinds.found) {
    api.FoundKind.found => ShifaToothKind.found,
    api.FoundKind.watch => ShifaToothKind.watch,
  };
  final has = switch (tooth.kinds.has) {
    api.HasKind.has => ShifaToothKind.has,
    api.HasKind.gone => ShifaToothKind.gone,
  };
  return PatientTooth(
    number: tooth.tooth,
    beside: tooth.beside,
    place: tooth.place,
    words: tooth.words,
    drawn: _marksOf(tooth, isTreated: has == ShifaToothKind.has),
    found: [for (final text in tooth.found) (kind: found, text: text)],
    has: [for (final text in tooth.has) (kind: has, text: text)],
    plan: tooth.plan,
    planKind: switch (tooth.kinds.plan) {
      api.PlanKind.plan => ShifaToothKind.plan,
      api.PlanKind.out => ShifaToothKind.out,
    },
  );
}

ShifaToothMarks _marksOf(api.MouthCopyTooth tooth, {required bool isTreated}) {
  final marks = tooth.marks;
  Set<ShifaToothSide> sides(List<api.ToothSurface> all) => {
    for (final one in all)
      switch (one) {
        api.ToothSurface.m => ShifaToothSide.mesial,
        api.ToothSurface.o => ShifaToothSide.top,
        api.ToothSurface.d => ShifaToothSide.distal,
        api.ToothSurface.b => ShifaToothSide.cheek,
        api.ToothSurface.l => ShifaToothSide.tongue,
        api.ToothSurface.v => ShifaToothSide.neck,
      },
  };
  final isBridge = marks.bridge == api.MouthBridge.existing;
  return ShifaToothMarks(
    decay: sides(marks.caries),
    filled: sides(marks.fill),
    // A bridge fills the gap it hangs over; a planned one does not yet.
    isCrowned: marks.crown || isBridge,
    isMissing: marks.gone != null && !isBridge && !marks.implant,
    isImplant: marks.implant,
    isOut: marks.out,
    isPlanned:
        marks.planFill.isNotEmpty ||
        marks.crownPlan ||
        marks.canalPlan ||
        marks.implantPlan ||
        marks.bridge == api.MouthBridge.planned,
    isTreated: isTreated && tooth.has.isNotEmpty,
    dot: switch (tooth.dot) {
      null => null,
      api.FoundKind.found => ShifaToothKind.found,
      api.FoundKind.watch => ShifaToothKind.watch,
    },
  );
}
