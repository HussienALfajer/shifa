// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'record_app_consent.g.dart';

@JsonSerializable()
class RecordAppConsent {
  const RecordAppConsent({
    required this.agreed,
    required this.commandId,
    required this.expectVersion,
    required this.present,
  });

  factory RecordAppConsent.fromJson(Map<String, Object?> json) =>
      _$RecordAppConsentFromJson(json);

  final bool agreed;
  final String commandId;
  final int expectVersion;
  final bool present;

  Map<String, Object?> toJson() => _$RecordAppConsentToJson(this);
}
