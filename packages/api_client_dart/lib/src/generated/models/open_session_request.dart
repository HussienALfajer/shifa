// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'session_float_input.dart';

part 'open_session_request.g.dart';

@JsonSerializable()
class OpenSessionRequest {
  const OpenSessionRequest({required this.branchId, required this.float});

  factory OpenSessionRequest.fromJson(Map<String, Object?> json) =>
      _$OpenSessionRequestFromJson(json);

  final String branchId;
  final List<SessionFloatInput> float;

  Map<String, Object?> toJson() => _$OpenSessionRequestToJson(this);
}
