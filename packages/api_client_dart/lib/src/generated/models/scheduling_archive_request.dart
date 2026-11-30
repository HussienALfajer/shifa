// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'scheduling_archive_request.g.dart';

@JsonSerializable()
class SchedulingArchiveRequest {
  const SchedulingArchiveRequest({required this.expectedUpdatedAt});

  factory SchedulingArchiveRequest.fromJson(Map<String, Object?> json) =>
      _$SchedulingArchiveRequestFromJson(json);

  final DateTime expectedUpdatedAt;

  Map<String, Object?> toJson() => _$SchedulingArchiveRequestToJson(this);
}
