// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'type_consent_code.g.dart';

@JsonSerializable()
class TypeConsentCode {
  const TypeConsentCode({required this.code, required this.commandId});

  factory TypeConsentCode.fromJson(Map<String, Object?> json) =>
      _$TypeConsentCodeFromJson(json);

  final String code;
  final String commandId;

  Map<String, Object?> toJson() => _$TypeConsentCodeToJson(this);
}
