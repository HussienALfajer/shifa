// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bundle_owner.dart';
import 'bundle_parts.dart';
import 'clinical_action.dart';

part 'plan_bundle.g.dart';

@JsonSerializable()
class PlanBundle {
  const PlanBundle({
    required this.allowed,
    required this.id,
    required this.lastUsedAt,
    required this.name,
    required this.own,
    required this.owner,
    required this.parts,
    required this.shared,
    required this.useCount,
    required this.version,
  });

  factory PlanBundle.fromJson(Map<String, Object?> json) =>
      _$PlanBundleFromJson(json);

  final List<ClinicalAction> allowed;
  final String id;
  @JsonKey(includeIfNull: true)
  final DateTime? lastUsedAt;
  final String name;
  final bool own;
  final BundleOwner owner;
  final BundleParts parts;
  final bool shared;
  final int useCount;
  final int version;

  Map<String, Object?> toJson() => _$PlanBundleToJson(this);
}
