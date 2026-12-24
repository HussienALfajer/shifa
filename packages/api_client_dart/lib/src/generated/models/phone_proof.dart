// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'phone_proof_state.dart';

part 'phone_proof.g.dart';

@JsonSerializable()
class PhoneProof {
  const PhoneProof({
    required this.code,
    required this.expiresAt,
    required this.id,
    required this.phrase,
    required this.platformPhone,
    required this.state,
  });

  factory PhoneProof.fromJson(Map<String, Object?> json) =>
      _$PhoneProofFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? code;
  final DateTime expiresAt;
  final String id;
  final String phrase;
  final String platformPhone;
  final PhoneProofState state;

  Map<String, Object?> toJson() => _$PhoneProofToJson(this);
}
