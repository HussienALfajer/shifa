// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'deleted_visits.g.dart';

@JsonSerializable()
class DeletedVisits {
  const DeletedVisits({required this.deleted});

  factory DeletedVisits.fromJson(Map<String, Object?> json) =>
      _$DeletedVisitsFromJson(json);

  final int deleted;

  Map<String, Object?> toJson() => _$DeletedVisitsToJson(this);
}
