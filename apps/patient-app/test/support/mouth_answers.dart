import 'dart:convert';
import 'dart:io';

import 'package:patient_app/src/data/store/patient_store.dart';

import 'answers.dart';
import 'app.dart';
import 'file_answers.dart';

/// Answers about the mouths of the drawings' family. All of it is made up.
const teeth = 'a7000000-0000-4000-8000-000000000007';
const salmaTeeth = 'a8000000-0000-4000-8000-000000000008';

/// One tooth of a copy, as the server sends it.
Json tooth(
  int number,
  String place, {
  bool beside = false,
  Json marks = const {},
  String? dot,
  List<String> found = const [],
  List<String> has = const [],
  List<String> plan = const [],
  Json kinds = const {},
  String words = '',
}) => {
  'tooth': number,
  'beside': beside,
  'marks': {
    'caries': <String>[],
    'fill': <String>[],
    'planFill': <String>[],
    'crown': false,
    'crownPlan': false,
    'canal': false,
    'canalPlan': false,
    'implant': false,
    'implantPlan': false,
    'pontic': false,
    'bridge': null,
    'gone': null,
    'out': false,
    ...marks,
  },
  'kinds': {'found': 'found', 'has': 'has', 'plan': 'plan', ...kinds},
  'dot': dot,
  'place': place,
  'words': words,
  'found': found,
  'has': has,
  'plan': plan,
};

/// A copy with only the teeth [told].
Json mouth(List<Json> told) => {...calmMouth, 'teeth': told};

/// What the server writes for a patient, kept by its own test
/// (packages/dental-chart/test/app-copies.test.ts).
Json _written(String name) => jsonDecode(
  File('test/support/generated/mouth-$name.json').readAsStringSync(),
) as Json;

/// Every mark of the legend.
final Json adultMouth = _written('adult');

/// Of a girl of eight, for her mother.
final Json childMouth = _written('child');

/// Treated before, and nothing to do now.
final Json calmMouth = _written('calm');

/// Nothing recorded.
final Json emptyMouth = _written('empty');

final Json teethRow = paperRow(teeth, kind: 'teeth', isNew: true);
final Json salmaTeethRow = paperRow(
  salmaTeeth,
  kind: 'teeth',
  personId: salma,
  linkId: salmaLink,
);

/// [row] as it opens on [copy].
Json mouthDetail(Json row, Json copy) => {...paperDetail(row), 'mouth': copy};

/// The app of the family with [copy] for Reem and a mouth for Salma.
TestApp mouthApp([Json? copy]) =>
    fileApp(papers: paperList([teethRow, rxRow, salmaTeethRow]))
      ..api.answers['$papersPath/$teeth'] = (
        200,
        mouthDetail(teethRow, copy ?? adultMouth),
      )
      ..api.answers['$papersPath/$salmaTeeth'] = (
        200,
        mouthDetail(salmaTeethRow, childMouth),
      );
