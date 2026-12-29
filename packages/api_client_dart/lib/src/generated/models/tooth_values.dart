// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bridge_role.dart';
import 'extraction_reason.dart';
import 'tooth_detail.dart';
import 'tooth_item.dart';
import 'tooth_status.dart';
import 'tooth_surface.dart';

part 'tooth_values.g.dart';

@JsonSerializable()
class ToothValues {
  const ToothValues({
    required this.detail,
    required this.detailText,
    required this.doneOn,
    required this.groupId,
    required this.item,
    required this.reason,
    required this.reasonText,
    required this.referred,
    required this.role,
    required this.status,
    required this.surfaces,
  });

  factory ToothValues.fromJson(Map<String, Object?> json) =>
      _$ToothValuesFromJson(json);

  @JsonKey(includeIfNull: true)
  final ToothDetail? detail;
  @JsonKey(includeIfNull: true)
  final String? detailText;
  @JsonKey(includeIfNull: true)
  final String? doneOn;
  @JsonKey(includeIfNull: true)
  final String? groupId;
  final ToothItem item;
  @JsonKey(includeIfNull: true)
  final ExtractionReason? reason;
  @JsonKey(includeIfNull: true)
  final String? reasonText;
  final bool referred;
  @JsonKey(includeIfNull: true)
  final BridgeRole? role;
  final ToothStatus status;
  final List<ToothSurface> surfaces;

  Map<String, Object?> toJson() => _$ToothValuesToJson(this);
}
