// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'phone_proof_state.dart';

part 'deletion_proof.g.dart';

@JsonSerializable()
class DeletionProof {
  const DeletionProof({required this.expiresAt, required this.state});

  factory DeletionProof.fromJson(Map<String, Object?> json) =>
      _$DeletionProofFromJson(json);

  final DateTime expiresAt;
  final PhoneProofState state;

  Map<String, Object?> toJson() => _$DeletionProofToJson(this);
}
