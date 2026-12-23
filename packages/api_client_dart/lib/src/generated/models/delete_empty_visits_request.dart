// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'delete_empty_visits_request.g.dart';

@JsonSerializable()
class DeleteEmptyVisitsRequest {
  const DeleteEmptyVisitsRequest({required this.visitIds});

  factory DeleteEmptyVisitsRequest.fromJson(Map<String, Object?> json) =>
      _$DeleteEmptyVisitsRequestFromJson(json);

  final List<String> visitIds;

  Map<String, Object?> toJson() => _$DeleteEmptyVisitsRequestToJson(this);
}
