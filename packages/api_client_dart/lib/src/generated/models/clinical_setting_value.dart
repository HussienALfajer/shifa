// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinical_setting_value.g.dart';

@JsonSerializable()
class ClinicalSettingValue {
  const ClinicalSettingValue({
    required this.high,
    required this.low,
    required this.value,
  });

  factory ClinicalSettingValue.fromJson(Map<String, Object?> json) =>
      _$ClinicalSettingValueFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? high;
  @JsonKey(includeIfNull: true)
  final String? low;
  @JsonKey(includeIfNull: true)
  final String? value;

  Map<String, Object?> toJson() => _$ClinicalSettingValueToJson(this);
}
