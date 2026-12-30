// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_number.dart';

part 'plan_copy_tooth.g.dart';

@JsonSerializable()
class PlanCopyTooth {
  const PlanCopyTooth({required this.tooth, required this.words});

  factory PlanCopyTooth.fromJson(Map<String, Object?> json) =>
      _$PlanCopyToothFromJson(json);

  final ToothNumber tooth;
  final String words;

  Map<String, Object?> toJson() => _$PlanCopyToothToJson(this);
}
