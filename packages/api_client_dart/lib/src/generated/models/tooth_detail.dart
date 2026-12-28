// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ToothDetail {
  @JsonValue('shallow')
  shallow('shallow'),
  @JsonValue('medium')
  medium('medium'),
  @JsonValue('deep')
  deep('deep'),
  @JsonValue('composite')
  composite('composite'),
  @JsonValue('amalgam')
  amalgam('amalgam'),
  @JsonValue('glass_ionomer')
  glassIonomer('glass_ionomer'),
  @JsonValue('temporary')
  temporary('temporary'),
  @JsonValue('zirconia')
  zirconia('zirconia'),
  @JsonValue('porcelain_metal')
  porcelainMetal('porcelain_metal'),
  @JsonValue('emax')
  emax('emax'),
  @JsonValue('metal')
  metal('metal'),
  @JsonValue('porcelain')
  porcelain('porcelain'),
  @JsonValue('in_crown')
  inCrown('in_crown'),
  @JsonValue('in_root')
  inRoot('in_root'),
  @JsonValue('in_both')
  inBoth('in_both'),
  @JsonValue('grade_1')
  grade1('grade_1'),
  @JsonValue('grade_2')
  grade2('grade_2'),
  @JsonValue('grade_3')
  grade3('grade_3'),
  @JsonValue('in_bone')
  inBone('in_bone'),
  @JsonValue('in_gum')
  inGum('in_gum'),
  @JsonValue('fibre')
  fibre('fibre'),
  @JsonValue('cast_metal')
  castMetal('cast_metal'),
  @JsonValue('full')
  full('full'),
  @JsonValue('partial')
  partial('partial');

  const ToothDetail(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
