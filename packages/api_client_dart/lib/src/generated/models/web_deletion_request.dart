// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'proof_way.dart';

part 'web_deletion_request.g.dart';

@JsonSerializable()
class WebDeletionRequest {
  const WebDeletionRequest({required this.phone, this.way});

  factory WebDeletionRequest.fromJson(Map<String, Object?> json) =>
      _$WebDeletionRequestFromJson(json);

  final String phone;
  @JsonKey(includeIfNull: false)
  final ProofWay? way;

  Map<String, Object?> toJson() => _$WebDeletionRequestToJson(this);
}
