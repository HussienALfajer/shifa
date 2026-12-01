// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_search_request.g.dart';

@JsonSerializable()
class QueueSearchRequest {
  const QueueSearchRequest({required this.branchId, required this.text});

  factory QueueSearchRequest.fromJson(Map<String, Object?> json) =>
      _$QueueSearchRequestFromJson(json);

  final String branchId;
  final String text;

  Map<String, Object?> toJson() => _$QueueSearchRequestToJson(this);
}
