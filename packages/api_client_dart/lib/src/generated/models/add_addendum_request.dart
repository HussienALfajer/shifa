// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'addendum_reason.dart';

part 'add_addendum_request.g.dart';

@JsonSerializable()
class AddAddendumRequest {
  const AddAddendumRequest({
    required this.commandId,
    required this.reason,
    required this.text,
    this.linkId,
    this.otherReason,
  });

  factory AddAddendumRequest.fromJson(Map<String, Object?> json) =>
      _$AddAddendumRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? linkId;
  @JsonKey(includeIfNull: false)
  final String? otherReason;
  final AddendumReason reason;
  final String text;

  Map<String, Object?> toJson() => _$AddAddendumRequestToJson(this);
}
