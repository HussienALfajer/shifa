// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'consent_code.g.dart';

@JsonSerializable()
class ConsentCode {
  const ConsentCode({required this.code, required this.expiresAt});

  factory ConsentCode.fromJson(Map<String, Object?> json) =>
      _$ConsentCodeFromJson(json);

  final String code;
  final DateTime expiresAt;

  Map<String, Object?> toJson() => _$ConsentCodeToJson(this);
}
