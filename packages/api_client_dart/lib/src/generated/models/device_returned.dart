// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'device_returned.g.dart';

@JsonSerializable()
class DeviceReturned {
  const DeviceReturned({required this.consentId, required this.patientId});

  factory DeviceReturned.fromJson(Map<String, Object?> json) =>
      _$DeviceReturnedFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? consentId;
  @JsonKey(includeIfNull: true)
  final String? patientId;

  Map<String, Object?> toJson() => _$DeviceReturnedToJson(this);
}
