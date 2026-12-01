// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_walk_in_doctor.dart';

part 'queue_walk_in_options.g.dart';

@JsonSerializable()
class QueueWalkInOptions {
  const QueueWalkInOptions({required this.doctors});

  factory QueueWalkInOptions.fromJson(Map<String, Object?> json) =>
      _$QueueWalkInOptionsFromJson(json);

  final List<QueueWalkInDoctor> doctors;

  Map<String, Object?> toJson() => _$QueueWalkInOptionsToJson(this);
}
