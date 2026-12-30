// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_number.dart';

part 'consent_signed.g.dart';

@JsonSerializable()
class ConsentSigned {
  const ConsentSigned({required this.number, required this.signedAt});

  factory ConsentSigned.fromJson(Map<String, Object?> json) =>
      _$ConsentSignedFromJson(json);

  final DocumentNumber number;
  final DateTime signedAt;

  Map<String, Object?> toJson() => _$ConsentSignedToJson(this);
}
