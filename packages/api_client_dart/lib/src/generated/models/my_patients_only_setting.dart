// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'setting_source.dart';

part 'my_patients_only_setting.g.dart';

@JsonSerializable()
class MyPatientsOnlySetting {
  const MyPatientsOnlySetting({
    required this.locked,
    required this.source,
    required this.value,
  });

  factory MyPatientsOnlySetting.fromJson(Map<String, Object?> json) =>
      _$MyPatientsOnlySettingFromJson(json);

  final bool locked;
  final SettingSource source;
  final bool value;

  Map<String, Object?> toJson() => _$MyPatientsOnlySettingToJson(this);
}
