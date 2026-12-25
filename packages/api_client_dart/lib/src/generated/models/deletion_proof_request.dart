// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'proof_way.dart';

part 'deletion_proof_request.g.dart';

@JsonSerializable()
class DeletionProofRequest {
  const DeletionProofRequest({this.way});

  factory DeletionProofRequest.fromJson(Map<String, Object?> json) =>
      _$DeletionProofRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final ProofWay? way;

  Map<String, Object?> toJson() => _$DeletionProofRequestToJson(this);
}
