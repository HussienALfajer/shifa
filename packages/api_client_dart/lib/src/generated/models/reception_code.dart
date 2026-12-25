// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'reception_code.g.dart';

@JsonSerializable()
class ReceptionCode {
  const ReceptionCode({
    required this.code,
    required this.expiresAt,
    required this.qr,
  });

  factory ReceptionCode.fromJson(Map<String, Object?> json) =>
      _$ReceptionCodeFromJson(json);

  final String code;
  final DateTime expiresAt;
  final String qr;

  Map<String, Object?> toJson() => _$ReceptionCodeToJson(this);
}
