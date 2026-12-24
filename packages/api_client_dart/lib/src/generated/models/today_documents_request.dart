// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'today_state.dart';

part 'today_documents_request.g.dart';

@JsonSerializable()
class TodayDocumentsRequest {
  const TodayDocumentsRequest({
    required this.doctorId,
    required this.query,
    required this.state,
  });

  factory TodayDocumentsRequest.fromJson(Map<String, Object?> json) =>
      _$TodayDocumentsRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? doctorId;
  @JsonKey(includeIfNull: true)
  final String? query;
  @JsonKey(includeIfNull: true)
  final TodayState? state;

  Map<String, Object?> toJson() => _$TodayDocumentsRequestToJson(this);
}
