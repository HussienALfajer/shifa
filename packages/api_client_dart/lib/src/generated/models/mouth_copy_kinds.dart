// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'found_kind.dart';
import 'has_kind.dart';
import 'plan_kind.dart';

part 'mouth_copy_kinds.g.dart';

@JsonSerializable()
class MouthCopyKinds {
  const MouthCopyKinds({
    required this.found,
    required this.has,
    required this.plan,
  });

  factory MouthCopyKinds.fromJson(Map<String, Object?> json) =>
      _$MouthCopyKindsFromJson(json);

  final FoundKind found;
  final HasKind has;
  final PlanKind plan;

  Map<String, Object?> toJson() => _$MouthCopyKindsToJson(this);
}
