// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'tooth_charge.g.dart';

@JsonSerializable()
class ToothCharge {
  const ToothCharge({this.count, this.free, this.planItemId, this.serviceId});

  factory ToothCharge.fromJson(Map<String, Object?> json) =>
      _$ToothChargeFromJson(json);

  @JsonKey(includeIfNull: false)
  final int? count;
  @JsonKey(includeIfNull: false)
  final bool? free;
  @JsonKey(includeIfNull: false)
  final String? planItemId;
  @JsonKey(includeIfNull: false)
  final String? serviceId;

  Map<String, Object?> toJson() => _$ToothChargeToJson(this);
}
