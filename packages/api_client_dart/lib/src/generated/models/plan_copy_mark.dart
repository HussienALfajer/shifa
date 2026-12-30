// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'plan_copy_mark_kind.dart';

part 'plan_copy_mark.g.dart';

@JsonSerializable()
class PlanCopyMark {
  const PlanCopyMark({required this.kind, required this.was});

  factory PlanCopyMark.fromJson(Map<String, Object?> json) =>
      _$PlanCopyMarkFromJson(json);

  final PlanCopyMarkKind kind;
  @JsonKey(includeIfNull: true)
  final Money? was;

  Map<String, Object?> toJson() => _$PlanCopyMarkToJson(this);
}
